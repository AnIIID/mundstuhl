"""Nur Spracheingabe für das lokale Studio. 512 PCM16-Samples je Nachricht."""
import asyncio
from collections import deque
from concurrent.futures import ThreadPoolExecutor
import http.client
import json
import os
from pathlib import Path
import sys

from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

HOST = "127.0.0.1"
PORT = 8786
STUDIOS = {f"http://{HOST}:{p}" for p in (8775, 8764, *range(8766, 8775))}
ROOT = Path(__file__).resolve().parents[1]
os.environ["HF_HUB_OFFLINE"] = "1"
cpu = ThreadPoolExecutor(max_workers=1)
models = None


def load():
    global models
    if models:
        return models
    import numpy as np
    import sherpa_onnx
    from faster_whisper.vad import get_vad_model
    home = Path(os.environ.get("LOTSE_ISACC_HOME") or ROOT.parent / "Isacc/Isacc")
    folder = Path(os.environ.get("MUNDSTUHL_PARAKEET") or
                  home / "05_Betrieb/modelle/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8")
    files = {key: str(folder / (key + ".int8.onnx")) for key in ("encoder", "decoder", "joiner")}
    ear = sherpa_onnx.OfflineRecognizer.from_transducer(
        **files, tokens=str(folder / "tokens.txt"), num_threads=6, model_type="nemo_transducer")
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
    models = np, ear, get_vad_model().session, turn.SmartTurn()
    return models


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

    def decode(self, audio, final):
        stream = self.ear.create_stream()
        stream.accept_waveform(16000, audio)
        self.ear.decode_stream(stream)
        return stream.result.text.strip(), self.turn(audio) if final else 0

    async def recognize(self, final):
        audio = self.np.concatenate(self.frames)
        text, confidence = await asyncio.get_running_loop().run_in_executor(cpu, self.decode, audio, final)
        if text:
            await self.emit("draft" if final else "partial", text=text)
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
        if voiced and self.count % 45 == 0 and not self.partial:
            self.partial = asyncio.create_task(self.recognize(False))
        # Nach 160 ms bereits die Antwort vorbereiten, Ton bis zum Ende sperren.
        limit = len(self.frames) >= 750
        if not self.pending and (self.quiet >= 5 or limit):
            self.cancel()
            self.pending = asyncio.create_task(self.recognize(True))
        if not self.pending or not limit and not self.pending.done():
            return
        text, confidence = await self.pending
        if not limit and self.quiet < (13 if confidence >= .8 else 39):
            return
        await self.emit("end" if text and self.count >= 5 else "empty")
        self.pending = None
        self.frames.clear()


async def handle(ws):
    if ws.request.path != "/hoeren" or ws.request.headers.get("Host") != f"{HOST}:{PORT}":
        return await ws.close(1008)
    if not await asyncio.to_thread(studio, ws.request.headers.get("Origin")):
        return await ws.close(1008)
    listener = None
    try:
        listener = Listener(ws, await asyncio.get_running_loop().run_in_executor(cpu, load))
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
