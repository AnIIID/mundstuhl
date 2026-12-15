"""Lokaler Versuch für Pexels 8814493, aus dem Testordner starten."""
import sys
import subprocess
import time
from pathlib import Path
import cv2 as cv
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lipsync_test as ls

cv.setNumThreads(3)
video = 'quelle/pexels-8814493.mp4'
frames, fps = ls.read_frames(video)
pts = ls.smooth_time(ls.landmarks(video, '_tools/landmarks-8814493.npz')[0], (1,6,1))
ref = pts[0]
eye = np.linalg.norm(ref[33]-ref[263])
# Normiertes Fenster, Nasenbasis bei (100,40).
mat = np.stack([ls.similarity(p[ls.RIGID], ref[ls.RIGID]) for p in pts])
mat[:,:,:2] *= 140/eye
for m,p in zip(mat,pts):
    m[:,2] = [100,40] - m[:,:2] @ p[2]
canon = np.stack([ls.apply(m,p) for m,p in zip(mat,pts)])
patch = [cv.warpAffine(f,m,(200,190)) for f,m in zip(frames,mat)]
gray = [cv.cvtColor(p,cv.COLOR_BGR2GRAY) for p in patch]
opening = np.linalg.norm(canon[:,13]-canon[:,14],axis=1)/140
width = np.linalg.norm(canon[:,61]-canon[:,291],axis=1)/140
closed = [25,61,81,146,147,148,149,214,263,279]
# Distanz zwischen sichtbaren Mundbildern einschließlich Zähnen.
feat = np.stack([cv.resize(g[42:102,42:158],(29,15),interpolation=cv.INTER_AREA).flatten()
                 for g in gray]).astype('f')
feat -= feat.mean(1,keepdims=True)
d = cv.batchDistance(feat,feat,cv.CV_32F,normType=cv.NORM_L2,K=len(feat))
dist = np.empty_like(d[0])
np.put_along_axis(dist,d[1],d[0],axis=1)
dist /= np.median(np.diag(dist,1))
step = np.arange(len(pts))[None,:]-np.arange(len(pts))[:,None]
pose = (canon[:,[33,263]].mean(1)-[100,40])/8

def sequence(audio, version, weight):
    duration = float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration',
                                              '-of','csv=p=0',audio]))
    n = int(np.ceil(duration*fps))
    # Fortlaufende Kopfbewegung ohne Sprung am Clipende.
    end = len(frames)-1
    motion = end - abs(np.arange(n) % (2*end) - end)
    op,wd,ww,contact = ls.targets(Path(audio).with_suffix(".v3.json"),audio,n,fps,opening,width)
    trans = weight*dist**1.6 + np.where(step==1,0,np.where(step==0,1.15,1.45))
    trans += .25*abs(np.clip(step,-3,3)-1)
    if version in ('v6','v7','v8'):
        # Hohe Einzelspitzen vermeiden, vor Verschlüssen echte Zwischenformen suchen.
        delta = canon[:,ls.MOUTH_RING+ls.INNER]
        travel = np.sqrt(((delta[:,None]-delta[None])**2).sum(3).mean(2))
        trans = .24*dist**2 + .75*np.maximum(dist-1.6,0)**2 + .19*travel**2
        trans += np.where(step==1,0,np.where(step==0,.6,.72))
        if version in ('v7','v8'):
            trans = .18*dist**2 + .65*np.maximum(dist-1.7,0)**2 + .07*travel**2
            trans += np.where(step==1,0,np.where(step==0,.85,.96))
        for t in np.flatnonzero(contact):
            for offset in (-1,1):
                if 0 <= t+offset < n:
                    op[t+offset] *= .48 if version=='v6' else .7
    cost = np.zeros(len(pts))
    back = []
    for k in range(n):
        target = ((opening-op[k])/opening.std())**2 + ww[k]*((width-wd[k])/width.std())**2
        if version in ("v7","v8"): target *= 1.65
        target += .14*((pose-pose[motion[k]])**2).sum(1)
        if contact[k] or op[k] < .005:
            if version == "v8" and contact[k]:
                target[~np.isin(np.arange(len(pts)),closed)] = np.inf
            else:
                target[~np.isin(np.arange(len(pts)),closed)] += 18 if contact[k] else 4
        table = cost[:,None]+trans
        back.append(table.argmin(0))
        cost = table.min(0)+target
    seq = [cost.argmin()]
    for row in back[:0:-1]:
        seq.append(row[seq[-1]])
    return seq[::-1],motion

y,x = np.indices((190,200),dtype='f')
grid = np.dstack((x,y))
def ramp(v):
    u = np.clip(v,0,1)
    return u*u*(3-2*u)

alpha = ramp((1-((x-100)/88)**2-((y-81)/68)**2)*2)*ramp((y-31)/19)
jaw = ramp((y-53)/65)*ramp((187-y)/37)*ramp((98-abs(x-100))/50)
flow = cv.DISOpticalFlow_create(cv.DISOPTICAL_FLOW_PRESET_FAST)

def render(audio,out,version="v8",weight=0):
    seq,motion = sequence(audio,version,weight)
    proc = subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','bgr24',
        '-s','540x960','-r',str(fps),'-i','-','-i',audio,'-c:v','libx264','-preset','veryfast',
        '-crf','15','-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart',out],stdin=subprocess.PIPE)
    shift = ls.smooth_time(canon[seq,152,1]-canon[motion,152,1],(1,3,1)).clip(-9,9).astype("f")
    start = time.perf_counter()
    for k,i in enumerate(seq):
        frame = motion[k]
        coords = grid.copy()
        base = patch[frame]
        if version!='v4':
            for j in seq[max(k-1,0):k]+seq[k+1:k+2]:
                if i!=j:
                    v = flow.calc(gray[i],gray[j],None)
                    coords -= .25*cv.GaussianBlur(v,(9,9),2).clip(-14,14)
            base = cv.remap(base,x,y-jaw*shift[k],cv.INTER_LINEAR)
        donor = cv.remap(patch[i],coords,None,cv.INTER_LINEAR)
        # Nur langsame Helligkeitsunterschiede ausgleichen.
        correction = cv.GaussianBlur(cv.resize(base.astype('f')-donor,(10,10),interpolation=cv.INTER_AREA),(5,5),1)
        donor = donor + cv.resize(correction,(200,190))
        delta = base.astype('f')-patch[frame] + alpha[:,:,None]*(donor-base)
        inv = cv.invertAffineTransform(mat[frame])
        left,top = (inv @ [100,95,1]).astype(int)-135
        inv[:,2] -= [left,top]
        result = frames[frame].copy()
        roi = result[top:top+270,left:left+270]
        roi[:] = np.clip(roi+cv.warpAffine(delta,inv,(270,270)),0,255)
        proc.stdin.write(result.tobytes())
    proc.stdin.close()
    if proc.wait(): raise RuntimeError("FFmpeg-Export fehlgeschlagen")
    print(out,len(seq),round(np.mean(np.diff(seq)==1),2),round(time.perf_counter()-start,2),flush=True)

if __name__ == "__main__":
    if sys.argv[1:2] == ["--voice"]:
        render(sys.argv[2], sys.argv[3])
    else:
        for sentence in ("b","a"):
            for version,weight in [("v4",.48),("v5",.25),("v6",0),("v7",0)]:
                if len(sys.argv)>1 and version not in sys.argv[1:]:
                    continue
                render(f"audio/qwen-de-{sentence}.wav", f"ergebnis/qwen-de-{sentence}-{version}.mp4", version, weight)
