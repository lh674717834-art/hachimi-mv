import xml.etree.ElementTree as ET
import json
import os

VSQX_PATH = r"C:\baidunetdiskdownload\扒 ODDS & ENDS\ODDSENDS 有参数（群文件里的）.vsqx"
tree = ET.parse(VSQX_PATH)
root = tree.getroot()

# Strip XML namespace
def strip_ns(tag):
    return tag.split("}", 1)[-1] if "}" in tag else tag

def find_all(elem, name):
    return [e for e in elem.iter() if strip_ns(e.tag) == name]

def find_child(elem, name):
    for c in elem:
        if strip_ns(c.tag) == name:
            return c
    return None

def child_text(elem, name, default=""):
    c = find_child(elem, name)
    return c.text.strip() if (c is not None and c.text) else default

# Resolution & Master Track (tempo + timeSig)
res = int(child_text(find_all(root, "masterTrack")[0], "resolution", "480"))
tempos = []
for tp in find_all(find_all(root, "masterTrack")[0], "tempo"):
    pos = int(child_text(tp, "posTick", child_text(tp, "t", "0")))
    bpm_val = int(child_text(tp, "bpm", child_text(tp, "v", "12000"))) / 100.0
    tempos.append((pos, bpm_val))
tempos.sort()
print(f"Resolution: {res} ticks/beat | Tempo changes ({len(tempos)}): {tempos[:10]}")

def tick_to_sec(tick):
    sec = 0.0
    prev_t = 0
    cur_bpm = tempos[0][1] if tempos else 120.0
    for tp_t, tp_bpm in tempos:
        if tick <= tp_t:
            break
        if tp_t > prev_t:
            sec += (tp_t - prev_t) / res * (60.0 / cur_bpm)
            prev_t = tp_t
        cur_bpm = tp_bpm
    sec += (tick - prev_t) / res * (60.0 / cur_bpm)
    return sec

# Inspect tracks
tracks = find_all(root, "vsTrack")
print(f"Found {len(tracks)} vsTrack(s):")
all_tracks_notes = []
for ti, tr in enumerate(tracks):
    tname = child_text(tr, "trackName", child_text(tr, "name", f"Track {ti}"))
    parts = find_all(tr, "musicalPart") + find_all(tr, "vsPart")
    notes = []
    for part in parts:
        p_tick = int(child_text(part, "posTick", child_text(part, "t", "0")))
        for n in find_all(part, "note"):
            nt = p_tick + int(child_text(n, "posTick", child_text(n, "t", "0")))
            nd = int(child_text(n, "durTick", child_text(n, "dur", "240")))
            npitch = int(child_text(n, "noteNum", child_text(n, "n", "60")))
            nlyr = child_text(n, "lyric", child_text(n, "y", ""))
            nph = child_text(n, "phnms", child_text(n, "p", ""))
            notes.append({
                "tick": nt,
                "dur": nd,
                "sec": round(tick_to_sec(nt), 3),
                "end_sec": round(tick_to_sec(nt + nd), 3),
                "midi": npitch,
                "lyric": nlyr,
                "ph": nph,
            })
    notes.sort(key=lambda x: x["tick"])
    print(f"  Track {ti}: '{tname}' -> {len(notes)} notes")
    all_tracks_notes.append((tname, notes))

# Take the main vocal track (largest note count)
main_name, main_notes = max(all_tracks_notes, key=lambda x: len(x[1]))
print(f"\nUsing main track '{main_name}' ({len(main_notes)} notes)")

# Group notes into musical phrases (gap >= 1 beat = 480 ticks or >= 0.35s)
phrases = []
cur = []
for n in main_notes:
    if cur:
        prev = cur[-1]
        gap_ticks = n["tick"] - (prev["tick"] + prev["dur"])
        gap_sec = n["sec"] - prev["end_sec"]
        if gap_ticks >= res * 0.75 or gap_sec >= 0.30:
            phrases.append(cur)
            cur = []
    cur.append(n)
if cur:
    phrases.append(cur)

print(f"\nGrouped into {len(phrases)} exact musical phrases:")
for pid, ph in enumerate(phrases):
    # Count non-slur notes (lyric != '-' and != 'ー')
    lyr_str = "".join(n["lyric"] for n in ph)
    real_syls = sum(1 for n in ph if n["lyric"] not in ("-", "ー", "R", ""))
    t0, t1 = ph[0]["sec"], ph[-1]["end_sec"]
    print(f"  L{pid:02d} [{t0:6.2f}-{t1:6.2f}s] ({len(ph):2d} notes, {real_syls:2d} syls): {lyr_str}")

os.makedirs("project", exist_ok=True)
with open("project/vsqx_parsed.json", "w", encoding="utf-8") as f:
    json.dump({
        "resolution": res,
        "tempos": tempos,
        "track_name": main_name,
        "phrases": phrases,
    }, f, ensure_ascii=False, indent=2)
print("\nSaved project/vsqx_parsed.json")
