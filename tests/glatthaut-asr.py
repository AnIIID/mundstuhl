"""Unabhängige Wortzeiten zum Vergleich mit der Lippensteuerung."""
import json
import wave
import numpy as np
from pathlib import Path
import sys

ctc = '--ctc' in sys.argv
if ctc:
    import torch
    import runpy
    tool = runpy.run_path('scripts/align_de.py')
    torch.set_num_threads(5)
    model = tool['Wav2Vec2ForCTC'].from_pretrained('_tools/de', weights_only=True).eval()
    tokens = json.loads(Path('_tools/de/vocab.json').read_text('utf8'))
else:
    from faster_whisper import WhisperModel
    model = WhisperModel('small', device='cpu', compute_type='int8', local_files_only=True, cpu_threads=4)
for name in ['ryan', 'thorsten']:
    base = 'ghul-glatthaut-' + name
    with wave.open('ergebnis/vergleich/' + base + '.wav') as wav:
        samples = np.frombuffer(wav.readframes(wav.getnframes()), '<i2').astype('float32') / 32768
    if ctc:
        sections = json.loads(Path('ergebnis/vergleich/' + base + '.json').read_text('utf8'))['sections']
        marks = []
        for s in sections:
            x = torch.tensor(samples[round(s['start']*16000):round((s['start']+s['duration'])*16000)])
            with torch.inference_mode():
                scores = model(((x-x.mean()) / x.std())[None]).logits[0].numpy()
            marks.append(tool['forced'](scores, s['part'], tokens))
        Path('docs/' + base + '-ctc.json').write_text(json.dumps(marks, ensure_ascii=False) + '\n', 'utf8')
        print(name, len(marks), flush=True)
        continue
    segments, _ = model.transcribe(samples, language='de',
                                    beam_size=5, temperature=0, word_timestamps=True,
                                    condition_on_previous_text=False)
    words = [[w.word.strip(), w.start, w.end, round(w.probability, 3)]
             for segment in segments for w in segment.words]
    print(name, len(words), [w for w in words if 'zeit' in w[0].lower()], flush=True)
    Path('docs/' + base + '-asr.json').write_text(json.dumps(words, ensure_ascii=False) + '\n', 'utf8')
