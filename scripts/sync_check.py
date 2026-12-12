"""Grobe Sync-Probe: Korrelation Tonhüllkurve <-> gemessene Mundöffnung im fertigen Video.

Aufruf: python -I sync_check.py <video.mp4> [weitere.mp4 ...]
Misst die Mundöffnung mit MediaPipe neu (unabhängig von der Visemfolge) und korreliert sie
mit der RMS-Lautstärke je Bild, über Versätze von -6..+6 Bildern. Kein SyncNet, nur ein Indiz.
"""
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from lipsync_test import landmarks, MOUTH_RING, INNER  # noqa: E402

LIPS = MOUTH_RING + INNER


def rms_per_frame(video, fps, n):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", video, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
                         capture_output=True).stdout
    a = np.frombuffer(raw, np.int16).astype(np.float32)
    hop = int(16000 / fps)
    return np.array([np.sqrt(np.mean(a[i * hop:(i + 1) * hop] ** 2) + 1e-9) for i in range(n)])


def main():
    for v in sys.argv[1:]:
        fps = cv2.VideoCapture(v).get(cv2.CAP_PROP_FPS)
        pts, _ = landmarks(v, None)
        eye = np.linalg.norm(pts[:, 33] - pts[:, 263], axis=1)
        opening = np.linalg.norm(pts[:, 13] - pts[:, 14], axis=1) / eye
        env = rms_per_frame(v, fps, len(opening))
        best = max(((np.corrcoef(np.roll(env, lag), opening)[0, 1], lag) for lag in range(-6, 7)))
        # Sprungmaß: Weg der Lippenpunkte von Bild zu Bild, relativ zu Augen und Nase, in % des Augenabstands
        rel = (pts[:, LIPS] - pts[:, [33, 263, 4]].mean(1, keepdims=True)) / eye[:, None, None]
        step = np.linalg.norm(rel[1:] - rel[:-1], axis=2).mean(1) * 100
        print(f"{Path(v).name}: r(lag 0)={np.corrcoef(env, opening)[0, 1]:+.3f}  bestes r={best[0]:+.3f} bei {best[1]:+d} Bildern"
              f" | Lippenweg je Bild: Median {np.median(step):.2f}  p95 {np.quantile(step, .95):.2f}  max {step.max():.2f}"
              f"  Sprünge>4: {int((step > 4).sum())}/{len(step)}")


if __name__ == "__main__":
    main()
