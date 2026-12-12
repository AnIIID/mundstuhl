"""Prüft die beiden Testpaare gegen identische CTC-Zeitmarken."""
import json
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from sync_check import landmarks, LIPS, rms_per_frame

for name in ("qwen-de-a", "qwen-de-b"):
    marks = json.loads(Path(f"audio/{name}.v3.json").read_text("utf8"))["metadata"]["ctc"]
    rows = []
    for version in (sys.argv[1:] or ("lipsync", "v3")):
        video = f"ergebnis/{name}-{version}.mp4"
        cap = cv2.VideoCapture(video)
        fps = cap.get(cv2.CAP_PROP_FPS)
        pts, _ = landmarks(video, None)
        eye = np.linalg.norm(pts[:, 33] - pts[:, 263], axis=1)
        opening = np.linalg.norm(pts[:, 13] - pts[:, 14], axis=1) / eye
        env = rms_per_frame(video, fps, len(pts))
        rel = (pts[:, LIPS] - pts[:, [33, 263, 4]].mean(1, keepdims=True)) / eye[:, None, None]
        step = np.linalg.norm(np.diff(rel, axis=0), axis=2).mean(1) * 100
        frames = [int((t - (.025 if c == "m" else .055))*fps) for t,c in marks if c in "mbp"]
        print(name, version, "r %.2f p95 %.2f jumps %d closed %d/%d" %
              (np.corrcoef(env, opening)[0,1], np.quantile(step,.95), sum(step>4),
               sum(opening[frames]<.02), len(frames)), np.round(opening[frames]*100,1))
        crops = []
        for i in frames:
            cap.set(cv2.CAP_PROP_POS_FRAMES, i)
            frame = cap.read()[1]
            x,y = pts[i,LIPS].mean(0).astype(int)
            crops.append(frame[y-32:y+32,x-60:x+60])
        peak = int(step.argmax())+1
        print("peak",peak/fps,"opening p90",round(np.quantile(opening,.9)*100,2))
        seq = []
        for i in np.clip(np.arange(peak-3,peak+4),0,len(pts)-1):
            cap.set(cv2.CAP_PROP_POS_FRAMES, int(i))
            x,y = pts[i,LIPS].mean(0).astype(int)
            seq.append(cap.read()[1][y-50:y+90,x-80:x+80])
        cv2.imwrite(f"_tools/{name}-{version}-peak.png", np.hstack(seq))
        cap.release()
        rows.append(np.hstack(crops))
    cv2.imwrite(f"_tools/{name}.jpg", np.vstack(rows))
