"""Porträt in Kulisse, Körper und Kopf trennen. Aufruf vom Projektstamm:
_tools/venv/Scripts/python.exe -I scripts/export/figur-ebenen.py ghul-frau

Der Kopf endet an der Kieferkante. Der Hals läuft unter dem Kinn weiter,
damit Nicken und Kieferöffnung keine zweite Gesichtskante freilegen.
"""
import sys
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import BaseOptions, vision

ROOT = Path(__file__).resolve().parents[2]
W, H = 1122, 1402
OVAL = [234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288, 361, 323, 454]
FIGURES = {
    # drop: Kopffreiheit über dem Haar. hair: Zeilen, in denen lose Strähnen
    # über der Kulisse liegen. ears: Ohren und Nackenhaar neben dem Kiefer.
    "ghul-frau": dict(drop=28, hair=(0, 730), neck=(392, 716), nape=705, warm=True,
        # Schulterlinie in Porträtpixeln. Der Flicken hat die Farbe der Kulisse.
        torso=[(0, 1000), (45, 965), (110, 945), (200, 915), (270, 880), (300, 800), (390, 765), (712, 775),
               (790, 850), (830, 885), (930, 915), (1010, 965), (1060, 1040), (1094, 1130), (1107, 1240), (1110, 1401), (0, 1401)]),
}


def soft(mask, sigma):
    return cv2.GaussianBlur(mask.astype(np.float32), (0, 0), sigma)


def landmarks(rgb):
    data = (ROOT / "_tools/face_landmarker.task").read_bytes()
    options = vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_buffer=data))
    with vision.FaceLandmarker.create_from_options(options) as finder:
        found = finder.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)).face_landmarks
    if not found:
        raise SystemExit("Kein Gesicht gefunden.")
    return np.array([[p.x * rgb.shape[1], p.y * rgb.shape[0]] for p in found[0]])


def person(image, points, torso, drop):
    """GrabCut mit gesetztem Gesicht und Rumpf, Rand oben und seitlich frei."""
    mask = np.full((H, W), cv2.GC_PR_BGD, np.uint8)
    cx = int(points[:, 0].mean())
    chin = int(points[152, 1])
    top = int(points[10, 1])
    cv2.ellipse(mask, (cx, (top + chin) // 2 - 40), (285, (chin - top) // 2 + 150), 0, 0, 360, cv2.GC_PR_FGD, -1)
    cv2.fillPoly(mask, [np.array([[0, H], [0, chin + 260], [cx - 260, chin + 90], [cx + 260, chin + 90],
                                  [W, chin + 260], [W, H]], np.int32)], cv2.GC_PR_FGD)
    cv2.fillConvexPoly(mask, cv2.convexHull(points.astype(np.int32)), cv2.GC_FGD)
    cv2.rectangle(mask, (cx - 90, chin), (cx + 90, H), cv2.GC_FGD, -1)
    cv2.fillPoly(mask, [np.array([[60, H], [150, chin + 330], [W - 150, chin + 330], [W - 60, H]], np.int32)], cv2.GC_FGD)
    # Eine schmale Zone um die vorgegebene Schulterlinie bleibt offen.
    shape = np.zeros((H, W), np.uint8)
    cv2.fillPoly(shape, [np.array(torso, np.int32) + [0, drop]], 1)
    inner = cv2.erode(cv2.copyMakeBorder(shape, 0, 20, 20, 20, cv2.BORDER_REPLICATE), np.ones((19, 19), np.uint8))[:H, 20:-20]
    outer = cv2.dilate(shape, np.ones((19, 19), np.uint8))
    low = np.arange(H)[:, None] > chin + 25
    mask[low & (inner > 0)] = cv2.GC_FGD
    mask[low & (outer == 0)] = cv2.GC_BGD
    cv2.grabCut(image, mask, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    solid = np.isin(mask, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
    solid = cv2.morphologyEx(solid, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    count, labels, stats, _ = cv2.connectedComponentsWithStats(solid)
    solid = (labels == 1 + stats[1:, cv2.CC_STAT_AREA].argmax()).astype(np.uint8)
    closed = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
    # Zwischen den Haarspitzen bleibt die Kulisse sichtbar.
    inside = np.zeros((H, W), np.uint8)
    cv2.fillConvexPoly(inside, cv2.convexHull(points.astype(np.int32)), 1)
    return np.where(low | (inside > 0), closed, solid).astype(np.uint8)


def backdrop(image, solid, drop):
    """Verdeckte Kulisse in halber Auflösung fortsetzen, dann weichzeichnen."""
    hidden = cv2.dilate(solid, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (71, 71)))
    # Im angesetzten Streifen liegt das gespiegelte Haar.
    hidden[:drop + 30] |= solid[drop:drop + 260].max(0)
    small = cv2.resize(image, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    hole = cv2.resize(hidden, (W // 4, H // 4), interpolation=cv2.INTER_NEAREST)
    filled = cv2.inpaint(small, hole, 9, cv2.INPAINT_TELEA)
    filled = cv2.resize(cv2.GaussianBlur(filled, (0, 0), 3.2), (W, H), interpolation=cv2.INTER_CUBIC)
    grain = image.astype(np.float32) - cv2.GaussianBlur(image, (0, 0), 2)
    noise = np.random.default_rng(7).normal(0, max(1.2, float(grain[:80, :80].std())), (H, W, 1))
    keep = soft(1 - hidden, 7)[..., None]
    return np.clip(image * keep + (filled + noise) * (1 - keep), 0, 255)


def drop_row(solid):
    """Oberste Zeile, deren Rand sicher zur Kulisse gehört."""
    return int(np.flatnonzero(solid[:, 0] == 0)[0])


def matte(image, back, solid, rows):
    """Deckung der Strähnen aus der Mischung von Haarfarbe und Kulisse."""
    core = cv2.erode(solid, np.ones((9, 9), np.uint8))
    # Dunkle Lücken im Haar sind Kulisse, auch wenn der Umriss sie einschließt.
    y = np.arange(H)[:, None]
    red = image[..., 2].astype(np.float32) - image[..., 0]
    rim = solid - cv2.erode(solid, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (91, 91)))
    gap = (cv2.GaussianBlur(red, (0, 0), 1.6) < 30) & (rim > 0) & (y < rows[1] - 180)
    # Nur Lücken mit Verbindung nach außen. Ohrmuschel und Schläfe bleiben dicht.
    _, parts = cv2.connectedComponents((gap | (solid == 0)).astype(np.uint8))
    gap &= parts == parts[drop_row(solid), 0]
    core[cv2.dilate(gap.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0] = 0
    near = cv2.dilate(solid, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (61, 61)))
    weight = soft(core, 24)[..., None] + 1e-4
    fore = cv2.GaussianBlur(image.astype(np.float32) * core[..., None], (0, 0), 24) / weight
    span = fore - back
    mix = ((image - back) * span).sum(-1) / np.maximum((span * span).sum(-1), 90)
    strands = np.clip((mix - .13) / .55, 0, 1) * near
    zone = np.clip((rows[1] - y) / 40, 0, 1) * (y >= rows[0])
    edge = soft(solid, 1.1)
    edge = np.where(y < rows[1] - 180, 0, edge)
    return np.where(core > 0, 1, np.maximum(strands * zone, edge * (1 - .75 * zone)))


def bleed(image, alpha):
    """Unter halbdeckenden Pixeln die Haarfarbe statt der Kulisse ablegen."""
    solid = (alpha > .93).astype(np.float32)
    total, weight = np.zeros_like(image, np.float32), np.zeros((H, W, 1), np.float32)
    for sigma, gain in ((2, 1), (6, .04), (18, .001), (60, 1e-5)):
        total += gain * cv2.GaussianBlur(image.astype(np.float32) * solid[..., None], (0, 0), sigma)
        weight += gain * soft(solid, sigma)[..., None]
    near = total / np.maximum(weight, 1e-9)
    # Eigene Zeichnung der Strähnen behalten, nur den Kulissenanteil abziehen.
    return np.where(alpha[..., None] > .93, image, near)


def main(name):
    spec = FIGURES[name]
    source = cv2.imread(str(ROOT / f"quelle/{name}.png"))
    if source.shape[:2] != (H, W):
        source = cv2.resize(source, (W, H), interpolation=cv2.INTER_AREA)
    drop = spec["drop"]
    image = cv2.copyMakeBorder(source, drop, 0, 0, 0, cv2.BORDER_REFLECT_101)[:H]
    points = landmarks(np.ascontiguousarray(cv2.cvtColor(source, cv2.COLOR_BGR2RGB))) + [0, drop]
    solid = person(image, points, spec["torso"], drop)
    # Gespiegelte Haarspitzen im angesetzten Streifen gehören zur Kulisse.
    solid[:drop] = 0
    back = backdrop(image, solid, drop)
    image[:drop] = np.clip(back[:drop], 0, 255).astype(np.uint8)
    alpha = matte(image, back, solid, spec["hair"])
    alpha[:drop] = 0

    # Kopf über der Kieferkante, dazu Ohren und Haare außerhalb des Halses.
    jaw = points[OVAL]
    head = np.zeros((H, W), np.uint8)
    outline = np.vstack([[[0, jaw[0, 1]]], jaw, [[W, jaw[-1, 1]]], [[W, 0], [0, 0]]])
    cv2.fillPoly(head, [np.round(outline).astype(np.int32)], 1)
    y, x = np.mgrid[:H, :W]
    left, right = spec["neck"]
    side = ((x < left) | (x > right)) & (y < spec["nape"] + drop)
    head = np.maximum(head, side.astype(np.uint8))
    head = soft(head, 1.5)

    # Hals nach oben fortsetzen: Haut unter dem Kinn gespiegelt und abgeschattet.
    body = image.astype(np.float32)
    lower = np.interp(np.arange(W), jaw[:, 0], jaw[:, 1])
    lower = cv2.GaussianBlur(lower.reshape(1, -1).astype(np.float32), (0, 0), 6).ravel() + 9
    hidden = np.maximum(0, lower[None, :] - y)
    source_y = np.minimum(H - 1, y + np.minimum(hidden * 2, hidden + 78)).astype(np.float32)
    inset = np.sign(x - (left + right) / 2) * np.minimum(26, hidden * .4) * np.clip((np.abs(x - (left + right) / 2) - 70) / 60, 0, 1)
    body = cv2.remap(body, (x - inset).astype(np.float32), source_y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    body *= (1 - .42 * np.clip(hidden / 34, 0, 1))[..., None]
    center = (left + right) / 2
    half = (right - left) / 2
    neck = np.clip((half - 6 - np.abs(x - center)) / 5, 0, 1) * np.clip((y - (jaw[:, 1].max() - 150)) / 30, 0, 1)
    torso = alpha * (1 - np.clip(head * 1.02, 0, 1))
    body_alpha = np.clip(np.where(hidden > 0, neck, torso), 0, 1)
    body_alpha = np.maximum(body_alpha, torso * (y > jaw[:, 1].max()))

    out = ROOT / "quelle/ebenen"
    out.mkdir(exist_ok=True)
    head_alpha = alpha * head
    layers = {"kulisse": np.clip(back, 0, 255),
              "koerper": np.dstack([bleed(body, body_alpha), body_alpha * 255]),
              "kopf": np.dstack([bleed(image, np.where(head > .5, alpha, 0)) if spec["warm"] else image, head_alpha * 255])}
    for key, data in layers.items():
        file = out / f"{name}-{key}.webp"
        cv2.imwrite(str(file), np.clip(data, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 96])
        print(file.relative_to(ROOT), file.stat().st_size // 1024, "KB")
    # Prüfbild auf Magenta, damit Säume und Löcher auffallen.
    pink = np.full((H, W, 3), (200, 40, 220), np.float32)
    sheet = [np.clip(back, 0, 255)]
    for key in ("koerper", "kopf"):
        a = layers[key][..., 3:] / 255
        sheet.append(layers[key][..., :3] * a + pink * (1 - a))
    cv2.imwrite(str(ROOT / f"_tools/ebenen-{name}.jpg"), np.hstack(sheet).astype(np.uint8))
    np.set_printoptions(suppress=True, precision=1)
    print("Mund", points[[61, 291, 13, 14]].tolist(), "Kinn", points[152].tolist())
    # Lippennaht als dunkelste Zeile zwischen den Mundwinkeln.
    gray = cv2.GaussianBlur(cv2.cvtColor(image, cv2.COLOR_BGR2GRAY), (3, 3), 0).astype(np.float32)
    a, b = points[61], points[291]
    row = []
    for t in np.linspace(0, 1, 9):
        px = a[0] + t * (b[0] - a[0])
        guess = (1 - t) * a[1] + t * b[1] - 8 * np.sin(np.pi * t)
        ys = np.arange(int(guess) - 12, int(guess) + 13)
        value = gray[ys, int(px) - 1:int(px) + 2].mean(1) + .25 * np.abs(ys - guess)
        row.append((round(px), int(ys[value.argmin()])))
    print("Naht", row)


if __name__ == "__main__":
    main(sys.argv[1])
