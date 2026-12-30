"""Nur Spracheingabe für das lokale Studio. 512 PCM16-Samples je Nachricht."""
import asyncio
import ctypes as ct
import gzip
import weakref
import zlib
from collections import deque
from concurrent.futures import ThreadPoolExecutor
import http.client
import json
import os
from pathlib import Path
import re
import sys

from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

HOST = "127.0.0.1"
PORT = 8786
STUDIOS = {f"http://{HOST}:{p}" for p in (8775, 8764, *range(8766, 8775))}
ROOT = Path(__file__).resolve().parents[1]
os.environ["HF_HUB_OFFLINE"] = "1"
cpu = ThreadPoolExecutor(max_workers=1)
turn_cpu = ThreadPoolExecutor(max_workers=1)
models = None
ears = {}


class TinyASR:
    """Ein Modell im CPU-Thread, ein Decoder pro Zwischenstand oder Satz."""

    def __init__(self, tools):
        lib = ct.CDLL(str(tools / "target/release/tinyasr.dll"))
        ptr, size, string = ct.c_void_p, ct.c_size_t, ct.c_char_p

        def bind(name, result, *args):
            fn = getattr(lib, "tinyasr_" + name)
            fn.restype, fn.argtypes = result, args
            return fn

        load = bind("load", ptr, string, size, string, size, string, size)
        free = bind("free", None, ptr)
        threads = bind("set_threads", None, ptr, ct.c_uint32)
        self.new = bind("file_new", ptr, ptr, string, ct.c_uint32, string, size)
        self.push = bind("file_push", None, ptr, ptr, size)
        self.finish = bind("file_finish", None, ptr)
        self.next_piece = bind("file_next", string, ptr)
        self.release = bind("file_free", None, ptr)
        model = gzip.decompress((tools / "models/fr-de.tzf.gz").read_bytes())
        vad = gzip.decompress((tools / "models/silero_vad.onnx.gz").read_bytes())
        err = ct.create_string_buffer(512)
        self.model = load(model, len(model), vad, len(vad), err, len(err))
        if not self.model:
            raise ValueError(err.value.decode())
        weakref.finalize(self, free, self.model)
        threads(self.model, 4)

    def decode(self, audio):
        err = ct.create_string_buffer(512)
        decoder = self.new(self.model, b"de", 4, err, len(err))
        if not decoder:
            raise ValueError(err.value.decode())
        try:
            # Listener liefert höchstens 24 Sekunden zusammenhängendes Float32-Mono.
            self.push(decoder, audio.ctypes.data, audio.size)
            self.finish(decoder)
            words = []
            while piece := self.next_piece(decoder):
                words.extend(word["text"] for word in json.loads(piece))
            return " ".join(words).strip()
        finally:
            self.release(decoder)


def load_ear(home, choice=None):
    choice = choice or os.environ.get("MUNDSTUHL_ASR", "auto").lower()
    if choice not in ("auto", "tinyasr", "parakeet"):
        raise ValueError("MUNDSTUHL_ASR erwartet auto, tinyasr oder parakeet")
    if choice != "parakeet":
        try:
            ear = TinyASR(ROOT / "_tools/tinyasr")
            print("Spracherkennung mit TinyASR (de)", flush=True)
            return ear.decode
        except (OSError, ValueError, AttributeError, EOFError, zlib.error) as exc:
            if choice == "tinyasr":
                raise
            print(f"TinyASR nicht verfügbar ({exc}), verwende Parakeet", flush=True)
    import sherpa_onnx
    folder = Path(os.environ.get("MUNDSTUHL_PARAKEET") or
                  home / "05_Betrieb/modelle/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8")
    files = {key: str(folder / (key + ".int8.onnx")) for key in ("encoder", "decoder", "joiner")}
    ear = sherpa_onnx.OfflineRecognizer.from_transducer(
        **files, tokens=str(folder / "tokens.txt"), num_threads=6, model_type="nemo_transducer")

    def decode(audio):
        stream = ear.create_stream()
        stream.accept_waveform(16000, audio)
        ear.decode_stream(stream)
        return stream.result.text.strip()

    return decode


def load(choice=None):
    global models
    import numpy as np
    from faster_whisper.vad import get_vad_model
    home = Path(os.environ.get("LOTSE_ISACC_HOME") or ROOT.parent / "Isacc/Isacc")
    if choice not in ears:
        ears[choice] = load_ear(home, choice)
    if models:
        return np, ears[choice], *models
    # Nur die lokale ONNX-Auswertung, kein Isacc-Server und keine Werkzeuge.
    import importlib.util
    helpers = home / "06_Werkstatt/server"
    if sys.platform == "win32":
        # Wie Isacc die Windows-Drosselung für den eigenen Hintergrundprozess aufheben.
        import runpy
        runpy.run_path(str(helpers / "server_power.py"))["disable_power_throttling"]()
    spec = importlib.util.spec_from_file_location("turn", helpers / "smart_turn.py")
    turn = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(turn)
    models = get_vad_model().session, turn.SmartTurn()
    return np, ears[choice], *models


def studio(origin):
    if origin not in STUDIOS:
        return False
    conn = http.client.HTTPConnection(HOST, int(origin.rsplit(":", 1)[1]), timeout=2)
    try:
        conn.request("HEAD", "/web/ghoul.html")
        response = conn.getresponse()
        return response.status == 200 and response.getheader("Server", "").startswith("Mundstuhl/")
    except (OSError, http.client.HTTPException):
        return False
    finally:
        conn.close()


def pause_frames(text, confidence):
    if confidence >= .8:
        return 9
    # Ein Fragezeichen allein entsteht auch bei abgebrochenen Sätzen.
    # Für längere W-Fragen mit gebeugtem Verb eine mittlere Pause zulassen.
    question = re.split(r"[.!?]\s+", text.strip())[-1].lower()
    if (question.endswith("?") and len(question.split()) >= 3
            and re.match(r"^(wer|was|wo|wann|wie|warum|woher|wohin|wieso|weshalb)\s+"
                         r"(bin|bist|ist|sind|seid|war|warst|heißt|heiße|hast|hat|machst|"
                         r"macht|wohnst|kommst|kommt|denkst|meinst|gibt|willst|kannst)\s", question)):
        return 16
    return 39


class Listener:
    def __init__(self, socket, loaded):
        self.socket = socket
        self.np, self.ear, self.vad, self.turn = loaded
        self.ctx = self.np.zeros(64, "f")
        self.h = self.c = self.np.zeros((1, 1, 128), "f")
        self.pre = deque(maxlen=10)
        self.frames = []
        self.run = self.quiet = self.count = 0
        self.pending = self.partial = None

    async def emit(self, event, **info):
        await self.socket.send(json.dumps(dict(event=event, **info)))

    async def recognize(self, final):
        audio = self.np.concatenate(self.frames)
        loop = asyncio.get_running_loop()
        # Verschiedene Modelle. Der ASR-Decoder bleibt strikt seriell.
        if final:
            text, confidence = await asyncio.gather(
                loop.run_in_executor(cpu, self.ear, audio),
                loop.run_in_executor(turn_cpu, self.turn, audio))
        else:
            text, confidence = await loop.run_in_executor(cpu, self.ear, audio), 0
        if text:
            await self.emit("draft" if final else "partial", text=text,
                            complete=final and pause_frames(text, confidence) < 39)
        return text, confidence

    def cancel(self):
        for task in (self.partial, self.pending):
            if task:
                task.cancel()
        self.pending = self.partial = None

    async def push(self, raw):
        frame = self.np.frombuffer(raw, "<i2").astype("f") / 32768
        x = self.np.concatenate((self.ctx, frame))[None]
        self.ctx = frame[-64:]
        prob, self.h, self.c = self.vad.run(None, {"input": x, "h": self.h, "c": self.c})
        voiced = prob.item() > (.40 if self.frames else .62)
        if not self.frames:
            self.pre.append(frame)
            self.run = self.run + 1 if voiced else 0
            if self.run < 4:
                return
            self.frames = list(self.pre)
            self.pre.clear()
            self.count = self.run
            self.run = self.quiet = 0
            await self.emit("start")
            return
        self.frames.append(frame)
        if voiced:
            self.count += 1
            if self.pending:
                self.cancel()
                await self.emit("resume")
            self.quiet = 0
        else:
            self.quiet += 1
        # Maximal ein Zwischenstand in Arbeit. Kein Rückstau bei langer Rede.
        if self.partial and self.partial.done():
            self.partial.result()
            self.partial = None
        # Erster Zwischenstand schon bei kurzen Fragen. Längere Beiträge
        # seltener neu dekodieren, damit die Schlussfassung Vorrang hat.
        if voiced and (self.count == 23 or self.count % 46 == 0) and not self.partial:
            self.partial = asyncio.create_task(self.recognize(False))
        # Früh rechnen, aber erst nach bestätigter Pause hörbar antworten.
        limit = len(self.frames) >= 750
        if not self.pending and (self.quiet >= 2 or limit):
            self.cancel()
            self.pending = asyncio.create_task(self.recognize(True))
        if not self.pending or not limit and not self.pending.done():
            return
        text, confidence = await self.pending
        if not limit and self.quiet < pause_frames(text, confidence):
            return
        await self.emit("end" if text and self.count >= 5 else "empty")
        self.pending = None
        self.frames.clear()


async def handle(ws):
    path, _, query = ws.request.path.partition("?")
    choices = {"": None, "asr=tinyasr": "tinyasr", "asr=parakeet": "parakeet"}
    if path != "/hoeren" or query not in choices or ws.request.headers.get("Host") != f"{HOST}:{PORT}":
        return await ws.close(1008)
    if not await asyncio.to_thread(studio, ws.request.headers.get("Origin")):
        return await ws.close(1008)
    listener = None
    try:
        listener = Listener(ws, await asyncio.get_running_loop().run_in_executor(cpu, load, choices[query]))
        await listener.emit("ready")
        async for message in ws:
            if not isinstance(message, bytes) or len(message) != 1024:
                return await ws.close(1003)
            await listener.push(message)
    except ConnectionClosed:
        pass
    except Exception:
        import traceback
        traceback.print_exc()
        await ws.close(1011, "Spracherkennung nicht verfügbar")
    finally:
        if listener:
            listener.cancel()


async def main():
    async with serve(handle, HOST, PORT, origins=list(STUDIOS), max_size=1024, max_queue=12,
                     compression=None, server_header="Mundstuhl-Ohr/1"):
        await asyncio.Future()


if __name__ == "__main__":
    if "--log" in sys.argv:
        sys.stdout = sys.stderr = open(ROOT / "_tools/freisprechen.log", "a", encoding="utf8", buffering=1)
    asyncio.run(main())
