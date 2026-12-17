"""Frontvergleich in derselben Kamera. Nur Messungen, keine Bildkorrekturen."""
from pathlib import Path
import sys
import cv2
import numpy as np

folder = Path("ergebnis/vergleich")
areas = {
    "Stirn": (490, 237, 686, 352),
    "Augen": (421, 354, 704, 447),
    "Nase": (523, 444, 605, 530),
    "Mund": (480, 552, 645, 601),
    "Leder": (172, 939, 941, 1196),
}

def read(path):
    img = cv2.imread(str(path), cv2.IMREAD_GRAYSCALE)
    assert img is not None and img.shape == (1402, 1122), path
    return img.astype(np.float32)

def scores(a, b):
    # SSIM mit 11 x 11 Gauß-Fenster, Wertebereich 0 bis 255.
    def mean(x):
        return cv2.GaussianBlur(x, (11, 11), 1.5)
    x, y = mean(a), mean(b)
    vx, vy = mean(a*a)-x*x, mean(b*b)-y*y
    cov = mean(a*b)-x*y
    lum = (2*x*y+6.5025)/(x*x+y*y+6.5025)
    structure = (2*cov+58.5225)/(vx+vy+58.5225)
    return np.abs(a-b).mean(), (lum*structure).mean()

ref = read("quelle/ghoul-lederjacke.png")
before = read(folder/"ghoul-humanoit-vorher.png")
after = read(Path("_tools")/(sys.argv[1]+"-front.png") if len(sys.argv)>1
             else folder/"ghoul-humanoit-front.png")
# Dieselbe Verschiebung für die ganze Vorversion, ermittelt an den Pupillen.
# Keine Skalierung der Ausschnitte oder individuelle Anpassung der Regionen.
print("Bereich     Helligkeitsfehler  SSIM     (vorher -> aktuell)")
for name, (x, y, X, Y) in areas.items():
    orig = ref[y:Y,x:X]
    old = scores(orig, before[y+16:Y+16,x:X])
    new = scores(orig, after[y:Y,x:X])
    print(f"{name:10}  {old[0]:4.1f} -> {new[0]:4.1f}       {old[1]:.3f} -> {new[1]:.3f}")
