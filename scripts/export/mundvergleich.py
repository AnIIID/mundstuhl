"""Rekonstruktion auf drei getrennten Testabschnitten. Aus dem Projektordner mit venv -I starten."""
import sys
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
from lipsync_test import landmarks, INNER, MOUTH_RING

video = ROOT / "quelle/pexels-8814493.mp4"
points, _ = landmarks(video, ROOT / "_tools/landmarks-8814493.npz")
cap = cv2.VideoCapture(str(video))
patches, shapes = [], []
for p in points:
    ok, frame = cap.read()
    assert ok
    center = np.rint(p[[61, 291]].mean(axis=0)).astype(int)
    x, y = center
    patches.append(frame[y-32:y+32, x-64:x+64])
    shapes.append((p[INNER + MOUTH_RING] - center).flatten())
cap.release()
images = np.stack(patches)
features = np.stack(shapes).astype(float)
ids = np.arange(len(images))
distance = np.abs(ids[:, None] - [54, 154, 254]).min(axis=1)
train, test = ids[distance > 21], ids[distance <= 12]
print(len(train), len(test))
data = images[train].reshape(len(train), -1).astype(float)
mean = data.mean(axis=0)
data -= mean
truth = images[test].astype(float)
target = truth.reshape(len(test), -1) - mean
# Hauptkomponenten aus der kleinen Gram-Matrix
e, vec = np.linalg.eigh(data @ data.T)
basis = (vec[:, -64:].T @ data) / np.sqrt(e[-64:, None])
d2 = ((features[:, None] - features[train])**2).mean(axis=2)
kernel = np.exp(-d2 / 8)
weights = kernel[test] @ np.linalg.inv(kernel[train] + .025*np.eye(len(train)))
results = {"Foto": images[train[d2[test].argmin(axis=1)]]}
for k in (16, 64):
    b = basis[-k:].astype(np.float32)
    print(k, "Decoder KiB", (mean.size*4+b.nbytes)/1024)
    for name, inp in [("Form", weights @ data), ("Pixel", target)]:
        pred = mean + (inp @ b.T) @ b
        results[name+str(k)] = np.clip(np.rint(pred),0,255).astype(np.uint8).reshape(truth.shape)

def crop(a):
    return a[:, 10:54, 16:112]

for name, pred in results.items():
    diff = crop(pred.astype(float) - truth)
    mae = np.abs(diff).mean(axis=(1,2,3))
    # Nur zeitlich benachbarte Bilder innerhalb desselben Abschnitts.
    temporal = np.abs(np.diff(diff, axis=0)[np.diff(test)==1]).mean()
    print(name, "MAE, p90, zeitlicher Fehler, exakt RGB %:",
          np.round([mae.mean(), np.percentile(mae,90), temporal,
                    100*(diff==0).all(axis=3).mean()],3))
    if name == "Form64":
        worst = mae.argmax()

rows = []
for i in [0, 12, 25, 37, 50, 62, worst]:
    form = results["Form64"][i]
    delta = np.minimum(255, np.abs(form-truth[i])*4).astype(np.uint8)
    strip = np.hstack([images[test[i]], results["Foto"][i], form, results["Pixel64"][i], delta])
    row = cv2.resize(strip, None, fx=1.5, fy=1.5)
    cv2.putText(row, str(test[i]), (3,17), 0,.5,(255,255,255))
    rows.append(row)
head = np.zeros((32,960,3), np.uint8)
for i, title in enumerate(["Original", "Naechstes Foto", "Form 64", "Pixel 64", "Fehler Form x4"]):
    cv2.putText(head,title,(192*i+4,22),0,.55,(255,255,255))
assert cv2.imwrite(str(ROOT / "ergebnis/vergleich/mundvergleich.png"), np.vstack([head,*rows]))

# Verlustlose Gegenprobe mit identischem PNG-Codec und Kanalformat.
def png_bytes(array):
    return sum(len(cv2.imencode(".png", frame, [cv2.IMWRITE_PNG_COMPRESSION, 6])[1])
               for frame in array)

original = crop(images[test])
print("Original PNG Bytes/Bild", png_bytes(original)/len(test))
for name in ("Form16", "Pixel64"):
    approx = crop(results[name])
    residual = original - approx  # uint8 modulo 256
    assert np.array_equal(approx + residual, original)
    print(name, "Rest PNG Bytes/Bild", png_bytes(residual)/len(test))
