"""Parse F:\\MV\\03 INTERNET OVERDOSE feat. KOTOKO.lrc -> data/lyrics.json
Mirrors Nyankomintsu/world-execute-me-lyric-mv's LRC timing + snapHalf approach.
"""
import json
import re
from pathlib import Path

ROOT = Path(r"F:\MV\hachimi-mv")
LRC_PATH = Path(r"F:\MV\03 INTERNET OVERDOSE feat. KOTOKO.lrc")
FEAT_PATH = ROOT / "data" / "audio_features.json"
OUT_PATH = ROOT / "data" / "lyrics.json"

LINE_RE = re.compile(r"^\[(\d{2}):(\d{2}\.\d{2,3})\]\s*(.*)$")


def main():
    feats = json.loads(FEAT_PATH.read_text(encoding="utf-8"))
    t0 = feats["grid"]["t0"]
    period = feats["grid"]["period"]
    dur = feats["meta"]["duration"]

    def snap_half(t):
        return round(t0 + round((t - t0) / (period / 2.0)) * (period / 2.0), 3)

    def snap_beat(t):
        return round(t0 + round((t - t0) / period) * period, 3)

    raw_rows = []
    for line in LRC_PATH.read_text(encoding="utf-8").splitlines():
        m = LINE_RE.match(line.strip())
        if not m:
            continue
        ts = int(m.group(1)) * 60 + float(m.group(2))
        text = m.group(3).strip()
        raw_rows.append((round(ts, 3), text))

    lines = []
    for i, (ts, text) in enumerate(raw_rows):
        if not text:
            continue
        end = raw_rows[i + 1][0] if i + 1 < len(raw_rows) else round(dur, 3)
        lines.append({
            "index": len(lines),
            "start": ts,
            "end": end,
            "snapHalf": snap_half(ts),
            "snapBeat": snap_beat(ts),
            "text": text,
        })

    out = {
        "source": LRC_PATH.name,
        "bpm": feats["bpm"],
        "t0": t0,
        "period": period,
        "count": len(lines),
        "lines": lines,
    }
    OUT_PATH.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[parse_lrc] Parsed {len(lines)} lyric lines -> {OUT_PATH}")
    for l in lines:
        print(f"  [{l['index']:2d}] lrc={l['start']:7.3f}s  snapHalf={l['snapHalf']:7.3f}s  | {l['text']}")


if __name__ == "__main__":
    main()
