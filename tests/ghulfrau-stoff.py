"""Formtreue von Nähten im gerenderten Vergleich. Verschiebung gegen Bild 0."""
from pathlib import Path
import cv2
import numpy as np
import sys

AREAS = {
 'Flicken': (14,1020,158,1155), 'Kragen L': (304,897,424,1012),
 'Kragen R': (730,918,825,1012), 'Reissverschluss': (565,1070,619,1185),
 'Nummer': (756,1122,927,1260), 'Arm R': (994,1065,1070,1203)
}

def evaluate(name):
    cap = cv2.VideoCapture(str(Path('ergebnis/vergleich') / ('ghulfrau-stoff-'+name+'.mp4')))
    tracks = []
    while True:
        ok, pic = cap.read()
        if not ok:
            break
        img = cv2.cvtColor(pic[850:],cv2.COLOR_BGR2GRAY)
        if not tracks:
            first = img
            pts = []
            for x,y,u,v in AREAS.values():
                q=cv2.goodFeaturesToTrack(first[y-850:v-850,x:u],18,.02,8)
                pts.append(q.reshape(-1,2)+np.float32([x,y-850]))
            origin = np.concatenate(pts)
        moved,valid,_=cv2.calcOpticalFlowPyrLK(first,img,origin,None,winSize=(23,23),maxLevel=2)
        assert valid.all()
        tracks.append(moved)
    cap.release()
    assert len(tracks)>100
    print(name,len(tracks))
    for label,group in zip(AREAS,np.split(np.array(tracks),np.cumsum(list(map(len,pts)))[:-1],axis=1)):
        i,j=np.triu_indices(group.shape[1],1)
        dist=np.linalg.norm(group[:,i]-group[:,j],axis=2)
        drift=np.abs(dist-dist[0])
        center=group.mean(axis=1)
        print(label,'p95/max',round(float(np.percentile(drift,95)),2),round(float(drift.max()),2),
              'hub',round(float(np.ptp(center[:,1])),2),'schritt',round(float(np.linalg.norm(np.diff(center,axis=0),axis=1).max()),2))
for version in sys.argv[1:] or ['vorher','neu']:
    evaluate(version)
