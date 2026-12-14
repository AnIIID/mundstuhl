"""Einmalig je Clip mit der lokalen venv und -I ausführen. Zeitbasis 25 Hz."""
from pathlib import Path
import base64, json
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
HISTORY, HIDDEN, ARMS = 4, 16, 8


def extract(p=None):
    if p is None:
        p = np.load(ROOT / '_tools/landmarks-8814493.npz')['pts'].astype(float)
    axis = (p[:, 263] - p[:, 33]) / 140
    rot = np.stack([axis, np.stack([-axis[:, 1], axis[:, 0]], 1)], 2)
    q = (p - p[:, 2:3]) @ rot / (axis**2).sum(1)[:, None, None]
    # Beide Seiten koppeln, damit eine Kopfwendung nicht als Lächeln zählt.
    y = q[:, :, 1]
    features = np.column_stack([
        np.maximum(0, y[:, 14] - y[:, 13]), q[:, 291, 0] - q[:, 61, 0],
        y[:, 13], (y[:, 61] + y[:, 291]) / 2, y[:, 152],
        (y[:, 205] + y[:, 425]) / 2, (y[:, 172] + y[:, 397]) / 2,
        y[:, 17]
    ])
    return p, rot, q, features.round(3)


def fit(x, dy, mode, hidden=HIDDEN, arms=ARMS, stride=None, decay=.02, steps=160):
    rng = np.random.default_rng(42)
    size = dy.shape[1]
    # Jeder Kontakt liest ein Merkmal zu einem der vier Zeitpunkte.
    mask = np.zeros((x.shape[1], hidden), bool)
    for i in range(hidden):
        mask[rng.choice(len(mask), arms, replace=False), i] = True
    if mode == 'dense':
        mask[:] = True
    w = rng.normal(0, .18, mask.shape) * mask
    b = np.zeros(hidden)
    v = rng.normal(0, .045, (hidden, size))
    c = np.zeros(size)
    params = [w, b, v, c]
    m, s = [[np.zeros_like(p) for p in params] for _ in range(2)]
    swaps = 0
    stride = stride or size
    for step in range(1, steps+1):
        h = np.tanh(x @ w + b)
        err = (h @ v + c - dy) / len(x)
        dz = (err @ v.T) * (1 - h*h)
        contact = x.T @ dz
        grads = [contact*mask + decay*w, dz.sum(0), h.T @ err + decay*v, err.sum(0)]
        for j, (param, grad) in enumerate(zip(params, grads)):
            m[j] = .9*m[j] + .1*grad
            s[j] = .999*s[j] + .001*grad**2
            param -= .012 * (m[j]/(1-.9**step)) / (np.sqrt(s[j]/(1-.999**step)) + 1e-8)
        if mode == 'search' and step % 20 == 0 and step <= 100:
            for i in range(hidden):
                active = np.flatnonzero(mask[:, i])
                weak = active[np.argmin(abs(w[active, i]))]
                # Freie Nachbarn in der Zeit bevorzugen. Auswahl nur mit Trainingsfehler.
                near = np.roll(mask[:, i], stride) | np.roll(mask[:, i], -stride)
                near[:stride] = mask[stride:2*stride, i]
                near[-stride:] = mask[-2*stride:-stride, i]
                scores = np.where(mask[:, i], -1, abs(contact[:, i])*(1+.5*near))
                new = scores.argmax()
                mask[weak, i], mask[new, i] = False, True
                w[weak, i] = m[0][weak, i] = s[0][weak, i] = 0
                swaps += 1
    return w, b, v, c, mask, swaps


def samples(f, idx):
    return np.hstack([f[idx-1]] + [f[idx-i] - f[idx-i-1] for i in range(1, HISTORY)])


def train(f, train_ids, test_ids=None, verbose=True):
    rows = np.unique(train_ids[:, None] - np.arange(HISTORY+1))
    mean, std = f[rows].mean(0), f[rows].std(0)
    z = (f - mean) / std
    x = samples(z, train_ids)
    dy = z[train_ids] - z[train_ids-1]
    ridge = np.linalg.solve(x.T @ x + 5*np.eye(x.shape[1]), x.T @ dy)
    if test_ids is not None:
        xt = samples(z, test_ids)
        last = f[test_ids-1]
        errors = {}

        def report(name, prediction):
            error = abs(f[test_ids] - prediction)
            errors[name] = error
            if verbose:
                print(name, 'MAE total, gap, width, chin, cheek:', np.round(
                    [error.mean(), *error.mean(0)[[0, 1, 4, 5]]], 3))

        report('hold', last)
        distances = ((xt[:, None] - x)**2).mean(2)
        report('5-NN', last + dy[distances.argsort()[:, :5]].mean(1)*std)
        report('ridge', last + (xt @ ridge)*std)
        for mode in ['fixed', 'dense', 'search']:
            w, b, v, c, _, _ = fit(x, dy, mode)
            report(mode, last + (np.tanh(xt @ w + b) @ v + c)*std)
        return errors
    w, b, v, c, mask, swaps = fit(x, dy, 'search')
    idx = np.array([np.flatnonzero(col) for col in mask.T])
    weights = np.take_along_axis(w.T, idx, 1)
    model = dict(linear=ridge, mean=mean, std=std, arms=idx, weights=weights, bias=b, out=v, offset=c)
    print('contacts changed', swaps, 'trainable', weights.size+b.size+v.size+c.size)
    return {k: a.round(7).tolist() for k, a in model.items()}


def export(p, rot, q, features, model):
    # Eine durchgehende fotografische Oberfläche von Wange zu Wange bis unter das Kinn.
    cap = cv2.VideoCapture(str(ROOT / 'quelle/pexels-8814493.mp4'))
    sheet = np.zeros((20*160, 16*224, 3), np.uint8)
    for i, transform in enumerate(rot):
        ok, image = cap.read()
        assert ok
        mat = np.column_stack([transform, p[i, 2] - transform @ [112, 36]])
        x, y = i%16*224, i//16*160
        sheet[y:y+160, x:x+224] = cv2.warpAffine(
            image, mat, (224, 160), flags=cv2.WARP_INVERSE_MAP | cv2.INTER_CUBIC)
    cap.release()
    # Eingebettet für WebGL und unverfälschte Pixelmessungen beim lokalen Start.
    ok, webp = cv2.imencode('.webp', sheet, [cv2.IMWRITE_WEBP_QUALITY, 96])
    assert ok
    texture = 'data:image/webp;base64,' + base64.b64encode(webp).decode('ascii')
    ids = [61, 291, 13, 14, 152, 205, 425, 172, 397, 17, 0, 50, 280, 2]
    # Der geometrische Abstand allein erkennt keine wechselnden Zahnkanten.
    # Helligkeitsunterschiede im registrierten Gesicht als paarweise Übergangskosten.
    grey = cv2.cvtColor(sheet, cv2.COLOR_BGR2GRAY)
    tiles = grey.reshape(20, 160, 16, 224).transpose(0, 2, 1, 3).reshape(-1, 160, 224)[:len(p)]
    details = np.array([cv2.resize(t[38:110, 40:184], (48, 24),
                                   interpolation=cv2.INTER_AREA).ravel() for t in tiles], float)
    gram = details @ details.T / details.shape[1]
    rms = np.sqrt(np.maximum(0, gram.diagonal()[:, None] + gram.diagonal() - 2*gram))
    print('RMS p50/p90/p99 successive, all', np.percentile(rms.diagonal(1), [50, 90, 99]),
          np.percentile(rms, [50, 90, 99]))
    costs = base64.b64encode(np.clip(np.round(6*rms), 0, 255).astype('uint8')).decode('ascii')
    data = dict(costs=costs, texture=texture, model=model, features=features.tolist(), points=q[:, ids].round(2).tolist(),
                yaw=q[:, [33, 263], 0].mean(1).round(2).tolist())
    (ROOT / 'daten/bewegungsdaten.js').write_text(
        'const motionData=' + json.dumps(data, separators=(',', ':')) + '\n', encoding='utf8')


if __name__ == '__main__':
    p, rot, q, f = extract()
    indices = np.arange(HISTORY, len(f))
    distance = abs(indices[:, None] - [54, 154, 254]).min(1)
    train_ids, test_ids = indices[distance > 21], indices[distance <= 12]
    print('train/test', len(train_ids), len(test_ids))
    train(f, train_ids, test_ids)
    # Jeder Zielzeitpunkt einmal im Test. Auch seine Vorgeschichte bleibt außerhalb
    # des Trainings. Die Eingabe beim Test sind die vier echten Vorgänger.
    folds = []
    for block in np.array_split(indices, 6):
        base = indices[(indices < block[0]-HISTORY) | (indices > block[-1]+HISTORY)]
        folds.append(train(f, base, block, verbose=False))
    for mode in folds[0]:
        errors = np.vstack([fold[mode] for fold in folds])
        print('6 blocks', mode, np.round(errors.mean(), 4), np.round(errors.mean(0), 3))
    export(p, rot, q, f, train(f, indices))
