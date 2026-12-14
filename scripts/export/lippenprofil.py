"""Pro Bild nur Koordinaten der inneren Lippenkanten im Kopfbezug exportieren."""
from pathlib import Path
import cv2 as cv
import numpy as np
import json

root = Path(__file__).resolve().parents[2]
upper = [78,191,80,81,82,13,312,311,310,415,308]
lower = [78,95,88,178,87,14,317,402,318,324,308]
xs = np.linspace(-1, 1, 41)


def profile(frame, p):
    a, b = (p[263] - p[33]) / 140
    rotation = np.array([[a, -b], [b, a]])
    q = (p - p[2]) @ rotation / (a*a+b*b)
    mid = (q[78, 0]+q[308, 0])/2
    radius = (q[308, 0]-q[78, 0])/2
    x = mid+radius*xs
    y = np.arange(6, 70, .5)[:, None]
    rgb = cv.remap(frame, (p[2,0]+a*x-b*y).astype('f'), (p[2,1]+b*x+a*y).astype('f'), cv.INTER_LINEAR)
    blue, green, red = cv.split(rgb.astype(float))
    # Die Landmarken unterschätzen teils sichtbare Schneidezähne. Suche längs
    # der Mundöffnung nach dem Wechsel von Lippenrot zu Zahn oder Schatten.
    evidence = np.maximum((62-(red-green))/15, (42-green)/15)
    score = np.cumsum(np.clip(evidence, -1, 1), axis=0)*.5
    def edge(ids, sign):
        hint = np.interp(x, q[ids,0], q[ids,1])
        energy = sign*score + .09*(y-hint)**2
        best = y[energy.argmin(0),0]+.25
        return cv.GaussianBlur((.2*hint+.8*best)[None],(7,1),1.25)[0]
    top, bottom = edge(upper,1), edge(lower,-1)
    center = (top+bottom)/2
    gap = np.maximum(0,bottom-top)*np.clip((1-np.abs(xs))*8,0,1)
    return np.r_[mid,radius,np.column_stack([center,gap]).ravel()]


if __name__ == '__main__':
    points = np.load(root/'_tools/landmarks-8814493.npz')['pts'].astype(float)
    cap = cv.VideoCapture(str(root/'quelle/pexels-8814493.mp4'))
    rows = []
    for p in points:
        ok, image = cap.read()
        assert ok
        rows.append(profile(image,p))
    assert not cap.read()[0] and np.isfinite(rows).all()
    cap.release()
    payload = json.dumps(np.round(rows,2).tolist(),separators=(',',':'))
    (root/'daten/lippenprofil.js').write_text('const lipProfile='+payload+'\n',encoding='utf8')
