"""Zwei Serena-Takes aus _tools und LatentSync-Vorlage lehrer/morgen.mp4 auswerten."""
import base64
import json
from pathlib import Path
import numpy as np
from scipy.interpolate import RBFInterpolator
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from lipsync_test import landmarks, MOUTH_RING, INNER

root = Path(__file__).resolve().parents[1]
tools = root / '_tools'
lex = {
    'guten':'ɡ uː t ə n', 'morgen':'m ɔ ʁ ɡ ə n', 'heute':'h ɔʏ - t ə',
    'probieren':'p ʁ o b iː - ɐ - n', 'wir':'v iː ɐ', 'was':'v a s',
    'neues':'n ɔʏ - ə s', 'aus':'aʊ - s'
}

def take(name):
    data = json.loads((tools / (name+'.v3.json')).read_text('utf8'))
    text, marks = data['metadata']['text'], data['metadata']['ctc']
    letters = iter((t,c) for t,c in marks if c!='|')
    phones = []
    for word in text.lower().rstrip('.').split():
        for char, sound in zip(word.rstrip(','),lex[word.rstrip(',')].split(),strict=True):
            t,c = next(letters)
            assert c == char
            if sound!='-':
                phones.append((t,sound,word))
    assert next(letters,None) is None
    pairs = []
    for (a,x,w),(b,y,v) in zip(phones,phones[1:]):
        if b-a>.32 or w.endswith(',') and w!=v:
            continue
        pairs.append([a,b,x+' → '+y,w if w==v else w+' · '+v])
    return dict(text=text,marks=marks,pairs=pairs,
                cues=[[c['start'],c['value']] for c in data['mouthCues']],
                wav=base64.b64encode((tools/(name+'.wav')).read_bytes()).decode())

def normalize(p):
    z = p[:,:,0]+1j*p[:,:,1]
    z = 140*(z-z[:,[168]])/(z[:,[263]]-z[:,[33]])
    return np.stack([z.real,z.imag],axis=2).astype(float)

def measure():
    p = normalize(landmarks(str(root/'lehrer/morgen.mp4'),None)[0])
    q = normalize(np.load(tools/'landmarks-8814493.npz')['pts'][:len(p)])
    delta = p-q
    lips = MOUTH_RING+INNER
    fixed = [10,33,263,168,234,454,2]
    control = [13,14,61,291,0,17,152,205,425,81,311,178,402,172,397,37,267,84,314]
    for n in (6,9,13,15,19):
        ids = fixed+control[:n]
        errors = []
        for face,d in zip(q,delta):
            fit = RBFInterpolator(face[ids],np.vstack([np.zeros((len(fixed),2)),d[control[:n]]]))
            errors.append(np.linalg.norm(d-fit(face),axis=1))
        err = np.array(errors)
        print(n,'controls, p90 px face / free lips / chin-cheeks',
              [round(float(np.percentile(e,90)),2) for e in
               (err,err[:,sorted(set(lips)-set(ids))],err[:,[149,379,50,280,187,411]])])
    def dist(i,j):
        return np.linalg.norm(p[:,i]-p[:,j],axis=1)
    return np.stack([dist(13,14),dist(61,291)],axis=1).round(2).tolist()

a,b = map(take,['morgen','transfer'])
a['curve'] = measure()
for data in [a,b]:
    keys = {x[2] for x in data['pairs']}
    print(len(data['pairs']),len(keys),keys-{x[2] for x in a['pairs']})
print(len(a['curve']),a['curve'][38:49])
# Bestehendes Diagnosepaket bleibt unter derselben URL im laufenden Studio verfügbar.
path = root/'daten/lautabgleich.js'
prefix = path.read_text('utf8').split('\nconst paarTest=')[0].rstrip()
path.write_text(prefix+'\nconst paarTest='+json.dumps([a,b],ensure_ascii=False,separators=(',',':'))+'\n','utf8')
