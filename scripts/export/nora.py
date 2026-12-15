"""Einmalige Kalibrierung eines frontalen 512px-Porträts aus einem 25-Hz-Take."""
import argparse
import base64
import json
from pathlib import Path
import sys
import cv2 as cv
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from lipsync_test import landmarks

codes = "ABCDEFGHX"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--take", default="morgen-nora-kontakt", help="Filmname ohne Endung, erstes Bild mit geschlossenen Lippen")
parser.add_argument("--marks", default="audio/qwen-de-a.v3.json")
parser.add_argument("--split", type=int, default=155)
parser.add_argument("--lag", type=int, default=2, help="Bildverzug gegenüber den Lautmarken")
parser.add_argument("--output", type=Path, default=Path("daten/nora.js"))
args = parser.parse_args()
take, split = args.take, args.split
video = f"ergebnis/{take}.mp4"
p, _ = landmarks(video, None)
cap = cv.VideoCapture(video)
assert cap.get(cv.CAP_PROP_FPS) == 25 and cap.get(cv.CAP_PROP_FRAME_WIDTH) == cap.get(cv.CAP_PROP_FRAME_HEIGHT) == 512
anchors = [33, 263, 133, 362, 168, 6]
transforms = []
for face in p:
    z = face[anchors] @ [1, 1j]
    target = p[0, anchors] @ [1, 1j]
    a, b = np.linalg.lstsq(np.c_[z, np.ones_like(z)], target, rcond=None)[0]
    transforms.append(np.array([[a.real,-a.imag,b.real],[a.imag,a.real,b.imag]]))
    face[:] = face @ transforms[-1][:,:2].T + transforms[-1][:,2]

def cues(letter):
    data = json.loads(Path(f"audio/qwen-de-{letter}.v3.json").read_text("utf8"))
    return [[c["start"], c["value"]] for c in data["mouthCues"]]

# Ditto reagiert zwei Bilder nach dem Ton. Kurze Kontexte vor und nach dem Laut.
marks = [[c["start"], c["value"]] for c in json.loads(Path(args.marks).read_text("utf8"))["mouthCues"]]
assert 1 < split < len(p)
def weights(t):
    row = np.zeros(len(codes))
    for offset, weight in zip(range(-2,3), [1,4,6,4,1]):
        code = next((v for s,v in reversed(marks) if s <= t+offset*.04+1e-6), "X")
        row[codes.index(code)] += weight/16
    return row

x = np.array([weights((i-args.lag)/25) for i in range(len(p))])
base = p[0]
d = (p-base).reshape(len(p),-1)
train = x[:split]
fit = np.linalg.solve(train.T@train+.35*np.eye(len(codes)),train.T@d[:split]).reshape(len(codes),-1,2)
fit[6] = .25*fit[1]
fit[7] = .65*fit[2]
fit[0] = fit[-1] = 0
# Augenblinzeln und Stirnbewegung aus einem Satz nicht als Sprachsignal lernen.
fit *= np.clip((base[:,1]-base[168,1]+15)/85,0,1)[None,:,None]
prediction = (x@fit.reshape(len(codes),-1)).reshape(p.shape)
for name,ids in dict(lips=[13,14,61,291,0,17],cheek=[50,280,187,411],chin=[152,175,149,378]).items():
    for model in [0,prediction]:
        error = np.linalg.norm((p-base-model)[split:,ids],axis=2)
        print(name, 'mean / p90', np.round([error.mean(),np.percentile(error,90)],2))

# Radiale Basisfunktionen auf einem 8-px-Raster. Rand bleibt ortsfest.
grid = np.mgrid[0:513:8,0:513:8][::-1].reshape(2,-1).T
def kernel(u,v):
    r2 = ((u[:,None]-v)**2).sum(2)
    return np.exp(-r2/1800)+.16*np.exp(-r2/145)

edge = np.clip(np.minimum(grid,512-grid).min(1)/65,0,1)
rest = p[np.argmin(abs((p[:split,14,1]-p[:split,13,1])-14))]
projection = edge[:,None]*kernel(grid,rest)@np.linalg.inv(kernel(rest,rest)+.025*np.eye(len(rest)))

def field(face):
    offset = projection@(face-rest)
    # Positiv definiten symmetrischen Anteil der Jacobi-Matrix sichern.
    # Das gilt dann auch für jede konvexe Mischung der Lautprofile.
    mesh = offset.reshape(65,65,2)
    u,v = np.diff(mesh,axis=1),np.diff(mesh,axis=0)
    minimum = 0
    for dx,dy in [(u[:-1],v[:,:-1]),(u[1:],v[:,1:])]:
        j = np.stack([dx,dy],axis=2)
        minimum = min(minimum, np.linalg.eigvalsh((j+j.swapaxes(2,3))/2).min())
    return offset*min(1,7.6/max(1,-minimum))

def pack(v):
    assert np.abs(v).max()<32
    return base64.b64encode(np.rint(v*1024).astype("<i2").tobytes()).decode()

def photo(image):
    return "data:image/webp;base64,"+base64.b64encode(cv.imencode(".webp",image,[cv.IMWRITE_WEBP_QUALITY,96])[1]).decode()

# Fotografische Öffnungen nach Spalt und Breite auswählen. Keine Doppelkonturen.
gap = p[:,14,1]-p[:,13,1]
width = p[:,291,0]-p[:,61,0]
cx,cy = np.rint(base[[13,14]].mean(0)).astype(int)
samples = []
for i in range(split):
    ok,frame = cap.read()
    assert ok
    if i == 0:
        portrait = photo(frame)
    if i and any(abs(gap[i]-s[0])<2.8 and abs(width[i]-s[1])<7 for s in samples):
        continue
    aligned = cv.warpAffine(frame,transforms[i],(512,512))
    samples.append([float(gap[i]),float(width[i]),photo(aligned[cy-64:cy+64,cx-80:cx+80]),pack(field(p[i]))])
cap.release()
profiles = []
for delta in fit:
    face = base+delta
    profiles.append([float(face[14,1]-face[13,1]),float(face[291,0]-face[61,0]),pack(field(face))])
data = dict(reference=dict(lag=args.lag, matrices=[m.T.round(6).flatten().tolist() for m in transforms]),
            codes=codes,profiles=profiles,portrait=portrait,samples=samples,center=[int(cx),int(cy)],
            tracks=[dict(cues=cues(l),text=Path(f"audio/qwen-de-{l}.txt").read_text("utf8").strip()) for l in "ab"])
print(len(samples), [(c,round(g,1),round(w,1)) for c,(g,w,_) in zip(codes,profiles)])
args.output.write_text("const noraProfile="+json.dumps(data,separators=(",",":"))+"\n","utf8")
