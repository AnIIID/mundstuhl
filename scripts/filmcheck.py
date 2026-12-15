"""Messe fertigen Film gegen CTC und exportiere eine weiße Mundmaske für Video-Inpainting."""
import json
import subprocess
import sys
from pathlib import Path

import cv2 as cv
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from lipsync_test import landmarks, MOUTH_RING

video, timing, mask = sys.argv[1:]
cap = cv.VideoCapture(video)
fps = cap.get(cv.CAP_PROP_FPS)
size = tuple(int(cap.get(k)) for k in (cv.CAP_PROP_FRAME_WIDTH, cv.CAP_PROP_FRAME_HEIGHT))
cap.release()
points, _ = landmarks(video, None)
marks = json.loads(Path(timing).read_text("utf8"))["metadata"]["ctc"]
eye = np.linalg.norm(points[:,33]-points[:,263], axis=1)
gap = np.linalg.norm(points[:,13]-points[:,14], axis=1)/eye
indices = [max(0,int((t-(.025 if c=="m" else .055))*fps)) for t,c in marks if c in "mbp"]
print("M/B/P unter 2 % Augenabstand:", sum(gap[indices]<.02), "/", len(indices),
      "Einzelwerte in Prozent:", np.round(gap[indices]*100,1), flush=True)
with subprocess.Popen(["ffmpeg","-v","error","-n","-f","rawvideo","-pix_fmt","gray",
                       "-s",f"{size[0]}x{size[1]}","-r",str(fps),"-i","-","-c:v","libx264",
                       "-crf","0","-pix_fmt","yuv420p",mask], stdin=subprocess.PIPE) as encoder:
    for pts, scale in zip(points, eye):
        image = np.zeros(size[::-1], np.uint8)
        lips = pts[MOUTH_RING]
        center = lips.mean(0)
        contour = (center+(lips-center)*1.25).astype(np.int32)
        cv.fillConvexPoly(image, cv.convexHull(contour), 255)
        radius = max(1, round(.08*scale))
        kernel = cv.getStructuringElement(cv.MORPH_ELLIPSE, (2*radius+1,)*2)
        encoder.stdin.write(cv.dilate(image,kernel).tobytes())
if encoder.returncode:
    raise RuntimeError("Maskenexport fehlgeschlagen")
