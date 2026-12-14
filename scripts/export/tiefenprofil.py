"""Relative Lippenwölbung aus MediaPipe-Z im lokalen Kopfkoordinatensystem."""
from pathlib import Path
import json
import cv2 as cv
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import vision, BaseOptions

root = Path(__file__).resolve().parents[2]

def measure(path):
    cap = cv.VideoCapture(str(root / path))
    opts = vision.FaceLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(root / '_tools/face_landmarker.task')),
        running_mode=vision.RunningMode.VIDEO)
    rows = []
    with vision.FaceLandmarker.create_from_options(opts) as detector:
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            image = mp.Image(image_format=mp.ImageFormat.SRGB, data=cv.cvtColor(frame, cv.COLOR_BGR2RGB))
            face = detector.detect_for_video(image, round(len(rows)*1000/cap.get(cv.CAP_PROP_FPS)))
            h,w = frame.shape[:2]
            p = np.array([(v.x*w,v.y*h,v.z*w) for v in face.face_landmarks[0]])
            eyes = p[263]-p[33]
            normal = np.cross(eyes,p[2]-p[168])
            normal /= np.linalg.norm(normal)
            p *= 140/np.linalg.norm(eyes)
            center = p[[0,13,14,17,37,267,84,314]].mean(0)
            bulge = (p[[61,291]].mean(0)-center) @ normal
            rows.append([np.linalg.norm(p[13]-p[14]),np.linalg.norm(p[61]-p[291]),bulge])
    assert len(rows)==int(cap.get(cv.CAP_PROP_FRAME_COUNT)) and rows
    cap.release()
    return np.array(rows)

def fit(rows):
    return np.linalg.lstsq(np.c_[rows[:,:2],np.ones(len(rows))],rows[:,2],rcond=None)[0]

if __name__ == '__main__':
    a,b = [measure(f'lehrer/lehrer-de-{k}.mp4') for k in 'ab']
    source = measure('quelle/pexels-8814493.mp4')
    for train,test in [(a,b),(b,a)]:
        pred = np.c_[test[:,:2],np.ones(len(test))] @ fit(train)
        print(len(test),np.std(test[:,2]),np.std(test[:,2]-pred),fit(train))
    rows = np.vstack([a,b])
    print(len(source),np.percentile(rows,[5,50,95],axis=0),np.percentile(source,[5,50,95],axis=0))
    z = np.convolve(np.pad(source[:,2],2,mode='edge'),[1,2,3,2,1],mode='valid')/9
    export = dict(weights=fit(rows).round(6).tolist(),source=z.round(3).tolist(),
                  bounds=np.percentile(rows[:,2],[2,98]).round(3).tolist())
    script = root/'web/verfluessigen.js'
    lines = script.read_text(encoding='utf8').splitlines()
    index, = [i for i,line in enumerate(lines) if line.startswith(' const lipDepth=')]
    lines[index] = ' const lipDepth='+json.dumps(export)+';'
    script.write_text('\n'.join(lines)+'\n',encoding='utf8')
