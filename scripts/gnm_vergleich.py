"""Diego, 15 s onwards. Run from project root with the isolated GNM interpreter."""
import csv
import hashlib
import subprocess
import os
from pathlib import Path

import cv2
import numpy as np
import mediapipe as mp

BASE = Path('_tools/gnm').resolve()
os.environ['GNM_CACHE_DIR'] = str(BASE / 'cache')
from gnm.prediction.predictors import landmarks, gmr
from gnm.prediction.predictors.detectors import iterative_detector
from gnm.shape import gnm_numpy
from gnm.shape.conversion.openxr import openxr_conversion

OUT = Path('ergebnis/vergleich/diego-gnm-v1')
N = 60


def extract():
    lm = landmarks.LandmarkModel.from_custom_dir(BASE / 'glr')
    detector = iterative_detector.IterativeDetector(model=lm)
    vision = mp.tasks.vision
    opts = vision.FaceLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path='_tools/face_landmarker.task'),
        running_mode=vision.RunningMode.VIDEO, output_face_blendshapes=True)
    cap = cv2.VideoCapture('_tools/riglabor/Diego.webm')
    cap.set(cv2.CAP_PROP_POS_MSEC, 15000)
    samples = []
    with vision.FaceLandmarker.create_from_options(opts) as face:
        for i in range(N):
            ok, frame = cap.read()
            if not ok:
                raise RuntimeError(f'Missing frame {i}')
            t = round(cap.get(cv2.CAP_PROP_POS_MSEC))
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            result = face.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb), t)
            scores = {a.category_name: a.score for a in result.face_blendshapes[0]}
            points = np.array([(a.x*frame.shape[1], a.y*frame.shape[0])
                               for a in result.face_landmarks[0]])
            box = detector.predict_from_image(rgb)[0]
            glr = lm.predict_from_image(rgb, roi=lm.roi_from_box(box)).image_coordinates[0]
            samples.append((t, rgb, points, scores, box, glr))
    cap.release()
    return samples


def compare(samples):
    mesh = gmr.GMRModel.from_custom_dir(BASE / 'gmr')
    mapper = openxr_conversion.OpenXRConversion.from_remote(gnm_numpy.GNMMajorVersion.V4)
    rows, previews, expressions = [], [], []
    for t, rgb, points, scores, box, glr in samples:
        pred = mesh.predict_from_rois([rgb], [mesh.roi_from_box(box)])
        expressions.append(pred.expression[0].copy())
        xr = mapper.pca_to_openxr(pred.expression[0])
        # Approximate central inner lip edges for GLR v4, visually checked on Diego.
        rows.append([t, points[14,1]-points[13,1], glr[233,1]-glr[226,1],
                     scores['jawOpen'], xr[24], scores['mouthPucker'], xr[40:42].mean()])
        x, y = np.rint(points[[13,14]].mean(axis=0)).astype(int)
        origin = np.array([x-100, y-60])
        crop = cv2.cvtColor(rgb[y-60:y+60,x-100:x+100], cv2.COLOR_RGB2BGR)
        panels = []
        for title, pts, ids, color in [
                (f'{t} ms', points, [], (255,255,255)),
                ('MediaPipe', points, [78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95], (100,230,255)),
                ('GNM GLR', glr, list(range(226,240))+list(range(597,609)), (170,255,95))]:
            panel = cv2.resize(crop, (400,240))
            for j in ids:
                cv2.circle(panel, tuple(np.rint((pts[j]-origin)*2).astype(int)), 2, color, -1, cv2.LINE_AA)
            cv2.putText(panel,title,(10,26),0,.65,color,2,cv2.LINE_AA)
            panels.append(panel)
        previews.append(np.hstack(panels))
        print(t, flush=True)
    data = np.array(rows)
    assert np.isfinite(data).all() and np.all(np.diff(data[:,0]) > 0)
    np.save(BASE / 'diego-expressions.npy', expressions)
    with OUT.with_suffix('.csv').open('w', newline='') as f:
        writer = csv.writer(f, lineterminator='\n')
        writer.writerow('ms mp_gap_px glr_gap_px mp_jawOpen gmr_jaw_drop mp_mouthPucker gmr_lip_pucker'.split())
        writer.writerows(data.round(5))
    video = cv2.VideoWriter(str(BASE/'comparison.avi'), cv2.VideoWriter_fourcc(*'MJPG'), 30000/1001, (1200,240))
    for panel in previews:
        video.write(panel)
    video.release()
    selection = sorted(set([0, data[:,1].argmin(), data[:,1].argmax(),
                            np.abs(data[:,1]-data[:,2]).argmax(), N-1]))
    cv2.imwrite(str(OUT.with_suffix('.jpg')), np.vstack([previews[i] for i in selection]))


if __name__ == '__main__':
    for name, digest in [
        ('glr', '3bc19356b095dd4973e9781c771eb0838787f7dc5c3e1544b56c7670d01cb174'),
        ('gmr', '6ad55f8ce0404940b7ac1da758ec7a663f7b433de20f6d3146c41506ddf7e877'),
    ]:
        with (BASE / name / 'model.tflite').open('rb') as f:
            if hashlib.file_digest(f, 'sha256').hexdigest() != digest:
                raise ValueError(f'Check {name} download and version')
    compare(extract())
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(BASE/'comparison.avi'),
                    '-pix_fmt', 'yuv420p', '-crf', '16', str(OUT.with_suffix('.mp4'))], check=True)
