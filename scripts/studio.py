"""Lokales Avatarstudio mit Qwen-Streaming und getrennten Prozessen für Aufnahmen."""
import base64
import gc
import hashlib
from concurrent.futures import ThreadPoolExecutor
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
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)
os.environ.update(HF_HUB_OFFLINE="1", PYTHONUTF8="1")
PORTS = (8775, 8764, 8766, 8767, 8768, 8769, 8770, 8771, 8772, 8773, 8774,)
busy = threading.Lock()
# Neue Figuren können bei laufendem Studio hinzukommen. Nur einzelne
# öffentliche Skripte und Ebenen zulassen, keine Unterordner oder Rohbilder.
public_file = re.compile(r"/(?:(?:web|daten)/[a-zA-Z0-9_-]+\.js|quelle/ebenen/[a-zA-Z0-9_-]+\.webp)")
assets = set()
three = "/_tools/humanoit/node_modules/three/"
assets.update(three + file for file in (
    "build/three.module.js", "build/three.core.js", "examples/jsm/loaders/GLTFLoader.js",
    "examples/jsm/utils/BufferGeometryUtils.js"))
assets.update({"/_tools/ghoul-humanoit.glb", "/_tools/ghoul-probe.glb"})
piper = "/_tools/piper/"
assets.update(piper + "de_DE-thorsten-low.onnx" + suffix for suffix in ("", ".json"))
assets.update(piper + "node_modules/onnxruntime-web/dist/ort" + suffix
              for suffix in (".wasm.min.js", "-wasm-simd.wasm", "-wasm.wasm"))
assets.update(piper + "node_modules/@diffusionstudio/piper-wasm/build/piper_phonemize." + ext
              for ext in ("js", "data", "wasm"))
assets.update("/ergebnis/" + name + ".mp4" for name in (
    "morgen-nora-kontakt", "morgen-nora-zahnlicht", "vergleich/morgen-nora-zahnlicht", "morgen-nora", "morgen-v8", "morgen-v10-vace", "vergleich/morgen-kiefer-v10",
    "baecker-v8", "baecker-v9-vace", "baecker-v10-vace", "mama-v10-vace", "bruecke-v8"))
assets.add("/_tools/gnm/diego-labor.json")
assets.add("/_tools/phonetik/thorsten.onnx")
assets.add("/_tools/phonetik/thorsten-high.onnx")
# Nur kuratierte Hörproben, keine beliebigen Dateien im Vergleichsordner.
for sample in ("kontakt", "rundung", "frage", "umlaut", "karte", "zahlen", "einheiten", "kuerzel", "alltag"):
    for style in ("", "-neu", "-klar", "-hoch"):
        assets.update("/ergebnis/vergleich/ghul-" + sample + style + ext for ext in (".json", ".wav"))
for sample in ("eric", "ryan", "klar", "betont", "einzeln"):
    assets.update("/ergebnis/vergleich/ghul-sch-" + sample + ext for ext in (".json", ".wav"))
# Only these public extracts are served. Private laboratory runs stay local.
assets.update("/_tools/riglabor/ghoul/" + filename for filename in (
    "motion.json", "Diego0.wav", "Diego1.wav", "Diego2.wav", "Gereon0.wav", "Carolin0.wav"))
assets.update({"/web/ghoul.html", "/web/nrmlz_bg.wasm", "/web/studio.css", "/quelle/vault-boy.png", "/quelle/ghoul-lederjacke.png", "/quelle/ghul-frau.png", "/quelle/fiete-funk.png"})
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


aligner = None


def align_pcm(text, pcm):
    """Abgleich im Serverprozess. Ein eigener Prozess kostet je Satz rund
    neun Sekunden Importzeit und verdrängt Qwen von der Grafikkarte."""
    global aligner
    import importlib.util
    import numpy as np
    import torch
    if aligner is None:
        spec = importlib.util.spec_from_file_location("align_de", ROOT / "scripts/align_de.py")
        tool = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(tool)
        root = ROOT / "_tools/de"
        net = tool.Wav2Vec2ForCTC.from_pretrained(root, weights_only=True).eval().to(
            "cuda" if torch.cuda.is_available() else "cpu")
        aligner = tool, net, json.loads((root / "vocab.json").read_text("utf8"))
    tool, net, vocab = aligner
    x = torch.tensor(np.frombuffer(pcm, "<i2").astype(np.float32) / 32768)
    with torch.inference_mode():
        scores = net(((x - x.mean()) / x.std())[None].to(net.device)).logits[0]
    marks = tool.forced(scores.float().cpu().numpy(), text.strip(), vocab)
    return dict(marks=marks,
                cues=[[c["start"], c["value"]] for c in tool.cues(marks, len(x) / 16000)])


# Alle CUDA-Graphen auf demselben Thread erstellen und wiederverwenden.
worker = ThreadPoolExecutor(max_workers=1)
speakers = ("serena", "ryan", "vivian", "aiden", "dylan", "eric", "ono_anna", "sohee", "uncle_fu")
model = None
last_stream = 0


def release_voice():
    global model, last_stream, aligner
    last_stream = 0
    aligner = None
    if model is not None:
        import torch
        model = None
        gc.collect()
        torch.cuda.empty_cache()


def stream_voice(handler, speaker, text):
    global model, last_stream
    import numpy as np
    from faster_qwen3_tts import FasterQwen3TTS

    def send(**item):
        handler.wfile.write(json.dumps(item).encode() + b"\n")

    handler.send_response(200)
    handler.send_header("Content-Type", "application/x-ndjson")
    handler.send_header("Cache-Control", "no-store")
    handler.end_headers()
    try:
        if model is None:
            send(loading=True)
            model = FasterQwen3TTS.from_pretrained(
                "Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice", local_files_only=True)
        # Beim Auswählen mit einer kurzen Probe auch die CUDA-Graphen vorbereiten.
        # Bei direktem Abschicken ist der erste Satz selbst die Aufwärmphase.
        if text or not last_stream:
            for audio, rate, _ in model.generate_custom_voice_streaming(
                    text=text or "Hallo.", language="German", speaker=speaker,
                    chunk_size=4, max_new_tokens=min(1800, 60 + len(text) * 4)):
                if text and audio.size:
                    pcm = (np.clip(audio, -1, 1) * 32767).astype("<i2")
                    send(pcm=base64.b64encode(pcm.tobytes()).decode(), rate=int(rate))
        send(done=True)
    except ConnectionError:
        # Der Tab hat zu einer anderen Aufnahme gewechselt.
        return
    except Exception:
        traceback.print_exc()
        release_voice()
        send(error=True)
    finally:
        last_stream = time.monotonic() if model is not None else 0


# Nur fest gewählte Gratisvarianten. Weder Ziel noch Preisgrenzen kommen vom Browser.
FREE_DIALOG = ("google/gemma-4-31b-it:free", "google/gemma-4-26b-a4b-it:free",
               "nvidia/nemotron-3.5-super-vl:free")


def router_key():
    key = os.getenv("OPENROUTER_API_KEY", "").strip()
    if not key and os.name == "nt":
        # Auch eine nach dem Studiostart gesetzte Benutzervariable erkennen.
        import winreg
        try:
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, "Environment") as env:
                key = winreg.QueryValueEx(env, "OPENROUTER_API_KEY")[0].strip()
        except OSError:
            pass
    return key


def router_request(data):
    if not isinstance(data, dict) or data.get("model") not in FREE_DIALOG:
        raise ValueError()
    msgs = data.get("messages")
    if not isinstance(msgs, list) or not 2 <= len(msgs) <= 20 or len(msgs) % 2:
        raise ValueError()
    for i, msg in enumerate(msgs):
        role = "system" if not i else "user" if i % 2 else "assistant"
        if (not isinstance(msg, dict) or set(msg) != {"role", "content"} or msg["role"] != role
                or not isinstance(msg["content"], str) or not 0 < len(msg["content"]) <= 6000):
            raise ValueError()
    return {"model": data["model"], "messages": msgs, "stream": True,
            "max_tokens": 620, "temperature": .65, "reasoning": {"enabled": False},
            "response_format": {"type": "json_object"},
            "provider": {"max_price": {"prompt": 0, "completion": 0, "request": 0}}}


def router_dialog(handler, data):
    if data == {"status": True}:
        body = json.dumps({"ready": bool(router_key()), "models": FREE_DIALOG}).encode()
        handler.send_response(200)
        handler.send_header("Content-Type", "application/json")
        handler.send_header("Cache-Control", "no-store")
        handler.send_header("Content-Length", str(len(body)))
        handler.end_headers()
        handler.wfile.write(body)
        return
    request = router_request(data)
    key = router_key()
    if not key:
        return handler.send_error(503)
    conn = http.client.HTTPSConnection("openrouter.ai", timeout=9)
    started = False

    def send(row):
        handler.wfile.write(json.dumps(row).encode() + b"\n")

    try:
        conn.request("POST", "/api/v1/chat/completions", json.dumps(request),
                     {"Authorization": "Bearer " + key, "Content-Type": "application/json",
                      "Accept": "text/event-stream"})
        response = conn.getresponse()
        if response.status == 429:
            # Nur die bekannte Kategorie übertragen, nie den Fehlertext des Anbieters.
            try:
                error = json.loads(response.read(16384))["error"]["metadata"]
                shared = error.get("limit_source") == "upstream_provider_shared_pool"
            except (ValueError, KeyError, TypeError, AttributeError, OSError, http.client.HTTPException):
                shared = False
            handler.send_response(429)
            if shared:
                handler.send_header("X-Mundstuhl-Limit", "shared")
            handler.send_header("Content-Length", "0")
            handler.end_headers()
            return
        if response.status != 200:
            return handler.send_error(response.status if response.status in (401, 403) else 502)
        handler.send_response(200)
        handler.send_header("Content-Type", "application/x-ndjson")
        handler.send_header("Cache-Control", "no-store")
        handler.end_headers()
        started = True
        # Nur sichtbaren Text reichen wir an den Satzleser weiter.
        deadline = time.monotonic() + 20
        while time.monotonic() < deadline:
            row = response.readline(65537)
            if not row or len(row) > 65536:
                break
            if not row.startswith(b"data:"):
                continue
            raw = row[5:].strip()
            if raw == b"[DONE]":
                return
            event = json.loads(raw)
            if event.get("error"):
                break
            if not event.get("choices"):
                continue
            choice = event["choices"][0]
            if choice.get("error"):
                break
            text = choice.get("delta", {}).get("content")
            if isinstance(text, str) and text:
                send({"message": {"content": text}})
        send({"error": True})
    except (OSError, http.client.HTTPException, ValueError, TypeError, AttributeError, KeyError):
        # Keine fremden Fehlertexte, Gesprächsinhalte oder Schlüssel protokollieren.
        if started:
            send({"error": True})
        else:
            handler.send_error(502)
    finally:
        conn.close()


class Studio(SimpleHTTPRequestHandler):
    # Auch ein neu freigegebenes Vorschaubild erfordert die aktuelle Liste.
    server_version = "Mundstuhl/24-" + hashlib.sha256("\n".join(sorted(assets)).encode()).hexdigest()[:12]
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      ".mjs": "text/javascript", ".wasm": "application/wasm"}

    def end_headers(self):
        if self.command in ("HEAD", "GET"):
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def send_head(self):
        self.path = self.path.partition("?")[0]
        if self.headers.get("Host") != HOST:
            return self.send_error(404)
        if self.path == "/":
            self.send_response(302)
            self.send_header("Location", "/web/ghoul.html?live=1&sprechprobe=1")
            self.end_headers()
            return
        if self.path in ("/daten/lautpaare.js", "/daten/nora-live.js"):
            if self.path == "/daten/lautpaare.js":
                with open("daten/lautabgleich.js", "rb") as source:
                    payload = source.readline()
            else:
                raw = Path("daten/nora.js").read_text(encoding="utf-8")
                profile = json.loads(raw.partition("=")[2].strip().rstrip(";"))
                profile.pop("tracks", None)
                profile.pop("reference", None)
                payload = ("const noraProfile=" + json.dumps(profile)).encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/javascript")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            import io
            return io.BytesIO(payload)
        if self.path not in assets:
            if not public_file.fullmatch(self.path):
                return self.send_error(404)
            file = ROOT / self.path[1:]
            if not file.is_file() or file.resolve() != file:
                return self.send_error(404)
        return super().send_head()

    def do_POST(self):
        if (self.path not in ("/openrouter", "/antwort", "/qwen", "/serena", "/align", "/film", "/film-vace") or self.headers.get("Host") != HOST
                or self.headers.get("Origin") != URL
                or self.headers.get_content_type() != "application/json"):
            return self.send_error(403)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            align = self.path == "/align"
            if not 0 < size <= (4_000_000 if align else 65536 if self.path == "/openrouter" else 4096):
                raise ValueError()
            text = json.loads(self.rfile.read(size))
            if self.path == "/openrouter":
                try:
                    return router_dialog(self, text)
                except ConnectionError:
                    # Nach Einwurf oder lokaler Übernahme ist der Browser weg.
                    # router_dialog schließt den Anbieter in seinem finally.
                    return
            if self.path == "/antwort":
                token = os.environ.get("GROQ_API_KEY")
                model_id = os.environ.get("GROQ_MODEL")
                if not token or not model_id:
                    return self.send_error(503)
                if not isinstance(text, str) or not 1 <= len(text) <= 500:
                    return self.send_error(400)
                data = {"model": model_id, "max_completion_tokens": 130, "messages": [
                    {"role": "system", "content": "Antworte mündlich auf Deutsch in höchstens zwei kurzen Sätzen ohne Markdown."},
                    {"role": "user", "content": text}]}
                conn = http.client.HTTPSConnection("api.groq.com", timeout=12)
                try:
                    conn.request("POST", "/openai/v1/chat/completions", json.dumps(data),
                                 {"Authorization": "Bearer " + token, "Content-Type": "application/json"})
                    response = conn.getresponse()
                    if response.status != 200:
                        return self.send_error(502)
                    answer = json.loads(response.read())["choices"][0]["message"]["content"]
                    body = json.dumps(answer.strip()[:500]).encode()
                except Exception:
                    return self.send_error(502)
                finally:
                    conn.close()
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                return
            if self.path == "/qwen":
                if not isinstance(text, dict) or text.get("speaker") not in speakers:
                    raise ValueError()
                speaker, phrase = text["speaker"], text.get("text")
                if not isinstance(phrase, str) or len(phrase) > 500 or (phrase and not any(c.isalnum() for c in phrase)):
                    raise ValueError()
                if not busy.acquire(timeout=30):
                    return self.send_error(409)
                try:
                    worker.submit(stream_voice, self, speaker, phrase).result()
                except ConnectionError:
                    pass
                except Exception:
                    traceback.print_exc()
                    return self.send_error(503)
                finally:
                    busy.release()
                return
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
            if align:
                try:
                    body = json.dumps(worker.submit(align_pcm, text, pcm).result()).encode()
                except ValueError:
                    return self.send_error(422)
            else:
                worker.submit(release_voice).result()
            vace = self.path == "/film-vace"
            if vace:
                try:
                    with socket.create_connection(("127.0.0.1", 8188), timeout=2):
                        pass
                except OSError:
                    return self.send_error(503)
            if not align:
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

    def service_actions(self):
        if last_stream and time.monotonic() - last_stream > 300 and busy.acquire(False):
            try:
                worker.submit(release_voice).result()
            finally:
                busy.release()

    def server_bind(self):
        if os.name == "nt":
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


def serve(port):
    global HOST, URL
    HOST = f"127.0.0.1:{port}"
    URL = "http://" + HOST
    # Der Server läuft ohne Konsole. Ohne Protokoll hinterlässt sein Ende keine Spur.
    log = open(ROOT / "_tools/studio.log", "a", encoding="utf8", buffering=1)
    sys.stdout = sys.stderr = log
    os.dup2(log.fileno(), 2)
    print(time.strftime("%d.%m.%Y %H:%M:%S"), "Start auf Port", port, "PID", os.getpid())
    with StudioServer(("127.0.0.1", port), Studio) as server:
        server.serve_forever()


def ready(port):
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=0.5)
    try:
        conn.request("HEAD", "/web/ghoul.html")
        response = conn.getresponse()
        return response.status == 200 and response.getheader("Server", "").startswith(Studio.server_version + " ")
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


def launch_listener():
    """Eigenes CPU-Ohr auch für bereits geöffnete Studios derselben Version."""
    python = Path(os.environ.get("MUNDSTUHL_OHR_PY") or
                  ROOT.parent / "ACC Tauri/output/tts-hoertest/sopro/Scripts/python.exe")
    if not python.is_file():
        print("Spracherkennung fehlt. MUNDSTUHL_OHR_PY prüfen.", file=sys.stderr)
        return
    try:
        with socket.create_connection(("127.0.0.1", 8786), timeout=.4):
            return
    except OSError:
        pass
    subprocess.Popen([python, "-I", ROOT / "scripts/freisprechen.py", "--log"],
                     stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                     creationflags=subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP)


if __name__ == "__main__":
    if sys.argv[1:2] == ["--serve"]:
        serve(int(sys.argv[2]))
    else:
        url = f"http://127.0.0.1:{launch()}"
        launch_listener()
        print(url, flush=True)
        if "--open" in sys.argv:
            webbrowser.open(url + "/web/ghoul.html?live=1&sprechprobe=1")
