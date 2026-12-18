"""Build the local Diego take from the GNM comparison, without another prediction."""
import base64
import csv
import io
import json
from pathlib import Path
import subprocess
import wave

from gnm.shape import gnm_numpy
from gnm.shape.conversion.openxr import openxr_conversion
import numpy as np

BASE = Path('_tools/gnm')
SOURCE = Path('ergebnis/vergleich/diego-gnm-v1')
MAPPER = BASE / 'cache/mappers/openxr/http/v4_0/tflite/gnm_head_pca_to_openxr'


def ffmpeg(*args):
    return subprocess.check_output(['ffmpeg', '-v', 'error', '-nostdin', *args, 'pipe:1'])


def main():
    expr = np.load(BASE / 'diego-expressions.npy')
    with SOURCE.with_suffix('.csv').open() as f:
        rows = list(csv.DictReader(f))
    ms = np.array([int(float(r['ms'])) for r in rows])
    if (expr.shape != (60, 383) or len(ms) != 60 or not np.isfinite(expr).all()
            or not np.isin(np.diff(ms), [33, 34]).all()):
        raise ValueError('Expected 60 consecutive Diego frames at 30000/1001 Hz')

    # Use the same named channels as the single-frame comparison.
    names = json.loads((MAPPER / 'metadata.json').read_text('utf8'))['output_expression_names']
    mapper = openxr_conversion.OpenXRConversion(gnm_numpy.GNMMajorVersion.V4, model_path=str(MAPPER))
    xr = mapper.pca_to_openxr(expr)

    def channel(key, sides=('l', 'r')):
        return xr[:, [names.index(key + '_' + side) for side in sides]].mean(axis=1)

    signals = {
        'jaw': xr[:, names.index('jaw_drop')],
        'pucker': channel('lip_pucker'),
        'funnel': channel('lip_funneler', ('lb', 'lt', 'rb', 'rt')),
        'stretch': channel('lip_stretcher'),
        'corner': channel('lip_corner_puller') - channel('lip_corner_depressor'),
        'blink': channel('eyes_closed'),
        'brow': channel('inner_brow_raiser') - channel('brow_lowerer'),
    }
    for key, column in [('jaw', 'gmr_jaw_drop'), ('pucker', 'gmr_lip_pucker')]:
        np.testing.assert_allclose(signals[key], [float(r[column]) for r in rows], atol=6e-6, rtol=0)
    frames = [dict(ms=int(ms[i]), glr=float(row['glr_gap_px']), mp=float(row['mp_gap_px']),
                   **{key: round(float(values[i]), 6) for key, values in signals.items()})
              for i, row in enumerate(rows)]

    # A single atlas keeps paused frames exact, including backwards seeks.
    movie = str(SOURCE.with_suffix('.mp4'))
    count = subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0',
                                     '-show_entries', 'stream=nb_frames', '-of', 'csv=p=0', movie])
    if int(count) != len(frames):
        raise ValueError('Mismatched comparison video')
    atlas = ffmpeg('-i', movie, '-vf', 'crop=1200:176:0:36,scale=960:140,tile=6x10',
                   '-frames:v', '1', '-c:v', 'libwebp', '-quality', '90', '-f', 'image2pipe')
    # OpenCV reports times relative to the first video frame (PTS 7 ms on Diego).
    source = '_tools/riglabor/Diego.webm'
    offset = float(subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0',
                                            '-show_entries', 'stream=start_time', '-of', 'csv=p=0', source]))
    pcm = ffmpeg('-i', source, '-ss', str(offset + ms[0]/1000), '-t', '2.002',
                 '-vn', '-ac', '1', '-ar', '48000', '-f', 's16le')
    if len(pcm) != 96096 * 2 or not atlas:
        raise ValueError('Incomplete audio or video')
    audio = io.BytesIO()
    with wave.open(audio, 'wb') as out:
        out.setparams((1, 2, 48000, 0, 'NONE', ''))
        out.writeframes(pcm)
    def encode(raw):
        return base64.b64encode(raw).decode('ascii')

    target = BASE / 'diego-labor.json'
    target.write_text(json.dumps(dict(frames=frames, atlas=encode(atlas), wav=encode(audio.getvalue())), allow_nan=False,
                                 separators=(',', ':')), encoding='utf8')
    print(target, target.stat().st_size, 'bytes', frames[7], frames[47])


if __name__ == '__main__':
    main()
