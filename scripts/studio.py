"""Lokale Serena-Synthese, getrennte GPU-Prozesse geben VRAM nach jedem Schritt frei."""
import base64
import json
import os
import re
import subprocess
import sys
import tempfile
import threading
import traceback
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)
os.environ.update(HF_HUB_OFFLINE="1", PYTHONUTF8="1")
HOST = "127.0.0.1:8764"
URL = "http://" + HOST
busy = threading.Lock()
assets = {"/" + p.name for p in ROOT.glob("*.js")}
assets.update({"/mundstudio.html", "/sprecherin.webp", "/lippenkante.png",
               "/mundmasken.png", "/audio/qwen-de-a.wav", "/audio/qwen-de-b.wav"})


def render(text):
    with tempfile.TemporaryDirectory() as folder:
        wav = Path(folder) / "serena.wav"
        for args in (["treiberton_qwen.py", "serena", folder, "serena=German=" + text],
                     ["align_de.py", str(wav)]):
            subprocess.run([sys.executable, "-I", "scripts/" + args[0], *args[1:]],
                           check=True, timeout=300)
        data = json.loads(wav.with_suffix(".v3.json").read_text("utf8"))
        return dict(wav=base64.b64encode(wav.read_bytes()).decode(),
                    marks=data["metadata"]["ctc"],
                    cues=[[c["start"], c["value"]] for c in data["mouthCues"]])


class Studio(SimpleHTTPRequestHandler):
    def send_head(self):
        if self.path == "/":
            self.path = "/mundstudio.html"
        if self.headers.get("Host") != HOST or self.path not in assets:
            return self.send_error(404)
        return super().send_head()

    def do_POST(self):
        if (self.path != "/serena" or self.headers.get("Host") != HOST
                or self.headers.get("Origin") != URL
                or self.headers.get_content_type() != "application/json"):
            return self.send_error(403)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 4096:
                raise ValueError()
            text = json.loads(self.rfile.read(size))
            if not isinstance(text, str) or not re.fullmatch(r"""[a-zA-ZäöüÄÖÜß .,!?;:…„“”"'()–—\-\s]{1,500}""", text) or not re.search("[a-zäöüß]", text, re.I):
                raise ValueError()
        except ValueError:
            return self.send_error(400)
        if not busy.acquire(False):
            return self.send_error(409)
        try:
            body = json.dumps(render(text)).encode()
        except Exception:
            traceback.print_exc()
            return self.send_error(500)
        finally:
            busy.release()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 8764), Studio) as server:
        print(URL, flush=True)
        if "--open" in sys.argv:
            webbrowser.open(URL)
        server.serve_forever()
