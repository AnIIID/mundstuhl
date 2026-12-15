"""Regressionstests ohne GPU. Aus dem Projektstamm mit der Bildanalyse-venv starten."""
import runpy
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import cv2 as cv
import numpy as np


vace = runpy.run_path("scripts/vace.py")
video = Path("ergebnis/baecker-v8.mp4")
mask = Path("ergebnis/baecker-v8-maske.mp4")


class VideoTest(unittest.TestCase):
    def test_tail_and_audio(self):
        calls = []

        def identity(frames, masks, *_):
            calls.append(len(frames))
            return [frame[vace["ROI"]] for frame in frames]

        with tempfile.TemporaryDirectory() as folder, patch.dict(
                vace["render"].__globals__, window=identity):
            out = Path(folder)/"test.mp4"
            vace["render"](video, mask, out, 10, .32, 50)
            cap = cv.VideoCapture(str(out))
            self.assertEqual(cap.get(cv.CAP_PROP_FRAME_COUNT), 50)
            self.assertEqual(cap.get(cv.CAP_PROP_FPS), 25)
            cap.release()
            self.assertEqual(calls, [49, 9])

    def test_error_leaves_no_movie(self):
        def fail(*args):
            raise RuntimeError("ComfyUI")

        with tempfile.TemporaryDirectory() as folder, patch.dict(
                vace["render"].__globals__, window=fail):
            out = Path(folder)/"test.mp4"
            with self.assertRaisesRegex(RuntimeError, "ComfyUI"):
                vace["render"](video, mask, out, 10, .32, 1)
            self.assertFalse(out.exists())

    def test_mask(self):
        src = np.zeros((960,540,3), np.uint8)
        region = src.copy()
        region[420:460,240:340] = 255
        vace["refine"](src, region, np.full((288,384,3), 255, np.uint8))
        self.assertTrue(np.all(src[441,270] == 0))
        self.assertTrue(np.all(src[420,270] > 100))
        src[405:475,225:355] = 0
        self.assertFalse(src.any())


if __name__ == "__main__":
    unittest.main()
