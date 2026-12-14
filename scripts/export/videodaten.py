"""Exportiert Bildpositionen und Mundzeiten für den direkten file://-Start."""
import json
import base64
from pathlib import Path
import numpy as np

root = Path(__file__).resolve().parents[2]
p = np.load(root / "_tools/landmarks-8814493.npz")["pts"]
eyes = p[:,263] - p[:,33]
center = p[:,[61,291]].mean(axis=1)
track = np.column_stack((center[:,0], center[:,1]-60,
                         np.arctan2(eyes[:,1],eyes[:,0])+.031,
                         np.linalg.norm(eyes,axis=1)/140))
# Wangen, Kinn, Kieferwinkel, Brauen, Oberlider, innere Lippen
points = p[:, [205,425,152,172,397,105,334,159,386,13,14]].copy()
points[:,:,1] -= 60
# Wie folgen Kinn und Wangen einer Änderung von Öffnung und Breite?
# Nur Differenzen aus kurzen Abschnitten, um Kopfdrift zu reduzieren.
profile = np.array(json.loads((root/'daten/lippenprofil.js').read_text('utf8').split('=',1)[1]))
axis = eyes.astype(float)/140
rot = np.stack([axis, np.stack([-axis[:, 1], axis[:, 0]], 1)], 2)
q = (p-p[:,2:3]) @ rot / (axis**2).sum(1)[:,None,None]
gap = profile[:,[33,39,43,43,47,53]].mean(1)
series = np.column_stack((gap, q[:,291,0]-q[:,61,0], q[:,152,1], q[:,[205,425],1].mean(1)))


def steps(part):
    return np.vstack([part[k:]-part[:-k] for k in (1,2,3,4)])


def fit(part):
    diff = steps(part)
    x = diff[:,:2]
    return np.linalg.solve(x.T@x + np.eye(2)*10, x.T@diff[:,2:])


split = len(p)*4//5
test = steps(series[split:])
for label, coeff in [('old', np.array([[.48,0.],[0.,0.]])), ('fit', fit(series[:split]))]:
    print(label, 'MAE chin/cheek', abs(test[:,:2]@coeff-test[:,2:]).mean(0).round(3))
print('fit all', fit(series))
samples = []
for key in 'ab':
    base = 'audio/qwen-de-'+key
    data = json.loads((root/(base+'.v3.json')).read_text(encoding='utf8'))
    samples.append(dict(marks=[[round(t,4),c] for t,c in data['metadata']['ctc']],text=data['metadata']['text'],bursts=[[round(t,3),v] for t,v in data['metadata']['ctc'] if v in ('p','b')],
                        src='data:audio/wav;base64,'+base64.b64encode((root/(base+'.wav')).read_bytes()).decode(),
                        cues=[[c['start'],c['value']] for c in data['mouthCues']]))
# Bei erneutem Export die beiden aufgenommenen Sprachproben erhalten.
output = root/'daten/videodaten.js'
pose = json.loads((root/'_tools/pose.json').read_text())
probes = [root/f'_tools/probe{i}.json' for i in range(2)]
if all(p.exists() for p in probes):
    pose['probes'] = [json.loads(p.read_text()) for p in probes]
else:
    pose['probes'] = json.loads(output.read_text('utf8').split('const poseData=',1)[1])['probes']
output.write_text('const tracking='+json.dumps(track.astype(float).round(4).tolist())+
    '\nconst anchorsByFrame='+json.dumps(points.astype(float).round(1).tolist())+
    '\nconst tissueModel='+json.dumps(fit(series).round(5).tolist())+
    '\nconst samples='+json.dumps(samples,ensure_ascii=False) +
    '\nconst poseData='+json.dumps(pose,separators=(',',':'))+'\n',encoding='utf8')
