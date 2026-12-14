"""Kopfpose und synchrone Vergleichsausschnitte für das Mundstuhl."""
import base64
import json
from pathlib import Path
import cv2 as cv
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import vision, BaseOptions

root = Path(__file__).resolve().parents[2]
points = np.load(root/'_tools/landmarks-8814493.npz')['pts']
cap = cv.VideoCapture(str(root/'quelle/pexels-8814493.mp4'))
opts = vision.FaceLandmarkerOptions(base_options=BaseOptions(
    model_asset_path=str(root/'_tools/face_landmarker.task')),
    running_mode=vision.RunningMode.VIDEO)
cloud = []
with vision.FaceLandmarker.create_from_options(opts) as detector:
    for i, p in enumerate(points):
        ok, image = cap.read()
        assert ok
        result = detector.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB,
            data=cv.cvtColor(image, cv.COLOR_BGR2RGB)), i*40)
        cloud.append(np.c_[p, [v.z*540 for v in result.face_landmarks[0]][:len(p)]])
cap.release()
cloud = np.array(cloud)
fixed = cloud[:, [10, 67, 297, 33, 263, 133, 362, 168, 6, 197, 195, 5, 4]]
origin = fixed.mean(1)
fixed -= origin[:, None]
size = np.linalg.norm(fixed, axis=(1, 2))
fixed /= size[:, None, None]
# Orthogonale Prokrustes-Anpassung ohne Spiegelung.
reference = fixed[0]
for _ in range(3):
    u, _, vt = np.linalg.svd(fixed.transpose(0, 2, 1) @ reference)
    u[:, :, -1] *= np.linalg.det(u @ vt)[:, None]
    rotation = u @ vt
    reference = (fixed @ rotation).mean(0)
mouth = cloud[:, [61, 291]].mean(1)
local = np.einsum('ni,nij->nj', (mouth-origin)/size[:, None], rotation)
smooth = cv.GaussianBlur(local, (1, 5), 1)
shift = np.einsum('nij,nj->ni', rotation, smooth-local)[:, :2]*size[:, None]
shift = np.clip(shift, -2, 2)
pose = np.c_[shift, rotation[:, :2, :2].reshape(-1, 4)]
print('147', pose[147], 'shift rms', np.sqrt(np.mean(shift**2)))
teachers = []
for key in 'ab':
    cap = cv.VideoCapture(str(root/f'lehrer/lehrer-de-{key}.mp4'))
    assert cap.get(cv.CAP_PROP_FPS) == 25
    n = int(cap.get(cv.CAP_PROP_FRAME_COUNT))
    sheet = np.zeros((((n+15)//16)*80, 16*160, 3), np.uint8)
    for i in range(n):
        ok, frame = cap.read()
        assert ok and frame.shape[:2] == (960, 540)
        x, y = points[i, 2]
        j, k = i//16*80, i%16*160
        sheet[j:j+80, k:k+160] = cv.getRectSubPix(frame, (160, 80), (x-.5, y+32.5))
    cap.release()
    ok, buf = cv.imencode('.webp', sheet, [cv.IMWRITE_WEBP_QUALITY, 93])
    assert ok
    teachers.append([n, 'data:image/webp;base64,'+base64.b64encode(buf).decode()])
    print(key, n)
payload = dict(pose=pose.round(5).tolist(), teachers=teachers)
(root/'_tools/pose.json').write_text(json.dumps(payload, separators=(',', ':')))
