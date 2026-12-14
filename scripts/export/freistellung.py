"""Mundmasken und Montageprobe. Mit lokaler venv -I ausführen."""
from pathlib import Path
import cv2 as cv
import numpy as np

root = Path(__file__).resolve().parents[2]
cache = root / '_tools'
points = np.load(cache/'landmarks-8814493.npz')['pts']
cap = cv.VideoCapture(str(root/'quelle/pexels-8814493.mp4'))
inner = [78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95]
outer = [61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146]
def polygon(p, ids):
    return cv.fillPoly(np.zeros((64,128),np.uint8),[np.rint(p[ids]).astype(np.int32)],1)

def segment(a,p):
    lip = polygon(p,outer)
    inside = polygon(p,inner)
    b,g,r = cv.split(a.astype('float32'))
    mask = cv.dilate(inside,np.ones((7,5),np.uint8))
    # Nur zusammenhängende Flächen mit hellem Kern im Mund.
    lab = cv.cvtColor(a,cv.COLOR_BGR2LAB)[:,:,1]
    candidate = ((lab<=144)&(g>75)&(mask>0)&(lip>0)).astype(np.uint8)
    n,labels = cv.connectedComponents(candidate)
    seeds = (g>120)&(lab<140)&(inside>0)
    teeth = np.zeros_like(inside)
    for k in range(1,n):
        if np.count_nonzero(seeds & (labels==k))>=4:
            teeth[labels==k]=1
    return lip,inside,teeth

def feather(m,a):
    # Lokaler linearer Filter mit Helligkeit als Führung.
    l = cv.cvtColor(a,cv.COLOR_BGR2GRAY).astype('float32')
    avg = lambda v: cv.blur(v,(5,5))
    slope = (avg(l*m)-avg(l)*avg(m))/(avg(l*l)-avg(l)**2+15**2)
    soft = avg(slope)*l+avg(avg(m)-slope*avg(l))
    return np.clip(soft,0,1)
def tile(a,label):
    t = cv.resize(a[8:56,10:118],(324,144),interpolation=cv.INTER_LINEAR)
    t = cv.copyMakeBorder(t,24,0,0,0,cv.BORDER_CONSTANT,value=(32,26,24))
    cv.putText(t,label,(9,17),cv.FONT_HERSHEY_SIMPLEX,.49,(238,238,238),1,cv.LINE_AA)
    return t

rows=[]
montage=[]
metrics=[]
counts=[]
for i,p in enumerate(points):
    ok,frame=cap.read()
    assert ok
    x,y=np.rint(p[[61,291]].mean(0)).astype(int)
    a=frame[y-32:y+32,x-64:x+64].copy()
    lip,inside,m=segment(a,p-[x-64,y-32])
    counts.append(m.sum())
    # Kontrollierte Kantenprobe: 2x2 Originalpixel ergeben eine bekannte
    # Teildeckung. Jede Methode erhält dieselbe binäre, kleinere Maske.
    if m.sum()>100:
        shrink=lambda z: cv.resize(z,(64,32),interpolation=cv.INTER_AREA)
        ref=shrink(m.astype('float32'))
        hard=(ref>=.5).astype('float32')
        band=cv.morphologyEx(hard,cv.MORPH_GRADIENT,np.ones((3,3),np.uint8))>0
        variants=[hard,cv.GaussianBlur(hard,(5,5),.55),cv.GaussianBlur(hard,(9,9),1.3),feather(hard,shrink(a))]
        metrics.append([np.abs(v-ref)[band].mean() for v in variants])
    if i not in [105,154,254,295,302,303,304]: continue
    tint=a.copy()
    tint[lip>0]=(130,45,230)
    tint[inside>0]=(48,33,45)
    tint[m>0]=(210,200,10)
    rows.append(np.hstack([tile(a,str(i)),tile(cv.addWeighted(a,.45,tint,.55,0),'Maske')]))
    if m.sum()<100: continue
    # Oberlippe 3 px vor die Zähne ziehen, Zahntextur bleibt ortsfest.
    ygrid,xgrid=np.indices(m.shape,dtype=np.float32)
    border=np.interp(np.arange(128),p[inner[:11],0]-x+64,p[inner[:11],1]-y+32)
    for j in np.where(m.any(0))[0]:
        first=m[:,j].argmax()
        if first<border[j]+5: border[j]=first
    top=(ygrid<border).astype('float32')
    strength=np.clip((xgrid-23)/16,0,1)*np.clip((105-xgrid)/16,0,1)
    shift=3*strength*np.clip((ygrid-9)/12,0,1)
    def warp(v):
        return cv.remap(v,xgrid,ygrid-shift,cv.INTER_LINEAR)
    # Farbrand der Vordergrundebene fortsetzen, sonst scheinen die
    # verschobenen Zähne in der weichen Zone doppelt durch.
    edge=np.maximum(0,np.ceil(border).astype(int)-1)
    fg=warp(a[np.minimum(ygrid.astype(int),edge),xgrid.astype(int)])
    masks=[top,cv.GaussianBlur(top,(5,5),.65),cv.GaussianBlur(top,(11,11),1.6),feather(top,a)]
    tiles=[tile(a,f'Original {i}')]
    for name,v in zip(['Hart','Gauss 0.65 px','Gauss 1.6 px','Helligkeitsgefuehrt'],masks):
        alpha=warp(v)[:,:,None]
        out=np.rint(alpha*fg+(1-alpha)*a).astype(np.uint8)
        tiles.append(tile(out,name))
    # Nachbarspalten stabilisieren die Kontur vor der Subpixel-Abtastung.
    smooth=cv.GaussianBlur(border[None,:],(13,1),2)[0]
    alpha=np.clip(.5+(smooth-ygrid+shift-.5)/2,0,1)[:,:,None]
    tiles.append(tile(np.rint(alpha*fg+(1-alpha)*a).astype(np.uint8),'Glatte Kontur'))
    montage.append(np.hstack(tiles))
cap.release()
print('Zahnmaske leer:',counts.count(0),'von',len(counts))
print('Teilabdeckung',len(metrics),np.mean(metrics,axis=0))
for name,grid in [('mundmasken',rows),('lippenkante',montage)]:
    assert cv.imwrite(str(root/'ergebnis/vergleich'/(name+'.png')),np.vstack(grid))

