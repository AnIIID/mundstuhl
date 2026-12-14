"""GRID S1 (englisch), lokal nur im ignorierten Cache. Mit der Projekt-venv und -I starten."""
import json
import subprocess
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / '_tools/grid'
REPO = 'wissemkarous/lipreading'
REV = '47cb2c164c2403aad27d7c6fcb349087647b613f'
sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(ROOT / 'scripts'))


def collect():
    from lipsync_test import landmarks
    from bewegung import extract
    CACHE.mkdir(exist_ok=True)
    with urllib.request.urlopen(f'https://huggingface.co/api/datasets/{REPO}/revision/{REV}', timeout=30) as res:
        files = sorted(i['rfilename'] for i in json.load(res)['siblings']
                       if i['rfilename'].startswith('Data/data/s1/') and i['rfilename'].endswith('.mpg'))
    assert len(files) == 1000
    paths = [files[i] for i in np.random.default_rng(43).permutation(len(files))[:100]]

    def download(name):
        video = CACHE / Path(name).name
        if not video.exists():
            url = f'https://huggingface.co/datasets/{REPO}/resolve/{REV}/{name}'
            subprocess.run(['curl.exe', '-fsSL', '--retry', '3', '--max-time', '60', url,
                            '-o', video.with_suffix('.tmp')], check=True)
            video.with_suffix('.tmp').replace(video)
        return video

    faces, waves, names = [], [], []
    with ThreadPoolExecutor(4) as pool:
        for i, video in enumerate(pool.map(download, paths)):
            try:
                points, _ = landmarks(video, video.with_suffix('.npz'))
            except IndexError:
                print('No continuous face', video.name, flush=True)
                continue
            if len(points) != 75:
                continue
            names.append(video.name)
            faces.append(extract(points.astype(float))[3])
            waves.append(decode(video))
            if i % 10 == 0:
                print(i, video.name, len(waves[-1]), flush=True)
    np.savez(CACHE/'sync.npz', names=names, faces=faces,
             pcm=[np.pad(a, (0, 48000-len(a))) for a in waves])


def decode(file):
    raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(file), '-ac', '1',
                                   '-ar', '16000', '-f', 'f32le', '-'])
    return np.frombuffer(raw, '<f4')


# Zwei überlappende Hann-Fenster pro Bild. Bandgrenzen in FFT-Bins.
EDGES = [2, 5, 8, 11, 15, 20, 26, 34, 43, 55, 70, 90, 116, 150, 195, 257]
OFFSETS = np.arange(-3, 6)
CHANNELS = [0, 1, 4, 5]


def spectrum(wave):
    n = (len(wave)+639)//640
    audio = np.pad(wave.astype(float), (96, n*640-len(wave)+96))
    windows = np.lib.stride_tricks.sliding_window_view(audio, 512)[::320]
    power = abs(np.fft.rfft(windows * np.hanning(512)))**2
    power = power.reshape(n, 2, -1).sum(1)
    bands = [power[:, a:b].sum(1) for a, b in zip(EDGES, EDGES[1:])]
    values = np.column_stack([power[:, 2:].sum(1), *bands])
    peak = np.sort(values, axis=0)[int(.95*n)].clip(1e-8)
    return np.log(np.clip(values/peak, 1e-5, 10))


def train():
    from bewegung import fit
    data = np.load(CACHE/'sync.npz')
    faces = data['faces'][:, :, CHANNELS]
    # Ganze Aufnahmen trennen, auch beim Zugriff auf den zeitlichen Kontext.
    split = len(faces)*4//5
    features = np.stack([spectrum(wave) for wave in data['pcm']])
    def rows(a):
        return a.reshape(-1, a.shape[-1])

    mean = rows(features[:split]).mean(0)
    std = rows(features[:split]).std(0)
    def contexts(feat):
        idx = np.clip(np.arange(len(feat))[:, None]+OFFSETS, 0, len(feat)-1)
        return ((feat-mean)/std)[idx].reshape(len(feat), -1)

    x = np.vstack(list(map(contexts, features[:split])))
    test = np.vstack(list(map(contexts, features[split:])))
    y, truth = rows(faces[:split]), rows(faces[split:])
    mu, sigma = y.mean(0), y.std(0)
    z = (y-mu)/sigma
    print('Training / test', split, len(faces)-split, 'clips', len(y), len(truth), 'frames')
    print('Mean/std', mu, sigma)

    def evaluate(label, prediction):
        pred = prediction*sigma+mu
        err = abs(pred-truth)
        corr = np.corrcoef(pred[:, 0], truth[:, 0])[0, 1]
        print(label, 'MAE gap width chin cheek', err.mean(0).round(3),
              'gap r', round(float(corr), 3), 'active gap MAE', round(float(err[truth[:,0]>3,0].mean()), 3))

    for name, a, b in [('level', x[:, ::16], test[:, ::16]), ('linear', x, test)]:
        evaluate(name, b @ np.linalg.solve(a.T@a + 30*np.eye(a.shape[1]), a.T@z))
    for mode in ['fixed', 'search']:
        w, bias, out, offset, mask, swaps = fit(x, z, mode, hidden=48, arms=16,
                                               stride=len(mean), decay=.0006, steps=260)
        evaluate(mode, np.tanh(test@w+bias)@out+offset)
    evaluate('swapped audio', np.tanh(np.roll(test,75,axis=0)@w+bias)@out+offset)
    idx = np.array([np.flatnonzero(col) for col in mask.T])
    weights = np.take_along_axis(w.T, idx, 1)
    print('swaps', swaps, 'trainable', weights.size+bias.size+out.size+offset.size)
    params = dict(mean=mean, std=std, arms=idx, weights=weights, bias=bias, out=out,
                  offset=offset, times=OFFSETS)
    model = {k: v.round(7).tolist() for k,v in params.items()}
    model['edges'] = EDGES
    # Lokaler Dateistart erlaubt kein fetch() der WAVs. Nur die Bandenergien
    # vorbereiten, dieselbe Inferenz für geladene und eingebaute Dateien verwenden.
    model['examples'] = []
    for key in 'ab':
        feat = spectrum(decode(ROOT / f'audio/qwen-de-{key}.wav'))
        model['examples'].append(feat.round(5).tolist())
        result = np.tanh(contexts(feat)@w+bias)@out+offset
        print(key, np.percentile(result, [5,50,95], axis=0).round(2))
        np.savetxt(ROOT / f'_tools/pred-{key}.txt', result)
    (ROOT / 'daten/tondaten.js').write_text('const soundModel=' + json.dumps(model, separators=(',', ':')) + '\n',
                                       encoding='utf8')


if __name__ == '__main__':
    if '--collect' in sys.argv:
        collect()
    train()
