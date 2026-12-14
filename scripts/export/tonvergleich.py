"""Prüft die exportierten Videos und erstellt Bildfolgen um die stärksten Änderungen."""
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
pts = np.load(ROOT/'_tools/landmarks-8814493.npz')['pts']
sheet = np.full((4*245, 6*226, 3), (24,22,20), np.uint8)

for row, key in enumerate('ab'):
    for version, mode in enumerate(['bewegung','tonnetz']):
        cap = cv2.VideoCapture(str(ROOT / f'ergebnis/vergleich/{mode}-{key}.mp4'))
        faces, lips = [], []
        while True:
            ok, frame = cap.read()
            if not ok:
                break
            p = pts[len(faces)]
            x, y = np.round(p[2]).astype(int) - [0,60]
            faces.append(frame[y-110:y+110,x-110:x+110])
            axis = (p[263]-p[33])/140
            mat = np.array([axis, [-axis[1],axis[0]]]).T
            lips.append(cv2.warpAffine(frame, np.column_stack([mat, [x,y]-mat@[55,-12]]),
                                       (110,46), flags=cv2.WARP_INVERSE_MAP | cv2.INTER_LINEAR))
        cap.release()
        assert len(faces) == (206 if key=='a' else 198)
        diff = abs(np.diff(np.array(lips, float), axis=0)).mean((1,2,3))
        print(mode,key,len(faces),'MAD 50/95/max',np.percentile(diff,[50,95,100]).round(2),
              'worst', np.argsort(diff)[-4:]+1)
        for col,k in enumerate(range(40 if key=='a' else 183,46 if key=='a' else 189)):
            x,y = col*226+3,(2*row+version)*245
            sheet[y+24:y+244,x:x+220] = faces[k]
            label = f"{key.upper()}  {['Bisher','Tonnetz'][version]}   {k/25:.2f} s".replace('.',',')
            cv2.putText(sheet, label, (x+3,y+17), cv2.FONT_HERSHEY_SIMPLEX, .49,
                        (151,237,197) if version else (230,230,230), 1, cv2.LINE_AA)
cv2.imwrite(str(ROOT/'ergebnis/vergleich/tonvergleich.png'), sheet)
