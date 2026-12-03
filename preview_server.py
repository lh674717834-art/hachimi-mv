"""Local static server for the Hachimi MV (preview, cue_check, sheet/export).
Supports HTTP Range requests (instant MP3 seeking). Read-only: no write endpoints
(shots_timing.json and its save endpoint were retired in BRIEF v2; timing lives in data/cues.json).
"""
import json
import mimetypes
import os
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

MV_ROOT = Path(r"F:\MV").resolve()
PORT = 8765


class RangeRequestHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        pass  # keep console clean

    def _send_json(self, code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        self._send_json(404, {"ok": False, "error": "Not found"})

    def do_GET(self):
        parsed = urlparse(self.path)
        rel = unquote(parsed.path).lstrip("/")
        if not rel:
            self.send_response(302)
            self.send_header("Location", "/hachimi-mv/index.html")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return

        target = (MV_ROOT / rel).resolve()
        if not str(target).startswith(str(MV_ROOT)) or not target.is_file():
            self.send_error(404, "File not found")
            return

        size = target.stat().st_size
        ctype, _ = mimetypes.guess_type(str(target))
        if target.suffix.lower() == ".mp3":
            ctype = "audio/mpeg"
        elif target.suffix.lower() == ".json":
            ctype = "application/json; charset=utf-8"
        elif target.suffix.lower() == ".html":
            ctype = "text/html; charset=utf-8"
        elif target.suffix.lower() in (".js", ".mjs"):
            ctype = "application/javascript; charset=utf-8"
        elif target.suffix.lower() == ".css":
            ctype = "text/css; charset=utf-8"
        ctype = ctype or "application/octet-stream"

        range_hdr = self.headers.get("Range")
        if range_hdr:
            m = re.match(r"bytes=(\d*)-(\d*)", range_hdr)
            if m:
                start = int(m.group(1)) if m.group(1) else 0
                end = int(m.group(2)) if m.group(2) else size - 1
                end = min(end, size - 1)
                if start > end or start >= size:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
                length = end - start + 1
                self.send_response(206)
                self.send_header("Content-Type", ctype)
                self.send_header("Accept-Ranges", "bytes")
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
                self.send_header("Content-Length", str(length))
                self.send_header("Cache-Control", "no-cache")
                self.end_headers()
                with target.open("rb") as f:
                    f.seek(start)
                    rem = length
                    while rem > 0:
                        chunk = f.read(min(65536, rem))
                        if not chunk:
                            break
                        self.wfile.write(chunk)
                        rem -= len(chunk)
                return

        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(size))
        self.send_header("Cache-Control", "no-store" if target.suffix.lower() in (".json", ".html") else "no-cache")
        self.end_headers()
        with target.open("rb") as f:
            while True:
                chunk = f.read(65536)
                if not chunk:
                    break
                self.wfile.write(chunk)


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", PORT), RangeRequestHandler)
    print(f"[mv] Serving {MV_ROOT} at http://127.0.0.1:{PORT}/hachimi-mv/index.html", flush=True)
    server.serve_forever()
