"""Generiert den lokalen Videopuffer und den Texturatlas aus dem unveränderten Quellclip."""
import base64
import json
from pathlib import Path

import cv2
import numpy as np

root = Path(__file__).resolve().parents[2]
video = root / 'quelle/pexels-8814493.mp4'
p = np.load(root / '_tools/landmarks-8814493.npz')['pts']
axis = (p[:, 263] - p[:, 33]) / 140
center = p[:, 2] - [0, 60]
chin = p[:, 152] - p[:, 2]
depth = (chin[:, 1]*axis[:, 0]-chin[:, 0]*axis[:, 1]) / (axis**2).sum(1)
anchors = np.column_stack((center, axis, depth))
# Ganze Gesichter, auf den Nasenansatz und die Augenachse bezogen.
ids = [147, 195, 190, 96, 304, 214, 169, 179, 254]
cap = cv2.VideoCapture(str(video))
frames = {}
for i in range(len(p)):
    ok, frame = cap.read()
    assert ok
    if i in ids:
        a, b = axis[i]
        x, y = p[i, 2]
        mat = np.float32([[a, -b, x-160*a+200*b], [b, a, y-160*b-200*a]])
        frames[i] = cv2.warpAffine(frame, mat, (320, 352), flags=cv2.WARP_INVERSE_MAP | cv2.INTER_CUBIC)
cap.release()
atlas = np.vstack([np.hstack([frames[i] for i in ids[j:j+3]]) for j in range(0, len(ids), 3)])
def b64(data):
    return base64.b64encode(data).decode('ascii')

# file://-Video lässt Chrome nicht als Textur zu. Eingebettete Bytes haben denselben Ursprung.
(root/'daten/gesichtsdaten.js').write_text(
    'const skullTrack='+json.dumps(anchors.round(5).tolist())+
    '\nconst faceAtlas="data:image/png;base64,'+b64(cv2.imencode('.png', atlas)[1])+
    '"\nconst localFilm="data:video/mp4;base64,'+b64(video.read_bytes())+'"\n', encoding='utf8')
