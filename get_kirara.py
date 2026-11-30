import urllib.request
import urllib.parse
import zipfile
import os
import time

os.makedirs("models", exist_ok=True)
zpath = "models/kirara_diffsinger.zip"
url = (
    "https://www.modelscope.cn/models/aihobbyist/ACG-DiffSinger-VoiceDB/resolve/master/"
    + urllib.parse.quote("原神/稻妻城/绮良良.zip")
)

if not (os.path.exists(zpath) and os.path.getsize(zpath) > 100_000_000):
    print("Downloading 绮良良 (Kirara) DiffSinger voicebank from ModelScope...", flush=True)
    t0 = time.time()
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=60) as r, open(zpath + ".part", "wb") as f:
        total = int(r.headers.get("Content-Length") or 0)
        done = 0
        last_p = 0
        while True:
            chunk = r.read(1024 * 512)
            if not chunk:
                break
            f.write(chunk)
            done += len(chunk)
            if done - last_p > 80 * 1024 * 1024:
                print(f"  {done/1e6:.1f}/{total/1e6:.1f} MB ({done/total*100:.0f}%)", flush=True)
                last_p = done
    os.replace(zpath + ".part", zpath)
    print(f"Downloaded in {time.time()-t0:.1f}s", flush=True)

out_dir = "models/kirara"
os.makedirs(out_dir, exist_ok=True)
with zipfile.ZipFile(zpath, "r") as z:
    for info in z.infolist():
        name = info.filename
        if not (info.flag_bits & 0x800):
            try:
                name = name.encode("cp437").decode("utf-8")
            except Exception:
                try:
                    name = name.encode("cp437").decode("gbk")
                except Exception:
                    pass
        target = os.path.join(out_dir, name)
        if info.is_dir():
            os.makedirs(target, exist_ok=True)
        else:
            os.makedirs(os.path.dirname(target), exist_ok=True)
            with z.open(info) as src, open(target, "wb") as dst:
                dst.write(src.read())

# Remove zip to save disk space
os.remove(zpath)
for root, _, files in os.walk(out_dir):
    for f in sorted(files):
        if f.endswith((".onnx", ".yaml", ".json")) and "dsdict-" not in f:
            print(" ", os.path.relpath(os.path.join(root, f), out_dir))
