"""Offline-Export für die Lautdiagnose. Aus dem Studioordner mit _tools/venv/Scripts/python -I scripts/export/lautabgleich.py starten."""
from pathlib import Path
import json
import numpy as np
from urllib.request import urlopen

root = Path(__file__).resolve().parents[2]
base = "https://www.bas.uni-muenchen.de/forschung/Bas/BasPHONSTAT/TOTAL."


def rows(name):
    with urlopen(base + name, timeout=30) as response:
        return [line.split() for line in response.read().decode("latin1").splitlines() if line.strip()]


def frequencies():
    # Die Textmatrix hat Wiederholungen in der Form Wert*Anzahl.
    counts = {p: int(n) for p, n, *_ in rows("monogram")[4:]}
    matrix = rows("bigram")[3:]
    pairs = {}
    for p, *cells in matrix:
        if p not in counts:
            continue
        values = []
        for cell in cells:
            value, _, repeat = cell.partition("*")
            values.extend([float(value)] * int(repeat or 1))
        assert len(values) == len(matrix)
        for (q, *_), probability in zip(matrix, values):
            n = round(counts[p] * probability)
            if q in counts and n:
                pairs[p + " " + q] = n
    assert pairs["t p"] == 590 and pairs["p a"] == 2122
    return pairs


def match(key, atlas):
    pts = np.load(root / f"_tools/landmarks-lehrer-de-{key}.npz")["pts"]
    def distance(i, j):
        return np.linalg.norm(pts[:, i] - pts[:, j], axis=1)
    target = np.stack([distance(13, 14), distance(61, 291)], axis=1)
    target *= 140 / distance(33, 263)[:, None]
    # Pro Zeitfenster die beste zusammenhängende Atlasfolge suchen.
    result = []
    for i, (gap, width) in enumerate(target):
        start = max(0, i - 2)
        window = target[start:i+3]
        sequences = np.lib.stride_tricks.sliding_window_view(atlas, len(window), axis=0)
        error = np.sqrt(np.mean((sequences - window.T)**2, axis=(1, 2)))
        best = int(error.argmin())
        result.append([round(float(gap), 2), round(float(width), 2),
                       best + i - start, round(float(error[best]), 2)])
    return result


atlas = np.array(json.loads((root / "daten/mundbilder.js").read_text().split("=", 1)[1]))[:, 4:6]
data = dict(pairs=frequencies(), tracks=[match(k, atlas) for k in "ab"])
print(sum(data["pairs"].values()), len(atlas), [len(t) for t in data["tracks"]])
print(np.percentile(np.array(sum(data["tracks"], []))[:, 3], [50, 75, 90, 100]))
output = root / "daten/lautabgleich.js"
extra = output.read_text("utf8").partition("\n")[2] if output.exists() else ""
output.write_text("const lautVergleich=" + json.dumps(data, separators=(",", ":")) + "\n" + extra, "utf8")
