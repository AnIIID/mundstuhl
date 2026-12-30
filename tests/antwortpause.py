"""Mundstuhl-Ohr ohne Mikrofon und Modellgewichte prüfen."""
import asyncio
import json
from pathlib import Path
import sys
import threading
import unittest

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from freisprechen import Listener, pause_frames


class Turn(unittest.IsolatedAsyncioTestCase):
    async def send(self, raw):
        self.events.append(json.loads(raw))

    def run_vad(self, _, inputs):
        return inputs["input"][0, -1], inputs["h"], inputs["c"]

    def setUp(self):
        self.events = []
        self.confidence = .9
        self.utterance = "Wie ist mein Name?"
        # Beide Auswertungen müssen gleichzeitig arbeiten können.
        pair = threading.Barrier(2, timeout=2)

        def recognize(audio):
            pair.wait()
            return self.utterance

        def finished(audio):
            pair.wait()
            return self.confidence

        vad = type("Vad", (), {"run": self.run_vad})()
        self.ear = Listener(self, (np, recognize, vad, finished))
        self.addCleanup(self.ear.cancel)

    async def push(self, n, speech=False):
        raw = np.full(512, 30000 if speech else 0, "<i2").tobytes()
        for _ in range(n):
            await self.ear.push(raw)

    async def test_pause_resume(self):
        await self.push(7, True)
        await self.push(2)
        await self.ear.pending
        self.assertTrue(self.events[-1]["complete"])
        await self.push(6)
        await self.push(5, True)
        self.assertEqual(self.events[-1]["event"], "resume")
        await self.push(2)
        await self.ear.pending
        await self.push(7)
        self.assertEqual([x["event"] for x in self.events], ["start", "draft", "resume", "draft", "end"])

    async def test_thinking(self):
        self.confidence = .3
        self.utterance = "Ich wollte noch sagen, dass"
        await self.push(8, True)
        await self.push(2)
        await self.ear.pending
        await self.push(36)
        self.assertFalse(self.events[-1]["complete"])
        self.assertEqual(self.events[-1]["event"], "draft")
        await self.push(1)
        self.assertEqual(self.events[-1]["event"], "end")

    def test_questions(self):
        self.assertEqual(pause_frames("Hallo. Wie heißt du?", .4), 16)
        self.assertEqual(pause_frames("Wo bist du?", .95), 9)
        self.assertEqual(pause_frames("Wie bitte?", .1), 39)
        self.assertEqual(pause_frames("Wie heißt du? Ich wollte", .55), 39)


if __name__ == "__main__":
    unittest.main()
