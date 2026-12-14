"""Vergleicht das Lehrervideo (LatentSync) mit Quelle und eigenem Verflüssigen.

Aufruf (aus dem Testordner): _tools/venv/Scripts/python.exe -I scripts/lehrer_vergleich.py
Liest  lehrer/lehrer-de-{a,b}.mp4, quelle/pexels-8814493.mp4, ergebnis/vergleich/lautprofil-{a,b}.mp4, audio/*.v3.json
Schreibt lehrer/lehrer-messung.json, lehrer/lehrer-kurven-{a,b}.png, lehrer/lehrer-verschiebung.npz

1. Mundmaße je Bild (Öffnung, Breite, Kiefer) für Lehrer, Quelle, eigenes Ergebnis.
2. Mundstellung je Buchstabe an den CTC-Zeitmarken.
3. Kurvenvergleich Lehrer gegen eigenes Ergebnis mit Zeitversatz.
4. Verflüssigungsprobe: Quelle mit den Landmarken-Verschiebungen des Lehrers verziehen und
   pixelweise gegen den Lehrer messen. Das zeigt, wie viel ein reines Verschieben erklären kann.
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy.interpolate import RBFInterpolator

sys.path.insert(0, str(Path(__file__).resolve().parent))
from lipsync_test import landmarks, MOUTH_RING, INNER  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "lehrer"
STABLE = [33, 263, 133, 362, 6, 168, 197, 195]
JAW = [172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 58, 288]
CHEEK = [205, 425, 50, 280, 207, 427, 187, 411, 216, 436, 212, 432, 202, 422, 200, 18, 83, 313]
FIX = STABLE + [1, 2, 98, 327, 234, 454, 127, 356, 93, 323, 5, 4]
CONTROL = sorted(set(MOUTH_RING + INNER + JAW + CHEEK + FIX))
GROUPS = {"a": "a", "e": "e", "i": "i", "o": "o", "u": "u", "m b p": "mbp", "f w v": "fwv",
          "s z t d n": "sztdn", "l": "l", "r": "r", "g k h": "gkh", "ch sch": "cj"}


def cached(video, key):
    f = ROOT / "_tools" / f"landmarks-{key}.npz"
    if f.exists():
        return np.load(f)["pts"].astype(float)
    pts, _ = landmarks(str(video), None)
    np.savez_compressed(f, pts=pts)
    return pts.astype(float)


def measures(p):
    eye = np.linalg.norm(p[:, 33] - p[:, 263], axis=1)
    return {"oeffnung": np.linalg.norm(p[:, 13] - p[:, 14], axis=1) / eye * 100,
            "breite": np.linalg.norm(p[:, 61] - p[:, 291], axis=1) / eye * 100,
            "kiefer": np.linalg.norm(p[:, 152] - p[:, 2], axis=1) / eye * 100}


def best_lag(a, b, span=6):
    """r und Versatz in Bildern; positiver Versatz: b läuft a hinterher."""
    rows = []
    for lag in range(-span, span + 1):
        x, y = (a[:len(a) - lag], b[lag:]) if lag >= 0 else (a[-lag:], b[:lag])
        rows.append((np.corrcoef(x, y)[0, 1], lag))
    return max(rows)


def similarity(src, dst):
    m, _ = cv2.estimateAffinePartial2D(src.astype(np.float32), dst.astype(np.float32))
    return m


def warp_probe(src_frame, teacher_frame, ps, pt):
    """Quelle so verziehen, dass ihre Landmarken auf denen des Lehrers liegen."""
    box = pt[MOUTH_RING + JAW]
    x0, y0 = np.floor(box.min(0) - 12).astype(int)
    x1, y1 = np.ceil(box.max(0) + 12).astype(int)
    y0 = int(pt[2, 1])  # ab Nasenunterkante
    gx, gy = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
    grid = np.column_stack([gx.ravel(), gy.ravel()]).astype(float)
    back = RBFInterpolator(pt[CONTROL], ps[CONTROL] - pt[CONTROL], kernel="thin_plate_spline", smoothing=1.0)(grid)
    m = (grid + back).astype(np.float32)
    warped = cv2.remap(src_frame, m[:, 0].reshape(gx.shape), m[:, 1].reshape(gx.shape), cv2.INTER_LINEAR)
    teacher = teacher_frame[y0:y1, x0:x1].astype(float)
    plain = src_frame[y0:y1, x0:x1].astype(float)
    inner = np.zeros(gx.shape, np.uint8)
    cv2.fillPoly(inner, [np.round(pt[INNER] - [x0, y0]).astype(np.int32)], 1)
    inner = cv2.dilate(inner, np.ones((3, 3), np.uint8)).astype(bool)
    err_w, err_p = np.abs(warped - teacher).mean(2), np.abs(plain - teacher).mean(2)
    return err_p, err_w, inner, (warped, teacher_frame[y0:y1, x0:x1], src_frame[y0:y1, x0:x1])


def read_all(video, n):
    cap = cv2.VideoCapture(str(video))
    frames = [cap.read()[1] for _ in range(n)]
    cap.release()
    return frames


def plot(name, curves, marks, fps):
    w, h, pad = 1900, 520, 30
    img = np.full((h, w, 3), 255, np.uint8)
    n = len(curves[0][1]["oeffnung"])
    colors = [(40, 40, 220), (200, 120, 0), (150, 150, 150)]
    for row, key in enumerate(("oeffnung", "breite")):
        top = pad + row * (h // 2)
        vals = np.concatenate([c[1][key] for c in curves])
        lo, hi = vals.min(), vals.max()
        for (label, data), color in zip(curves, colors):
            y = top + (h // 2 - 2 * pad) * (1 - (data[key] - lo) / (hi - lo))
            pts = np.column_stack([np.arange(n) * w / n, y]).astype(np.int32)
            cv2.polylines(img, [pts], False, color, 2, cv2.LINE_AA)
        cv2.putText(img, key, (8, top + 4), cv2.FONT_HERSHEY_SIMPLEX, .55, (0, 0, 0), 1, cv2.LINE_AA)
    for t, c in marks:
        if c != "|":
            cv2.putText(img, c, (int(t * fps * w / n), h - 8), cv2.FONT_HERSHEY_SIMPLEX, .45, (0, 0, 0), 1, cv2.LINE_AA)
    for i, ((label, _), color) in enumerate(zip(curves, colors)):
        cv2.putText(img, label, (120 + i * 220, 18), cv2.FONT_HERSHEY_SIMPLEX, .55, color, 2, cv2.LINE_AA)
    cv2.imwrite(str(OUT / f"lehrer-kurven-{name}.png"), img)


def main():
    src_pts = cached(ROOT / "quelle/pexels-8814493.mp4", "8814493")
    report, deltas = {}, {}
    for s in "ab":
        name = f"qwen-de-{s}"
        teacher_video = OUT / f"lehrer-de-{s}.mp4"
        tp = cached(teacher_video, f"lehrer-de-{s}")
        op = cached(ROOT / f"ergebnis/vergleich/lautprofil-{s}.mp4", f"ergebnis/vergleich/lautprofil-{s}")
        n = min(len(tp), len(op))
        tp, op, sp = tp[:n], op[:n], src_pts[:n]
        fps = 25.0
        marks = json.loads((ROOT / f"audio/{name}.v3.json").read_text("utf8"))["metadata"]["ctc"]
        mt, mo, ms = measures(tp), measures(op), measures(sp)

        # Lehrer-Landmarken in den Pixelraum der Quelle legen (gleiches Bild, fast Identität)
        aligned = np.empty_like(tp)
        for i in range(n):
            m = similarity(tp[i, STABLE], sp[i, STABLE])
            aligned[i] = tp[i] @ m[:, :2].T + m[:, 2]
        eye = np.linalg.norm(sp[:, 33] - sp[:, 263], axis=1)[:, None, None]
        delta = (aligned - sp) / eye * 100
        deltas[s] = delta[:, CONTROL]
        head = float(np.linalg.norm(delta[:, STABLE], axis=2).mean())
        lips = float(np.linalg.norm(delta[:, MOUTH_RING + INNER], axis=2).mean())
        jaw = float(np.linalg.norm(delta[:, JAW], axis=2).mean())

        letters = {}
        for label, chars in GROUPS.items():
            idx = [min(n - 1, int(round(t * fps))) for t, c in marks if c in chars]
            if idx:
                letters[label] = {"n": len(idx),
                                  **{f"{k}_{who}": round(float(v[k][idx].mean()), 1)
                                     for who, v in (("lehrer", mt), ("eigen", mo)) for k in ("oeffnung", "breite")}}
        curve = {k: {"r": round(float(best_lag(mt[k], mo[k])[0]), 2), "versatz_bilder": int(best_lag(mt[k], mo[k])[1]),
                     "r_ohne_versatz": round(float(np.corrcoef(mt[k], mo[k])[0, 1]), 2),
                     "hub_lehrer": round(float(np.quantile(mt[k], .95) - np.quantile(mt[k], .05)), 1),
                     "hub_eigen": round(float(np.quantile(mo[k], .95) - np.quantile(mo[k], .05)), 1),
                     "hub_quelle": round(float(np.quantile(ms[k], .95) - np.quantile(ms[k], .05)), 1)}
                 for k in ("oeffnung", "breite", "kiefer")}

        # Verflüssigungsprobe auf jedem 4. Bild
        src_frames, teacher_frames = read_all(ROOT / "quelle/pexels-8814493.mp4", n), read_all(teacher_video, n)
        acc = {k: [] for k in ("haut_ohne", "haut_warp", "innen_ohne", "innen_warp", "boden", "innen_anteil")}
        strip = []
        for i in range(0, n, 4):
            err_p, err_w, inner, views = warp_probe(src_frames[i], teacher_frames[i], sp[i], tp[i])
            acc["haut_ohne"].append(err_p[~inner].mean()); acc["haut_warp"].append(err_w[~inner].mean())
            if inner.sum() > 30:
                acc["innen_ohne"].append(err_p[inner].mean()); acc["innen_warp"].append(err_w[inner].mean())
            acc["innen_anteil"].append(inner.mean())
            x, y = sp[i, 168].astype(int)  # Nasenwurzel: vom Lehrer neu kodiert, aber inhaltlich unverändert
            a, b = src_frames[i][y - 30:y + 30, x - 60:x + 60].astype(float), teacher_frames[i][y - 30:y + 30, x - 60:x + 60].astype(float)
            acc["boden"].append(np.abs(a - b).mean())
            if i % 28 == 0 and len(strip) < 7:
                strip.append(np.vstack([cv2.resize(v, (200, 180)) for v in (views[2], views[0], views[1])]))
        cv2.imwrite(str(OUT / f"lehrer-verfluessigungsprobe-{s}.png"), np.hstack(strip))
        report[name] = {"bilder": n, "kurven": curve, "buchstaben": letters,
                        "verschiebung_pct_augenabstand": {"kopf_anker": round(head, 2), "lippen": round(lips, 2), "kiefer": round(jaw, 2)},
                        "verfluessigungsprobe_mae": {k: round(float(np.mean(v)), 2) for k, v in acc.items()}}
        plot(s, [("Lehrer", mt), ("eigen", mo), ("Quelle", ms)], marks, fps)

    # Wie viele Freiheitsgrade hat die Lehrerbewegung? PCA über beide Sätze
    x = np.concatenate([deltas[s].reshape(len(deltas[s]), -1) for s in "ab"])
    var = np.linalg.svd(x - x.mean(0), compute_uv=False) ** 2
    report["pca_varianzanteil_kumuliert"] = [round(float(v), 3) for v in np.cumsum(var / var.sum())[:10]]
    np.savez_compressed(OUT / "lehrer-verschiebung.npz", control=np.array(CONTROL), a=deltas["a"], b=deltas["b"])
    (OUT / "lehrer-messung.json").write_text(json.dumps(report, indent=1, ensure_ascii=False), "utf8")
    print(json.dumps(report, indent=1, ensure_ascii=False))


if __name__ == "__main__":
    main()
