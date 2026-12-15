"""Lokale Serena-Synthese, getrennte GPU-Prozesse geben VRAM nach jedem Schritt frei."""
import base64
import http.client
import json
import os
import re
import socket
import subprocess
import sys
import tempfile
import threading
import time
import traceback
import wave
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)
os.environ.update(HF_HUB_OFFLINE="1", PYTHONUTF8="1")
PORTS = (8764, 8766, 8767, 8768, 8769, 8770, 8771, 8772, 8773, 8774, 8775)
busy = threading.Lock()
assets = {"/" + p.relative_to(ROOT).as_posix()
          for folder in ("web", "daten") for p in (ROOT / folder).glob("*.js")}
assets.update("/ergebnis/" + name + ".mp4" for name in (
    "morgen-nora-kontakt", "morgen-nora-zahnlicht", "vergleich/morgen-nora-zahnlicht", "morgen-nora", "morgen-v8", "morgen-v10-vace", "vergleich/morgen-kiefer-v10",
    "baecker-v8", "baecker-v9-vace", "baecker-v10-vace", "mama-v10-vace", "bruecke-v8"))
assets.update({"/web/ghoul.html", "/web/studio.css", "/quelle/ghoul-lederjacke.png"})
assets.update({"/web/transfer.html", "/lehrer/morgen.mp4", "/_tools/face_landmarker.task"})
vision = "/_tools/transfer/node_modules/@mediapipe/tasks-vision/"
assets.add(vision + "vision_bundle.mjs")
assets.update(vision + "wasm/vision_wasm_" + mode + "internal." + ext
              for mode in ("", "nosimd_") for ext in ("js", "wasm"))
assets.update({"/mundstuhl.html", "/daten/sprecherin.webp", "/ergebnis/vergleich/lippenkante.png",
               "/ergebnis/vergleich/mundmasken.png", "/audio/qwen-de-a.wav", "/audio/qwen-de-b.wav"})


def render(text, movie=False, vace=False):
    with tempfile.TemporaryDirectory() as folder:
        wav = Path(folder) / "serena.wav"
        for args in (["treiberton_qwen.py", "serena", folder, "serena=German=" + text],
                     ["align_de.py", str(wav)]):
            subprocess.run([sys.executable, "-I", "scripts/" + args[0], *args[1:]],
                           check=True, timeout=300)
        if movie:
            output = wav.with_suffix(".mp4")
            subprocess.run([ROOT / "_tools/venv/Scripts/python.exe", "-I", "scripts/client.py",
                            "--voice", wav, output], check=True, timeout=600)
            if vace:
                python = ROOT / "_tools/venv/Scripts/python.exe"
                mask = wav.with_suffix(".mask.mp4")
                result = wav.with_suffix(".vace.mp4")
                subprocess.run([python, "-I", "scripts/filmcheck.py", output,
                                wav.with_suffix(".v3.json"), mask], check=True, timeout=600)
                subprocess.run([python, "-I", "scripts/vace.py", output, mask, result],
                               check=True)
                output = result
            return output.read_bytes()
        data = json.loads(wav.with_suffix(".v3.json").read_text("utf8"))
        return dict(wav=base64.b64encode(wav.read_bytes()).decode(),
                    marks=data["metadata"]["ctc"],
                    cues=[[c["start"], c["value"]] for c in data["mouthCues"]])


def align_video(text, pcm):
    with tempfile.TemporaryDirectory() as folder:
        wav = Path(folder) / "video.wav"
        with wave.open(str(wav), "wb") as stream:
            stream.setparams((1, 2, 16000, 0, "NONE", "NONE"))
            stream.writeframes(pcm)
        wav.with_suffix(".txt").write_text(text, encoding="utf8")
        subprocess.run([sys.executable, "-I", "scripts/align_de.py", str(wav)],
                       check=True, timeout=300)
        data = json.loads(wav.with_suffix(".v3.json").read_text("utf8"))
        return dict(marks=data["metadata"]["ctc"],
                    cues=[[c["start"], c["value"]] for c in data["mouthCues"]])


class Studio(SimpleHTTPRequestHandler):
    server_version = "Mundstuhl/12"
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      ".mjs": "text/javascript", ".wasm": "application/wasm"}

    def send_head(self):
        if self.path == "/":
            self.path = "/mundstuhl.html"
        if self.headers.get("Host") != HOST or self.path not in assets:
            return self.send_error(404)
        return super().send_head()

    def do_POST(self):
        if (self.path not in ("/serena", "/align", "/film", "/film-vace") or self.headers.get("Host") != HOST
                or self.headers.get("Origin") != URL
                or self.headers.get_content_type() != "application/json"):
            return self.send_error(403)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            align = self.path == "/align"
            if not 0 < size <= (4_000_000 if align else 4096):
                raise ValueError()
            text = json.loads(self.rfile.read(size))
            if align:
                if not isinstance(text, dict) or not isinstance(text.get("pcm"), str):
                    raise ValueError()
                pcm = base64.b64decode(text["pcm"], validate=True)
                if not 3200 <= len(pcm) <= 90 * 32000 or len(pcm) % 2:
                    raise ValueError()
                text = text.get("text")
            if not isinstance(text, str) or not re.fullmatch(r"""[a-zA-ZäöüÄÖÜß .,!?;:…„“”"'()–—\-\s]{1,500}""", text) or not re.search("[a-zäöüß]", text, re.I):
                raise ValueError()
        except ValueError:
            return self.send_error(400)
        if not busy.acquire(False):
            return self.send_error(409)
        try:
            movie = self.path in ("/film", "/film-vace")
            vace = self.path == "/film-vace"
            if vace:
                try:
                    with socket.create_connection(("127.0.0.1", 8188), timeout=2):
                        pass
                except OSError:
                    return self.send_error(503)
            if align:
                try:
                    body = json.dumps(align_video(text, pcm)).encode()
                except subprocess.CalledProcessError:
                    return self.send_error(422)
            else:
                body = render(text, True, vace) if movie else json.dumps(render(text)).encode()
        except Exception:
            traceback.print_exc()
            return self.send_error(500)
        finally:
            busy.release()
        self.send_response(200)
        self.send_header("Content-Type", "video/mp4" if movie else "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class StudioServer(ThreadingHTTPServer):
    # Windows permits duplicate listeners with SO_REUSEADDR.
    allow_reuse_address = False

    def server_bind(self):
        if os.name == "nt":
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


def serve(port):
    global HOST, URL
    HOST = f"127.0.0.1:{port}"
    URL = "http://" + HOST
    with StudioServer(("127.0.0.1", port), Studio) as server:
        server.serve_forever()


def ready(port):
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=0.5)
    try:
        conn.request("HEAD", "/mundstuhl.html")
        response = conn.getresponse()
        return response.status == 200 and response.getheader("Server", "").startswith("Mundstuhl/12 ")
    except (OSError, http.client.HTTPException):
        return False
    finally:
        conn.close()


def launch():
    for port in PORTS:
        if ready(port):
            return port
    for port in PORTS:
        child = subprocess.Popen(
            [sys.executable, "-I", __file__, "--serve", str(port)],
            stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            creationflags=subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP,
        )
        deadline = time.monotonic() + 5
        while time.monotonic() < deadline:
            if ready(port):
                return port
            if child.poll() is not None:
                break
            time.sleep(0.1)
        if child.poll() is None:
            raise SystemExit(f"Mundstuhl auf Port {port} antwortet noch nicht.")
    raise SystemExit(f"Mundstuhl auf den Ports {PORTS} nicht erreichbar. Portbelegung prüfen.")


if __name__ == "__main__":
    if sys.argv[1:2] == ["--serve"]:
        serve(int(sys.argv[2]))
    else:
        url = f"http://127.0.0.1:{launch()}"
        print(url, flush=True)
        if "--open" in sys.argv:
            webbrowser.open(url)
