"""Zahnkontakt in Noras Übergang zu »habe«, 512 px bei 25 fps."""
import subprocess
import sys
from pathlib import Path
import cv2 as cv
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from nora_zahnlicht import INNER, landmarks


def correct(frame, points, upper, lower, weight):
    y, x = np.mgrid[320:390, 210:330].astype(np.float32)
    region = frame[320:390, 210:330]
    mask = np.zeros(x.shape, np.float32)
    cv.fillPoly(mask, [np.rint((points[INNER]-[210,320])*16).astype(np.int32)], 1, shift=4)
    dx = x - (points[1,0]-4)
    # Schneidekante im Kopfkoordinatensystem, leicht gewölbt.
    top = points[1,1]+46.5 - .003*dx**2
    bottom = np.maximum(top+2.2, points[14,1]-6.8-.003*dx**2)
    assert np.min(bottom-top) > 2.19

    def sample(photo, u, v):
        return cv.remap(photo, u, v, cv.INTER_LINEAR).astype(np.float32)

    # Nur die Zunge über den Zwischenraum strecken. Zähne bleiben maßhaltig.
    depth = np.clip((y-top)/(bottom-top), 0, 1)
    inside = sample(lower, dx+270, 348+depth*11)
    inside *= (.77+.23*np.clip((bottom-top-2)/8,0,1))[...,None]
    for texture, alpha in [
        (sample(upper, dx+274, np.clip(351+y-top,346,351)), top-y+.5),
        (sample(lower, dx+270, np.clip(361+y-bottom,360,366)), y-bottom+.5)
    ]:
        inside += (texture-inside)*np.clip(alpha,0,1)[...,None]
    fade = cv.GaussianBlur(mask,(5,5),.85)*np.clip((33-abs(dx))/10,0,1)
    region[:] = np.rint(region+(inside-region)*(weight*fade)[...,None])


def main():
    source = 'ergebnis/morgen-nora-zahnlicht.mp4'
    points, _ = landmarks('ergebnis/morgen-nora.mp4', None)
    raw = ['-f','rawvideo','-pix_fmt','bgr24']
    data = subprocess.check_output(['ffmpeg','-v','error','-i',source,*raw,'-'])
    frames = np.frombuffer(data,np.uint8).reshape(206,512,512,3).copy()
    upper, lower = frames[191].copy(), frames[195].copy()
    for i, weight in enumerate([.25,.65,1,1,1,1,.75,.45,.2],189):
        correct(frames[i], points[i], upper, lower, weight)
    subprocess.run(['ffmpeg','-v','error','-y',*raw,'-s','512x512','-r','25','-i','-',
                    '-i',source,'-map','0:v','-map','1:a','-c:a','copy','-c:v','libx264',
                    '-pix_fmt','yuv420p','-crf','10','-movflags','+faststart',
                    'ergebnis/morgen-nora-kontakt.mp4'], input=frames.tobytes(), check=True)


if __name__ == '__main__':
    main()
