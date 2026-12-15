"""Zahnlicht für Noras 512px-Ditto-Probe. Nur die Helligkeit im Mund ändern."""
import subprocess
import sys
from pathlib import Path

import cv2 as cv
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from lipsync_test import landmarks

INNER = [78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95]


def shade(frame, pts):
    contour = pts[INNER]
    gap = pts[14, 1] - pts[13, 1]
    if gap <= 1.5:
        return
    x, y, w, h = cv.boundingRect(contour)
    luma = frame[y:y+h, x:x+w]
    mask = np.zeros((h, w), np.float32)
    cv.fillPoly(mask, [np.rint((contour-[x,y])*16).astype(np.int32)], 1, shift=4)
    mask = cv.GaussianBlur(mask, (5,5), .85, borderType=cv.BORDER_CONSTANT)
    # Wenig Rotüberschuss im Zahnschmelz. Zunge und Lippen aussparen.
    v = cv.resize(frame[640:], (512,512))[y:y+h, x:x+w]
    light = luma.astype(np.float32)
    enamel = np.clip((151.-v)/15, 0, 1) * np.clip((light-79)/50, 0, 1)
    lower = np.clip((np.arange(h)[:,None]+y-pts[13,1])/gap, 0, 1)
    shadow = (7 + 24*lower**2) * min(1, (gap-1.5)/7)
    # Kleine Glanzpunkte lokal reduzieren, ohne Zahnzwischenräume aufzuhellen.
    detail = light-cv.medianBlur(luma, 5)
    peak = np.maximum(0, detail-4)
    # Unruhige Reflexgruppen glätten, tiefe Fugen erhalten.
    grain = np.clip(cv.GaussianBlur(np.abs(detail), (7,7), 1.5)/12, 0, 1)
    texture = grain*np.clip(detail, -10, 4)
    delta = mask*enamel*(shadow + .80*peak + .75*texture + .32*np.maximum(0, light-156))
    luma[:] = np.rint(light-delta).astype(np.uint8)


def main():
    source = 'ergebnis/morgen-nora.mp4'
    target = 'ergebnis/morgen-nora-zahnlicht.mp4'
    points, _ = landmarks(source, None)
    raw = ['-f','rawvideo','-pix_fmt','yuv420p']
    frames = subprocess.check_output(['ffmpeg','-v','error','-i',source,*raw,'-'])
    video = np.frombuffer(frames, np.uint8).copy().reshape(-1,768,512)
    for frame, pts in zip(video, points, strict=True):
        shade(frame, pts)
    subprocess.run(['ffmpeg','-v','error','-y',*raw,'-s','512x512','-r','25','-i','-',
                    '-i',source,'-map','0:v','-map','1:a','-c:a','copy','-c:v','libx264',
                    '-crf','10','-movflags','+faststart',target], input=video.tobytes(), check=True)


if __name__ == '__main__':
    main()
