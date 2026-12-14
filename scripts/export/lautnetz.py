"""Nach lautstimmen.ps1 mit der Qwen-venv und -I starten. Nur Gewichte exportieren."""
import json
import sys
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
import torch
from torch import nn

ROOT = Path(__file__).resolve().parents[2]
TRAIN = ROOT / '_tools/lauttraining'
sys.path.insert(0, str(Path(__file__).resolve().parent))
from synchron import spectrum
from align_de import forced

CLASSES = 'XBPMHAEIOUFST'


def labels(marks, n):
    # CTC liefert Schriftzeichen, keine phonetische Transkription.
    seq = []
    prev = '|'
    for i, (t, c) in enumerate(marks):
        nxt = marks[i+1][1] if i+1 < len(marks) else '|'
        if c != '|' and not (c == 'h' and prev != '|'):
            name = next((k for k, g in zip(CLASSES[1:], ['b','p','m','h','a','eä','iy','oö','uü','fvw','szß'])
                         if c in g), 'T')
            if c+nxt == 'ei':
                name = 'A'
            if prev+c == 'ie':
                name = 'I'
            seq.append((t, name))
        prev = c
    times, names = zip(*seq)
    delta = abs(np.arange(n)[:, None]/25 - times)
    return np.where(delta.min(1) > .115, 0, np.array([CLASSES.index(c) for c in names])[delta.argmin(1)])


def collect():
    from transformers import Wav2Vec2ForCTC
    path = ROOT / '_tools/de'
    model = Wav2Vec2ForCTC.from_pretrained(path, weights_only=True).eval().to(device)
    vocab = json.loads((path/'vocab.json').read_text('utf8'))
    files = sorted(TRAIN.glob('*.wav'))
    assert files and len(files) % 64 == 0
    rows = []
    for i in range(0, len(files), 8):
        batch = files[i:i+8]
        signals = []
        for f in batch:
            rate, x = wavfile.read(f)
            wave = resample_poly(x.astype('f')/32768, 16000, rate)
            signals.append(torch.tensor((wave-wave.mean())/wave.std()))
        with torch.inference_mode():
            inp = nn.utils.rnn.pad_sequence(signals, batch_first=True)
            logits = model(inp.to(device)).logits.cpu().numpy()
        for f, signal, scores in zip(batch, signals, logits):
            marks = forced(scores[:(len(signal)-400)//320+1], f.with_suffix('.txt').read_text('utf-8-sig'), vocab)
            rows.append([spectrum(signal.numpy()).round(5).tolist(), marks])
        if i % 32 == 0:
            print(i, flush=True)
    (TRAIN/'aligned.json').write_text(json.dumps(rows), 'utf8')


def train():
    rows = json.loads((TRAIN/'aligned.json').read_text('utf8'))
    examples = json.loads((ROOT/'daten/tondaten.js').read_text('utf8').split('=',1)[1])['examples']
    for key, x in zip('ab', examples):
        marks = json.loads((ROOT/f'audio/qwen-de-{key}.v3.json').read_text('utf8'))['metadata']['ctc']
        rows.append([x, marks])
    torch.manual_seed(42)
    def batch(group):
        xs, ys = [], []
        for x, marks in group:
            ids = np.clip(np.arange(len(x))[:, None]+np.arange(-3, 5), 0, len(x)-1)
            xs.append(((np.array(x)[ids]+5)/4).reshape(len(x), -1))
            ys.append(labels(marks, len(x)))
        return (torch.tensor(np.vstack(xs), dtype=torch.float, device=device),
                torch.tensor(np.concatenate(ys), dtype=torch.long, device=device))

    x, y = batch(rows[:-2])
    net = nn.Sequential(nn.Linear(128, 80), nn.Tanh(), nn.Dropout(.18),
                        nn.Linear(80, 48), nn.Tanh(), nn.Linear(48, len(CLASSES))).to(device)
    opt = torch.optim.AdamW(net.parameters(), lr=.003)
    loss = nn.CrossEntropyLoss(weight=y.bincount().float().pow(-.27))
    for _ in range(26):
        for ids in torch.randperm(len(x), device=device).split(512):
            opt.zero_grad()
            err = loss(net(x[ids]+torch.randn_like(x[ids])*.12 + torch.randn(len(ids), 16, device=device).repeat(1,8)*.16), y[ids])
            err.backward()
            opt.step()
    net.eval()
    test, truth = batch(rows[-2:])
    pred = net(test).argmax(1)
    def report(name, a, b):
        print(name, int((a == b).sum()), '/', len(a), 'contact', int((a.le(3)&a.gt(0)&b.le(3)&b.gt(0)).sum()),
              '/', int((b.le(3)&b.gt(0)).sum()), 'predicted', int((a.le(3)&a.gt(0)).sum()))
    print('Training', len(rows)-2, len(x))
    report('Test', pred, truth)
    report('Zeitversatz', pred.roll(25), truth)
    for i, c in enumerate(CLASSES):
        print(c, int(((pred == i)&(truth == i)).sum()), '/', int((truth == i).sum()), 'predicted', int((pred == i).sum()))
    weights = [p.detach().cpu().numpy().round(6).astype(float).round(6).tolist() for p in net.parameters()]
    model = dict(classes=CLASSES, params=weights)
    (ROOT/'daten/lautdaten.js').write_text('const lautModel='+json.dumps(model,separators=(',',':'))+'\n','utf8')


if __name__ == '__main__':
    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    if not (TRAIN/'aligned.json').exists() or '--collect' in sys.argv:
        collect()
    train()
