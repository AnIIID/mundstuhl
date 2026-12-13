"""Exportiert Bildpositionen und Mundzeiten für den direkten file://-Start."""
import json
from pathlib import Path
import numpy as np

root = Path(__file__).parent
p = np.load(root / "_tools/landmarks-8814493.npz")["pts"]
eyes = p[:,263] - p[:,33]
center = p[:,[61,291]].mean(axis=1)
track = np.column_stack((center[:,0], center[:,1]-60,
                         np.arctan2(eyes[:,1],eyes[:,0])+.031,
                         np.linalg.norm(eyes,axis=1)/140))
samples = []
for key in 'ab':
    base = 'audio/qwen-de-'+key
    data = json.loads((root/(base+'.v3.json')).read_text(encoding='utf8'))
    samples.append(dict(text=data['metadata']['text'],src=base+'.wav',
                        cues=[[c['start'],c['value']] for c in data['mouthCues']]))
(root/'videodaten.js').write_text('const tracking='+json.dumps(track.astype(float).round(4).tolist())+
    '\nconst samples='+json.dumps(samples,ensure_ascii=False)+'\n',encoding='utf8')
