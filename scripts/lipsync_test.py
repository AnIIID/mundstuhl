"""Lip-Sync-Test: Visem-Bibliothek aus demselben Gesicht, Entzerren in Normlage, Poisson-Blending.

Aufruf (venv aus _tools):
  python -I lipsync_test.py <quelle.mp4> <visem.json> <ton.wav> <ausgabe.mp4> [--landmarks cache.npz] [--lib-sheet bib.png]

Schritte je Ausgabebild:
  1. Landmarken des Basisbilds (MediaPipe; im echten Client vorab vom Server mitgeliefert)
  2. Ähnlichkeitstransform Basisbild -> Normlage aus starren Punkten (Augen, Nasenrücken)
  3. Visem-Bild aus der Bibliothek (Normlage) zurück in die Lage des Basisbilds verzerren
  4. Mund-/Kinnmaske, cv2.seamlessClone (Poisson) ins Basisbild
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
CHIN = [152, 148, 377, 176, 400]
SHAPES = "ABCDEFGHX"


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


def to_canon(pts, ref):
    M, _ = cv2.estimateAffinePartial2D(pts[RIGID], ref[RIGID], method=cv2.LMEDS)
    return M


def apply(M, p):
    return p @ M[:, :2].T + M[:, 2]


def build_library(frames, pts, ref):
    """Wählt je Rhubarb-Form das passendste Quellbild nach Mundöffnung und -breite (in Normlage)."""
    eye = np.linalg.norm(ref[33] - ref[263])
    feats = []
    for p in pts:
        c = apply(to_canon(p, ref), p)
        feats.append((np.linalg.norm(c[13] - c[14]) / eye, np.linalg.norm(c[61] - c[291]) / eye))
    feats = np.array(feats)
    o, w = feats[:, 0], feats[:, 1]
    q = lambda a, x: np.quantile(a, x)
    # Ziele (Öffnung-Quantil, Breite-Quantil); Gewicht der Breite je Form
    target = {"X": (0.03, 0.5, 0.3), "A": (0.0, 0.5, 0.3), "B": (0.3, 0.6, 0.5), "C": (0.65, 0.6, 0.5),
              "D": (0.98, 0.6, 0.3), "E": (0.55, 0.2, 1.0), "F": (0.2, 0.02, 1.5), "G": (0.25, 0.7, 0.5),
              "H": (0.7, 0.5, 0.5)}
    lib, chosen = {}, {}
    zo = (o - o.mean()) / (o.std() + 1e-6)
    zw = (w - w.mean()) / (w.std() + 1e-6)
    for s, (qo, qw, ww) in target.items():
        to = (q(o, qo) - o.mean()) / (o.std() + 1e-6)
        tw = (q(w, qw) - w.mean()) / (w.std() + 1e-6)
        i = int(np.argmin((zo - to) ** 2 + ww * (zw - tw) ** 2))
        M = to_canon(pts[i], ref)
        h, wd = frames[i].shape[:2]
        lib[s] = (cv2.warpAffine(frames[i], M, (wd, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT),
                  apply(M, pts[i]))
        chosen[s] = i
    return lib, chosen, feats


def visem_track(path, n, fps):
    cues = json.loads(Path(path).read_text(encoding="utf-8"))["mouthCues"]
    seq = []
    for k in range(n):
        t = k / fps
        v = "X"
        for c in cues:
            if c["start"] <= t < c["end"]:
                v = c["value"]
                break
        seq.append(v)
    return seq


def mouth_mask(canon_pts_list, shape, scale=1.45):
    mask = np.zeros(shape[:2], np.uint8)
    for c in canon_pts_list:
        ring = c[MOUTH_RING]
        ctr = ring.mean(0)
        poly = np.vstack([(ring - ctr) * scale + ctr, c[CHIN] + (c[CHIN] - ctr) * 0.05])
        cv2.fillConvexPoly(mask, cv2.convexHull(poly.astype(np.int32)), 255)
    return mask


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video"); ap.add_argument("visem"); ap.add_argument("audio"); ap.add_argument("out")
    ap.add_argument("--landmarks"); ap.add_argument("--lib-sheet"); ap.add_argument("--stats")
    ap.add_argument("--crossfade", action="store_true")
    a = ap.parse_args()

    frames, fps = read_frames(a.video)
    pts, lm_ms = landmarks(a.video, a.landmarks)
    ref = pts[0]
    lib, chosen, feats = build_library(frames, pts, ref)
    print("Bibliothek (Form: Quellbild):", chosen)

    if a.lib_sheet:
        tiles = []
        for s in SHAPES:
            img, c = lib[s]
            ctr = c[MOUTH_RING].mean(0).astype(int)
            r = int(np.linalg.norm(c[61] - c[291]) * 0.9)
            crop = img[ctr[1] - r:ctr[1] + r, ctr[0] - r:ctr[0] + r].copy()
            crop = cv2.resize(crop, (160, 160))
            cv2.putText(crop, s, (6, 26), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 255, 255), 2)
            tiles.append(crop)
        cv2.imwrite(a.lib_sheet, np.hstack(tiles))

    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", a.audio],
                               capture_output=True, text=True).stdout)
    n = int(dur * fps)
    seq = visem_track(a.visem, n, fps)
    h, w = frames[0].shape[:2]

    # Basisbilder: Quellclip im Ping-Pong, damit beliebig lange Tonspuren gehen
    pp = list(range(len(frames))) + list(range(len(frames) - 2, 0, -1))
    tmp = Path(a.out).with_suffix(".stumm.mp4")
    vw = cv2.VideoWriter(str(tmp), cv2.VideoWriter_fourcc(*"mp4v"), fps, (w, h))
    t_warp = t_blend = 0.0
    prev = None
    for k in range(n):
        bi = pp[k % len(pp)]
        base, bp = frames[bi], pts[bi]
        v = seq[k]
        t0 = time.perf_counter()
        M = to_canon(bp, ref)
        Minv = cv2.invertAffineTransform(M)
        canon_lib, lib_pts = lib[v]
        if a.crossfade and prev is not None and prev != v:  # 50/50-Überblendung; erzeugt Doppel-Lippen, daher aus
            canon_lib = cv2.addWeighted(canon_lib, 0.5, lib[prev][0], 0.5, 0)
        base_canon_pts = apply(M, bp)
        mask_c = mouth_mask([lib_pts, base_canon_pts], (h, w))
        src = cv2.warpAffine(canon_lib, Minv, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
        mask = cv2.warpAffine(mask_c, Minv, (w, h), flags=cv2.INTER_NEAREST)
        t1 = time.perf_counter()
        x, y, bw, bh = cv2.boundingRect(mask)
        out = cv2.seamlessClone(src, base, mask, (x + bw // 2, y + bh // 2), cv2.NORMAL_CLONE)
        t2 = time.perf_counter()
        t_warp += t1 - t0
        t_blend += t2 - t1
        vw.write(out)
        prev = v
    vw.release()
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(tmp), "-i", a.audio, "-c:v", "libx264", "-crf", "20",
                    "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", a.out], check=True)
    tmp.unlink()
    stats = {"bilder": n, "aufloesung": f"{w}x{h}", "fps": fps, "landmarken_ms": round(lm_ms, 2),
             "warp_maske_ms": round(t_warp * 1000 / n, 2), "poisson_ms": round(t_blend * 1000 / n, 2),
             "bibliothek": chosen}
    print(json.dumps(stats, ensure_ascii=False))
    if a.stats:
        Path(a.stats).write_text(json.dumps(stats, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    sys.exit(main())
