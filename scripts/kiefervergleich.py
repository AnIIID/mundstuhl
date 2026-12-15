"""Vergleiche gleich getaktete Kiefer-Screenshots mit V8 in Bildpixeln."""
import sys
import tempfile
from pathlib import Path
import cv2 as cv
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from lipsync_test import landmarks, INNER, MOUTH_RING


def measure(video, offset):
    pts, _ = landmarks(video, None)
    pts[:, :, 1] -= offset
    cap = cv.VideoCapture(video)
    values = []
    for p in pts:
        frame = cap.read()[1][offset:offset+600]
        mask = np.zeros(frame.shape[:2], np.uint8)
        cv.fillPoly(mask, [p[INNER].astype(np.int32)], 1)
        light = cv.cvtColor(frame, cv.COLOR_BGR2GRAY)
        values.append([p[14,1]-p[13,1], p[291,0]-p[61,0],
                       p[152,1]-p[4,1], np.sum((light < 40) & (mask > 0))])
    cap.release()
    return np.array(values), pts[:, INNER + MOUTH_RING]


def frames(folder):
    for i in range(206):
        yield cv.imread(str(folder / f'{i}.png'))


if not sys.argv[1:]:
    raise SystemExit("Screenshot-Ordner angeben, z.B. _tools/morgen-kalibriert")
ref, contour = measure('ergebnis/morgen-v8.mp4', 60)
for name in sys.argv[1:]:
    folder = Path(name)
    with tempfile.TemporaryDirectory() as temp:
        video = str(Path(temp) / 'messung.avi')
        writer = cv.VideoWriter(video, cv.VideoWriter_fourcc(*'FFV1'), 25, (540,600))
        for frame in frames(folder):
            assert frame.shape == (600,540,3)
            writer.write(frame)
        writer.release()
        x, pts = measure(video, 0)
    print(name, 'Spalt, Breite, Kinn-Nase, dunkle Pixel, Kontur')
    for s in [slice(0,90), slice(90,206)]:
        print(np.abs(x[s]-ref[s]).mean(0).round(2),
              np.linalg.norm(pts[s]-contour[s],axis=2).mean().round(2))
    print(np.round(np.c_[ref,x][[10,34,42,49,65,78,101,124,147,195]],1))
