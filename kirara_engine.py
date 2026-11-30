import os
import json
import yaml
import numpy as np
import onnxruntime as ort
from pypinyin import pinyin, Style

SAMPLE_RATE = 44100
HOP_SIZE = 512
FRAME_SEC = HOP_SIZE / SAMPLE_RATE

PINYIN_FIX = {
    "nve": "nue",
    "lve": "lue",
    "r": "er",
    "m": "mu",
    "n": "en",
}

# Explicit context overrides for common polyphones in our lyrics
CHAR_CONTEXT_FIX = {
    "D": "di",
}


def midi_to_hz(midi_arr: np.ndarray) -> np.ndarray:
    return 440.0 * (2.0 ** ((midi_arr - 69.0) / 12.0))


class DiffSingerEngine:
    def __init__(self, model_dir: str, num_threads: int = 3):
        self.model_dir = model_dir
        providers = ["CPUExecutionProvider"]

        def load_cfg(sub=""):
            p = os.path.join(model_dir, sub, "dsconfig.yaml") if sub else os.path.join(model_dir, "dsconfig.yaml")
            with open(p, encoding="utf-8") as f:
                return yaml.safe_load(f)

        aco_cfg = load_cfg()
        dur_cfg = load_cfg("dsdur")
        pit_cfg = load_cfg("dspitch")
        var_cfg = load_cfg("dsvariance")
        with open(os.path.join(model_dir, "dsvocoder", "vocoder.yaml"), encoding="utf-8") as f:
            voc_cfg = yaml.safe_load(f)

        self.aco_ph = self._load_json(aco_cfg["phonemes"])
        self.dur_ph = self._load_json(os.path.join("dsdur", dur_cfg["phonemes"]))
        self.pit_ph = self._load_json(os.path.join("dspitch", pit_cfg["phonemes"]))
        self.var_ph = self._load_json(os.path.join("dsvariance", var_cfg["phonemes"]))

        self.vowels = {"SP", "AP", "br"}
        for yname in ("dsdict-zh.yaml", "dsdict-en.yaml"):
            yp = os.path.join(model_dir, "dsdur", yname)
            if os.path.exists(yp):
                with open(yp, encoding="utf-8") as f:
                    d = yaml.safe_load(f)
                for sym in d.get("symbols", []):
                    if sym.get("type") == "vowel":
                        self.vowels.add(sym["symbol"])

        self.zh_dict = {}
        with open(os.path.join(model_dir, "dictionary-zh.txt"), encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or "\t" not in line:
                    continue
                k, v = line.split("\t", 1)
                self.zh_dict[k.strip()] = [f"zh/{p}" for p in v.strip().split()]

        so = ort.SessionOptions()
        so.intra_op_num_threads = num_threads
        so.inter_op_num_threads = 1
        so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL

        self.dur_ling = ort.InferenceSession(os.path.join(model_dir, "dsdur", dur_cfg["linguistic"]), so, providers=providers)
        self.dur_sess = ort.InferenceSession(os.path.join(model_dir, "dsdur", dur_cfg["dur"]), so, providers=providers)
        self.pit_ling = ort.InferenceSession(os.path.join(model_dir, "dspitch", pit_cfg["linguistic"]), so, providers=providers)
        self.pit_sess = ort.InferenceSession(os.path.join(model_dir, "dspitch", pit_cfg["pitch"]), so, providers=providers)
        self.var_ling = ort.InferenceSession(os.path.join(model_dir, "dsvariance", var_cfg["linguistic"]), so, providers=providers)
        self.var_sess = ort.InferenceSession(os.path.join(model_dir, "dsvariance", var_cfg["variance"]), so, providers=providers)
        self.aco_sess = ort.InferenceSession(os.path.join(model_dir, aco_cfg["acoustic"]), so, providers=providers)
        self.voc_sess = ort.InferenceSession(os.path.join(model_dir, "dsvocoder", voc_cfg["model"]), so, providers=providers)

    def _load_json(self, rel):
        with open(os.path.join(self.model_dir, rel), encoding="utf-8") as f:
            return json.load(f)

    def pinyin_to_phonemes(self, py: str):
        p = py.strip().lower().replace("ü", "v").replace("u:", "v")
        p = PINYIN_FIX.get(p, p)
        if p in ("sp", "ap", "br", ""):
            return [p.upper() if p in ("sp", "ap") else (p or "SP")]
        if p in self.zh_dict:
            return self.zh_dict[p]
        if p.replace("v", "u") in self.zh_dict:
            return self.zh_dict[p.replace("v", "u")]
        raise ValueError(f"Unknown pinyin: '{py}'")

    def text_to_phonemes(self, text: str):
        """Convert a full Chinese sentence string into per-char phoneme lists using context-aware pypinyin."""
        chars = [c for c in text if not c.isspace()]
        zh_str = "".join(c if ("\u4e00" <= c <= "\u9fff") else "的" for c in chars)
        py_list = [x[0].lower() for x in pinyin(zh_str, style=Style.NORMAL, strict=False)]
        out = []
        for c, py in zip(chars, py_list):
            if c in CHAR_CONTEXT_FIX:
                out.append(self.pinyin_to_phonemes(CHAR_CONTEXT_FIX[c]))
            else:
                out.append(self.pinyin_to_phonemes(py))
        return out

    def _map_tokens(self, ph_list, ph_map):
        return np.array([[ph_map[p] for p in ph_list]], dtype=np.int64)

    def synthesize_phrase(
        self,
        notes,
        pit_steps: int = 16,
        var_steps: int = 16,
        aco_steps: int = 28,
        aco_depth: float = 0.6,
        gender: float = 0.0,
        velocity: float = 1.0,
    ):
        words = []
        note_midi_list = []
        note_rest_list = []
        note_dur_frames = []

        cur_frame = 0
        for n in notes:
            if "end_frame" in n:
                target_end = int(n["end_frame"])
                dur_f = max(1, target_end - cur_frame)
                cur_frame += dur_f
            else:
                dur_f = max(1, int(round(n["dur_sec"] / FRAME_SEC)))
                cur_frame += dur_f
            is_rest = (n["midi"] <= 0)
            note_midi_list.append(float(n["midi"]) if not is_rest else 0.0)
            note_rest_list.append(bool(is_rest))
            note_dur_frames.append(dur_f)

            if n.get("slur") and words and not is_rest and not words[-1]["is_rest"]:
                words[-1]["dur_f"] += dur_f
            else:
                if is_rest:
                    phs = [n.get("lyric", "SP") if n.get("lyric") in ("SP", "AP", "br") else "SP"]
                else:
                    phs = list(n["phs"])
                words.append({
                    "phs": phs,
                    "dur_f": dur_f,
                    "midi": int(n["midi"]) if not is_rest else 0,
                    "is_rest": is_rest,
                })

        ph_list, word_div, word_dur, ph_midi = [], [], [], []
        for w in words:
            ph_list.extend(w["phs"])
            word_div.append(len(w["phs"]))
            word_dur.append(w["dur_f"])
            ph_midi.extend([w["midi"]] * len(w["phs"]))

        total_frames = sum(word_dur)
        assert total_frames == sum(note_dur_frames)

        # 1. Duration prediction (dsdur)
        dur_tokens = self._map_tokens(ph_list, self.dur_ph)
        enc_dur, x_masks_dur = self.dur_ling.run(
            None,
            {
                "tokens": dur_tokens,
                "word_div": np.array([word_div], dtype=np.int64),
                "word_dur": np.array([word_dur], dtype=np.int64),
            },
        )
        ph_dur_raw = self.dur_sess.run(
            None,
            {
                "encoder_out": enc_dur,
                "x_masks": x_masks_dur,
                "ph_midi": np.array([ph_midi], dtype=np.int64),
            },
        )[0][0]

        word_ph_durs = []
        word_ph_names = []
        idx = 0
        for w_idx, div in enumerate(word_div):
            target = word_dur[w_idx]
            w_phs = ph_list[idx : idx + div]
            word_ph_names.append(w_phs)
            seg = np.maximum(ph_dur_raw[idx : idx + div], 1e-4)
            if div == 1:
                word_ph_durs.append([target])
            else:
                scaled = seg / seg.sum() * target
                ints = np.maximum(1, np.round(scaled).astype(int))
                is_vow = [p in self.vowels for p in w_phs]
                if any(is_vow) and not all(is_vow):
                    max_cons = max(2, min(7, int(round(target * 0.35))))
                    for k in range(div):
                        if not is_vow[k] and ints[k] > max_cons:
                            ints[k] = max_cons
                    vow_indices = [k for k in range(div) if is_vow[k]]
                    diff = target - int(ints.sum())
                    main_v = max(vow_indices, key=lambda k: scaled[k])
                    ints[main_v] = max(1, ints[main_v] + diff)
                while int(ints.sum()) != target:
                    if int(ints.sum()) < target:
                        ints[int(np.argmax(scaled))] += 1
                    else:
                        cand = int(np.argmax(ints))
                        ints[cand] = max(1, ints[cand] - 1)
                word_ph_durs.append(ints.tolist())
            idx += div

        # Pre-utterance consonant alignment (vowels land 0ms on the exact VSQx beat!)
        for w_idx in range(1, len(word_ph_durs)):
            w_phs = word_ph_names[w_idx]
            w_durs = word_ph_durs[w_idx]
            first_v = next((k for k, p in enumerate(w_phs) if p in self.vowels), 0)
            if first_v > 0:
                lead_cons = sum(w_durs[:first_v])
                prev_durs = word_ph_durs[w_idx - 1]
                prev_is_rest = words[w_idx - 1]["is_rest"]
                prev_last = prev_durs[-1]
                if prev_is_rest:
                    borrow = min(lead_cons, max(0, prev_last - 2))
                else:
                    borrow = min(lead_cons, max(0, min(int(prev_last * 0.42), prev_last - 4)))
                if borrow > 0:
                    prev_durs[-1] -= borrow
                    w_durs[first_v] += borrow

        ph_dur_int = [d for sub in word_ph_durs for d in sub]
        assert sum(ph_dur_int) == total_frames
        ph_dur_arr = np.array([ph_dur_int], dtype=np.int64)

        # Base pitch curve
        base_pitch = np.zeros(total_frames, dtype=np.float32)
        pos = 0
        for m, r, df in zip(note_midi_list, note_rest_list, note_dur_frames):
            base_pitch[pos : pos + df] = m if not r else np.nan
            pos += df
        valid = np.where(~np.isnan(base_pitch))[0]
        if len(valid) == 0:
            return np.zeros(total_frames * HOP_SIZE, dtype=np.float32)
        base_pitch = np.interp(np.arange(total_frames), valid, base_pitch[valid]).astype(np.float32)

        note_midi_arr = np.array(note_midi_list, dtype=np.float32)
        non_rest_idx = np.where(~np.array(note_rest_list, dtype=bool))[0]
        note_midi_filled = np.interp(
            np.arange(len(note_midi_arr)), non_rest_idx, note_midi_arr[non_rest_idx]
        ).astype(np.float32)

        # 2. Pitch prediction (dspitch)
        pit_tokens = self._map_tokens(ph_list, self.pit_ph)
        enc_pit, _ = self.pit_ling.run(None, {"tokens": pit_tokens, "ph_dur": ph_dur_arr})
        pitch_pred = self.pit_sess.run(
            None,
            {
                "encoder_out": enc_pit,
                "ph_dur": ph_dur_arr,
                "note_midi": note_midi_filled[None, :],
                "note_rest": np.array([note_rest_list], dtype=bool),
                "note_dur": np.array([note_dur_frames], dtype=np.int64),
                "pitch": base_pitch[None, :],
                "expr": np.ones((1, total_frames), dtype=np.float32),
                "retake": np.ones((1, total_frames), dtype=bool),
                "steps": np.array(pit_steps, dtype=np.int64),
            },
        )[0][0]

        if abs(float(pitch_pred.mean())) < 20.0:
            midi_curve = base_pitch + pitch_pred
        else:
            midi_curve = np.clip(pitch_pred.astype(np.float32), 40.0, 92.0)

        # 3. Variance prediction (dsvariance)
        var_tokens = self._map_tokens(ph_list, self.var_ph)
        enc_var, _ = self.var_ling.run(None, {"tokens": var_tokens, "ph_dur": ph_dur_arr})
        breathiness, voicing, tension = self.var_sess.run(
            None,
            {
                "encoder_out": enc_var,
                "ph_dur": ph_dur_arr,
                "pitch": midi_curve[None, :].astype(np.float32),
                "breathiness": np.zeros((1, total_frames), dtype=np.float32),
                "voicing": np.zeros((1, total_frames), dtype=np.float32),
                "tension": np.zeros((1, total_frames), dtype=np.float32),
                "retake": np.ones((1, total_frames, 3), dtype=bool),
                "steps": np.array(var_steps, dtype=np.int64),
            },
        )

        # 4. Acoustic synthesis (mel)
        f0_hz = midi_to_hz(midi_curve)[None, :].astype(np.float32)
        aco_tokens = self._map_tokens(ph_list, self.aco_ph)
        mel = self.aco_sess.run(
            None,
            {
                "tokens": aco_tokens,
                "durations": ph_dur_arr,
                "f0": f0_hz,
                "breathiness": breathiness.astype(np.float32),
                "voicing": voicing.astype(np.float32),
                "tension": tension.astype(np.float32),
                "gender": np.full((1, total_frames), gender, dtype=np.float32),
                "velocity": np.full((1, total_frames), velocity, dtype=np.float32),
                "depth": np.array(aco_depth, dtype=np.float32),
                "steps": np.array(aco_steps, dtype=np.int64),
            },
        )[0]

        # 5. Vocoder
        wav = self.voc_sess.run(None, {"mel": mel.astype(np.float32), "f0": f0_hz})[0][0]
        return wav.astype(np.float32)
