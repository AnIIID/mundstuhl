"""Nach tests/nora.mjs vom Projektstamm mit der lokalen venv und -I starten."""
import sys
import cv2 as cv
import numpy as np
sys.path.insert(0,'scripts')
from lipsync_test import landmarks
def align(p):
 z=p[:,[33,263,133,362,168,6]]@[1,1j]
 for f,v in zip(p,z):
  a,b=np.linalg.lstsq(np.c_[v,np.ones_like(v)],ref,rcond=None)[0]
  q=(f@[1,1j])*a+b
  f[:]=np.c_[q.real,q.imag]
 return p
p=landmarks('ergebnis/morgen-nora-kontakt.mp4',None)[0]
ref=p[0,[33,263,133,362,168,6]]@[1,1j]
align(p)
frames=[cv.imread('_tools/noracheck/%d.png'%i) for i in [0,*range(155,206)]]
out=cv.VideoWriter('_tools/noracheck.avi',cv.VideoWriter_fourcc(*'MJPG'),25,(512,512))
for f in frames:out.write(f)
out.release()
q=align(landmarks('_tools/noracheck.avi',None)[0])[1:]
for ids in [[13,14,61,291,0,17],[50,280,187,411],[152,175,149,378]]:
 for v in [p[:1],q]:
  err=np.linalg.norm((v-p[155:])[:,ids],axis=2)
  print(ids,'neutral' if len(v)==1 else 'browser',np.mean(err),np.percentile(err,90))
  if len(v)==1:
   baseline=err.mean()
  else:
   assert err.mean()<baseline
cv.imwrite('_tools/detail-nora.png',np.vstack([np.hstack([frames[i-154][290:450,150:360] for i in row]) for row in [[185,190,192,193],[194,195,196,197],[198,199,200,201]]]))
