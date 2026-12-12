"""Lip-Sync-Test v3: Mundbilder aus dem ganzen Clip, als zusammenhängende Folge gewählt.

Aufruf (venv aus _tools):
  python -I lipsync_test.py <quelle.mp4> <visem.json> <ton.wav> <ausgabe.mp4> [--landmarks cache.npz] [--strip folge.png]

Ablauf:
  1. Landmarken aller Quellbilder (MediaPipe), zeitlich geglättet; jedes Bild bekommt Merkmale
     (Mundöffnung, Mundbreite, Kopfneigung) in einer Normlage.
  2. Aus Rhubarb-Formen und Tonlautstärke entsteht je Ausgabebild ein Ziel (Öffnung, Breite), zeitlich geglättet.
  3. Viterbi wählt je Ausgabebild ein Quellbild: nah am Ziel, ähnliche Kopfneigung wie das Basisbild und
     möglichst als natürlicher Nachfolger des vorigen (so laufen echte Bewegungsstücke durch).
  4. Das gewählte Bild wird in einem Schritt in die Lage des Basisbilds verzerrt, an der Nase per
     Phasenkorrelation nachgerichtet und mit fester Maske per Poisson-Blending eingesetzt.

v1 (9 Einzelbilder, harte Wechsel) steht in der Git-Historie; sie sprang sichtbar.
"""
import argparse
import json
import subprocess
import sys
import time
from pathlib import Path

import cv2
import numpy as np

TOOLS = Path(__file__).resolve().parent.parent / "_tools"
RIGID = [33, 133, 362, 263, 168, 6, 197, 195, 5, 4]  # Augenwinkel + Nasenrücken
MOUTH_RING = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146]
INNER = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95]
CHIN = [152, 148, 377, 176, 400]
# Rhubarb-Form -> (Öffnung-Quantil, Breite-Quantil, Gewicht der Breite)
TARGET = {"X": (0.03, 0.5, 0.3), "A": (0.02, 0.5, 0.3), "B": (0.35, 0.65, 0.5), "C": (0.7, 0.55, 0.5),
          "D": (0.97, 0.55, 0.3), "E": (0.6, 0.25, 1.0), "F": (0.3, 0.05, 1.5), "G": (0.1, 0.5, 0.5),
          "H": (0.55, 0.5, 0.5)}


def landmarks(video, cache):
    if cache and Path(cache).exists():
        d = np.load(cache)
        return d["pts"], float(d["ms"])
    import mediapipe as mp
    from mediapipe.tasks.python import vision, BaseOptions
    opts = vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path=str(TOOLS / "face_landmarker.task")),
                                        running_mode=vision.RunningMode.VIDEO, num_faces=1)
    det = vision.FaceLandmarker.create_from_options(opts)
    cap = cv2.VideoCapture(str(video))
    fps = cap.get(cv2.CAP_PROP_FPS)
    pts, t_total, i = [], 0.0, 0
    while True:
        ok, fr = cap.read()
        if not ok:
            break
        h, w = fr.shape[:2]
        t0 = time.perf_counter()
        r = det.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(fr, cv2.COLOR_BGR2RGB)),
                                 int(i * 1000 / fps))
        t_total += time.perf_counter() - t0
        lm = r.face_landmarks[0]
        pts.append(np.array([[p.x * w, p.y * h] for p in lm], np.float32))
        i += 1
    pts = np.stack(pts)
    ms = t_total * 1000 / len(pts)
    if cache:
        np.savez(cache, pts=pts, ms=ms)
    return pts, ms


def read_frames(video):
    cap = cv2.VideoCapture(str(video))
    fps = cap.get(cv2.CAP_PROP_FPS)
    frames = []
    while True:
        ok, fr = cap.read()
        if not ok:
            break
        frames.append(fr)
    return frames, fps


def smooth_time(x, k=(1, 4, 6, 4, 1)):
    """Glättet entlang der Zeitachse (Achse 0); dämpft das Zittern der Landmarken."""
    k = np.array(k, np.float32) / sum(k)
    r = len(k) // 2
    xp = np.concatenate([np.repeat(x[:1], r, 0), x, np.repeat(x[-1:], r, 0)])
    return sum(k[j] * xp[j:j + len(x)] for j in range(len(k)))


def similarity(src, dst):
    """Kleinste-Quadrate-Ähnlichkeitstransform (deterministisch, anders als LMEDS in v1)."""
    ms, md = src.mean(0), dst.mean(0)
    s, d = src - ms, dst - md
    a = (s * d).sum() / (s ** 2).sum()
    b = (s[:, 0] * d[:, 1] - s[:, 1] * d[:, 0]).sum() / (s ** 2).sum()
    R = np.array([[a, -b], [b, a]], np.float64)
    return np.hstack([R, (md - R @ ms)[:, None]])


def compose(A, B):
    """A nach B: erst B, dann A (beide 2x3)."""
    return np.hstack([A[:, :2] @ B[:, :2], (A[:, :2] @ B[:, 2] + A[:, 2])[:, None]])


def apply(M, p):
    return p @ M[:, :2].T + M[:, 2]


def envelope(audio, fps, n):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", audio, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
                         capture_output=True).stdout
    a = np.frombuffer(raw, np.int16).astype(np.float32)
    hop = int(16000 / fps)
    e = np.array([np.sqrt(np.mean(a[i * hop:(i + 1) * hop] ** 2) + 1e-9) if i * hop < len(a) else 0 for i in range(n)])
    return np.clip(e / (np.quantile(e, 0.95) + 1e-6), 0, 1)


def targets(cue_path, audio, n, fps, o, w):
    """Je Ausgabebild Zielwerte (Öffnung, Breite, Gewicht der Breite), aus Rhubarb-Formen und Lautstärke."""
    cues = json.loads(Path(cue_path).read_text(encoding="utf-8"))["mouthCues"]
    hz = 200
    m = int(n / fps * hz) + 1
    shape = np.array(["X"] * m)
    for c in cues:
        shape[int(c["start"] * hz):int(c["end"] * hz)] = c["value"]
    fo = np.array([np.quantile(o, TARGET[s][0]) for s in shape])
    fw = np.array([np.quantile(w, TARGET[s][1]) for s in shape])
    ww = np.array([TARGET[s][2] for s in shape])
    g = np.exp(-0.5 * (np.arange(-15, 16) / (0.03 * hz)) ** 2)  # Gauß, Sigma 30 ms: weiche Übergänge
    g /= g.sum()
    fo, fw, ww = (np.convolve(np.pad(x, 15, mode="edge"), g, mode="valid") for x in (fo, fw, ww))
    closed = np.quantile(o, 0.02)
    env = envelope(audio, fps, n)
    to, tw, tww = np.zeros(n), np.zeros(n), np.zeros(n)
    contact = np.zeros(n, bool)
    for k in range(n):
        lo, hi = int(k / fps * hz), max(int((k + 1) / fps * hz), int(k / fps * hz) + 1)
        mid = (lo + hi) // 2
        to[k] = closed + (fo[mid] - closed) * (0.7 + 0.5 * env[k])  # lautere Stellen öffnen weiter
        tw[k], tww[k] = fw[mid], ww[mid]
        contact[k] = np.mean(shape[lo:hi] == "A") >= 0.5
        if contact[k] or np.all(shape[lo:hi] == "X"):  # Lippenschluss bleibt hart
            to[k] = closed
    return to, tw, tww, contact


def choose_frames(to, tw, tww, o, w, pose, lips, base_idx, contact, closed_ids, lam=0.2, pose_w=0.3):
    """Viterbi: Quellbild je Ausgabebild. Kosten = Ziel + Kopfneigung + Abweichung vom natürlichen Nachfolger."""
    z = lambda a, ref: (a - ref.mean()) / (ref.std() + 1e-6)
    zo, zw = z(o, o), z(w, w)
    zp = (pose - pose.mean(0)) / (pose.std(0) + 1e-6)
    nxt = np.vstack([lips[1:], lips[-1:]])  # natürlicher Nachfolger jedes Bilds
    step = np.median(((lips[1:] - lips[:-1]) ** 2).mean((1, 2)))
    trans = ((nxt[:, None] - lips[None]) ** 2).mean((2, 3)) / (step + 1e-9)  # [i, j]
    # Auch bei einem Schnitt sollen Mundwinkel und Kiefer nur kurze Wege gehen.
    delta = ((lips[:, None] - lips[None]) ** 2).sum(3).mean(2)
    trans = lam * np.minimum(trans, 18.0) + 0.30 * delta / .02**2
    trans += 0.38 * (np.arange(len(o))[:, None] + 1 != np.arange(len(o)))
    np.fill_diagonal(trans, np.diag(trans) + 0.35)
    N, T = len(o), len(to)
    forbidden = np.ones(N, bool)
    if closed_ids:
        forbidden[closed_ids] = False
    cost = np.zeros(N)
    back = np.zeros((T, N), np.int32)
    for k in range(T):
        data = (zo - z(to[k], o)) ** 2 + tww[k] * (zw - z(tw[k], w)) ** 2
        data = data + pose_w * ((zp - zp[base_idx[k]]) ** 2).sum(1)
        if to[k] <= np.quantile(o, .04):
            data += 9 * np.minimum(o / .022, 1)**2
        if closed_ids and contact[k]:
            data[forbidden] = np.inf
        if k:
            tot = cost[:, None] + trans
            back[k] = tot.argmin(0)
            cost = tot.min(0) + data
        else:
            cost = data
    sel = [int(cost.argmin())]
    for k in range(T - 1, 0, -1):
        sel.append(int(back[k][sel[-1]]))
    return sel[::-1]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video"); ap.add_argument("visem"); ap.add_argument("audio"); ap.add_argument("out")
    ap.add_argument("--landmarks"); ap.add_argument("--strip"); ap.add_argument("--stats")
    ap.add_argument("--lam", type=float, default=0.2)
    ap.add_argument("--closed", nargs="+", type=int, help="geprüfte Quellbilder mit Lippenschluss, ab 0")
    a = ap.parse_args()

    frames, fps = read_frames(a.video)
    raw, lm_ms = landmarks(a.video, a.landmarks)
    pts = smooth_time(raw, (1, 6, 1))
    ref = pts[0]
    N = len(frames)
    h, w = frames[0].shape[:2]
    eye = np.linalg.norm(ref[33] - ref[263])
    M = [similarity(p[RIGID], ref[RIGID]) for p in pts]  # Bild -> Normlage
    canon = np.stack([apply(M[i], pts[i]) for i in range(N)])
    o = np.linalg.norm(canon[:, 13] - canon[:, 14], axis=1) / eye
    wd = np.linalg.norm(canon[:, 61] - canon[:, 291], axis=1) / eye
    pose = (canon[:, 4] - canon[:, [33, 263]].mean(1)) / eye  # Nasenspitze gegen Augenmitte: Drehung in die Tiefe
    lips = canon[:, MOUTH_RING + INNER] / eye

    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", a.audio],
                               capture_output=True, text=True).stdout)
    n = int(dur * fps)
    pp = list(range(N)) + list(range(N - 2, 0, -1))  # Basisbilder im Ping-Pong
    base_idx = [pp[k % len(pp)] for k in range(n)]
    to, tw, tww, contact = targets(a.visem, a.audio, n, fps, o, wd)
    t0 = time.perf_counter()
    sel = choose_frames(to, tw, tww, o, wd, pose, lips, base_idx, contact, a.closed, lam=a.lam)
    t_vit = time.perf_counter() - t0
    natural = float(np.mean([sel[k] - sel[k - 1] == 1 for k in range(1, n)]))

    # Feste Maske in Normlage: Mund und Kinn über alle Quellbilder, damit sie nicht von Bild zu Bild wechselt
    mask_c = np.zeros((h, w), np.uint8)
    for c in canon[::3]:
        ring = c[MOUTH_RING]
        ctr = ring.mean(0)
        poly = np.vstack([(ring - ctr) * 1.45 + ctr, c[CHIN] + (c[CHIN] - ctr) * 0.05])
        cv2.fillConvexPoly(mask_c, cv2.convexHull(poly.astype(np.int32)), 255)

    tmp = Path(a.out).with_suffix(".stumm.mkv")
    vw = cv2.VideoWriter(str(tmp), cv2.VideoWriter_fourcc(*"FFV1"), fps, (w, h))
    win = None
    t_warp = t_blend = 0.0
    shifts, crops = [], []
    for k in range(n):
        bi, li = base_idx[k], sel[k]
        base, bp = frames[bi], pts[bi]
        t0 = time.perf_counter()
        Minv = cv2.invertAffineTransform(M[bi])
        A = compose(Minv, M[li])  # Quellbild -> Lage des Basisbilds, ein einziger Warp
        # Nachrichten an der Nase (starr, liegt über der Maske): gleicht Restfehler der Landmarken aus
        x0, x1 = int(bp[50, 0]), int(bp[280, 0])
        y0, y1 = int(bp[6, 1]), int(bp[2, 1])
        if li != bi and x1 - x0 > 16 and y1 - y0 > 16:
            Ap = A.copy(); Ap[:, 2] -= (x0, y0)
            sp = cv2.cvtColor(cv2.warpAffine(frames[li], Ap, (x1 - x0, y1 - y0)), cv2.COLOR_BGR2GRAY).astype(np.float32)
            bpatch = cv2.cvtColor(base[y0:y1, x0:x1], cv2.COLOR_BGR2GRAY).astype(np.float32)
            if win is None or win.shape != sp.shape:
                win = cv2.createHanningWindow((x1 - x0, y1 - y0), cv2.CV_32F)
            (dx, dy), _ = cv2.phaseCorrelate(sp, bpatch, win)
            if abs(dx) < 6 and abs(dy) < 6:
                A[:, 2] += (dx, dy)
                shifts.append((dx, dy))
        src = cv2.warpAffine(frames[li], A, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        mask = cv2.warpAffine(mask_c, Minv, (w, h), flags=cv2.INTER_NEAREST)
        t1 = time.perf_counter()
        x, y, bw, bh = cv2.boundingRect(mask)
        out = cv2.seamlessClone(src, base, mask, (x + bw // 2, y + bh // 2), cv2.NORMAL_CLONE)
        t2 = time.perf_counter()
        t_warp += t1 - t0
        t_blend += t2 - t1
        vw.write(out)
        if a.strip and n // 3 <= k < n // 3 + 24:
            ctr = bp[MOUTH_RING].mean(0).astype(int)
            r = int(np.linalg.norm(bp[61] - bp[291]) * 1.1)
            crops.append(cv2.resize(out[ctr[1] - r:ctr[1] + r, ctr[0] - r:ctr[0] + r], (150, 150)))
    vw.release()
    if a.strip:
        cv2.imwrite(a.strip, np.vstack([np.hstack(crops[:12]), np.hstack(crops[12:24])]))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(tmp), "-i", a.audio, "-c:v", "libx264", "-crf", "15",
                    "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", a.out], check=True)
    tmp.unlink()
    sh = np.abs(np.array(shifts)) if shifts else np.zeros((1, 2))
    stats = {"bilder": n, "aufloesung": f"{w}x{h}", "fps": fps, "landmarken_ms": round(lm_ms, 2),
             "warp_maske_ms": round(t_warp * 1000 / n, 2), "poisson_ms": round(t_blend * 1000 / n, 2),
             "viterbi_gesamt_ms": round(t_vit * 1000, 1), "anteil_natuerliche_nachfolger": round(natural, 3),
             "verschiedene_quellbilder": len(set(sel)), "nachrichten_px_mittel": [round(float(v), 2) for v in sh.mean(0)]}
    print(json.dumps(stats, ensure_ascii=False))
    if a.stats:
        Path(a.stats).write_text(json.dumps(stats, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    sys.exit(main())
