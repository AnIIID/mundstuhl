"""Einmaliger Export für die Sprecherin aus Pexels 8814493."""
import json
from pathlib import Path
import cv2
import numpy as np

root = Path(__file__).resolve().parents[2]
p = np.load(root / '_tools/landmarks-8814493.npz')['pts']
video = cv2.VideoCapture(str(root / 'quelle/pexels-8814493.mp4'))
atlas = np.zeros((((len(p)+15)//16)*112,16*176,3),np.uint8)
rows = []
for i, pts in enumerate(p):
    ok, frame = video.read()
    assert ok and frame.shape[:2] == (960,540)
    eye = pts[263]-pts[33]
    scale = np.linalg.norm(eye)/140
    angle = np.arctan2(eye[1],eye[0])
    # Die Nasenbasis stabilisiert den Sitz auch bei wechselnder Öffnung.
    nose = pts[2]
    mat = cv2.getRotationMatrix2D(tuple(nose),np.degrees(angle),1/scale)
    mat[:,2] += [88,24]-nose
    x,y = i%16*176,i//16*112
    atlas[y:y+112,x:x+176] = cv2.warpAffine(frame,mat,(176,112),flags=cv2.INTER_CUBIC)
    q = pts @ mat[:,:2].T + mat[:,2]
    gap = np.linalg.norm(q[13]-q[14])
    width = np.linalg.norm(q[61]-q[291])
    yaw = 88-q[[33,263],0].mean()
    rows.append([nose[0],nose[1]-60,angle,scale,gap,width,yaw,*q[[61,291,13,14]].flatten()])
video.release()
assert cv2.imwrite(str(root/'daten/sprecherin.webp'),atlas,[cv2.IMWRITE_WEBP_QUALITY,96])
(root/'daten/mundbilder.js').write_text('const mouthFrames='+json.dumps(np.round(rows,4).tolist(),separators=(',',':'))+'\n')
print(np.percentile(np.array(rows)[:,4:7],[0,10,50,90,100],axis=0))
