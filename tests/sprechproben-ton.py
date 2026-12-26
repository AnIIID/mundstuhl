"""Zwei unabhängige Gegenproben auf den tatsächlich archivierten 16-kHz-WAVs."""
import json
import sys
import wave
from pathlib import Path
import numpy as np

root = Path(__file__).resolve().parents[1]
folder = root / 'ergebnis/vergleich'
sch = '--sch' in sys.argv
files = sorted(folder.glob('ghul-sch-*.wav' if sch else 'ghul-*.wav'))
if not sch:
    files = [p for p in files if not p.stem.startswith(('ghul-sch-', 'ghul-glatthaut-'))]
prefix = 'ghul-sch-' if sch else 'ghul-'
mode = sys.argv[1]
if mode == 'einbetten':
    transcripts = {name: json.loads((root / 'docs' / (prefix+name+'.json')).read_text('utf8'))
                   for name in ('asr', 'turbo')}
    for wav in files:
        if sch and wav.stem.endswith('-einzeln'):
            continue
        path = wav.with_suffix('.json')
        meta = json.loads(path.read_text('utf8'))
        meta['transcripts'] = {name: report[wav.stem] for name, report in transcripts.items()}
        path.write_text(json.dumps(meta, ensure_ascii=False, indent=1)+'\n', 'utf8')
    sys.exit(0)
if mode == 'ctc':
    import torch
    import runpy
    tool = runpy.run_path(str(root / 'scripts/align_de.py'))
    model = tool['Wav2Vec2ForCTC'].from_pretrained(root / '_tools/de', weights_only=True).eval()
    tokens = json.loads((root / '_tools/de/vocab.json').read_text('utf8'))
    torch.set_num_threads(4)
elif mode in ('asr', 'turbo'):
    if mode == 'turbo':
        import os
        lib = Path(sys.executable).parents[2] / 'sopro/Lib/site-packages/torch/lib'
        dll = os.add_dll_directory(str(lib))
        os.environ['PATH'] = str(lib) + os.pathsep + os.environ['PATH']
    from faster_whisper import WhisperModel
    model = (WhisperModel('turbo', device='cuda', compute_type='float16', local_files_only=True)
             if mode == 'turbo' else
             WhisperModel('small', device='cpu', compute_type='int8', local_files_only=True, cpu_threads=4))
else:
    raise ValueError('asr, turbo, ctc oder einbetten')

report = {}
for path in files:
    if sch and path.stem.endswith('-einzeln'):
        continue  # Einzelnes Rauschen ist kein Whisper-Wort.
    meta = json.loads(path.with_suffix('.json').read_text('utf8'))
    with wave.open(str(path)) as wav:
        assert (wav.getframerate(), wav.getnchannels(), wav.getsampwidth()) == (16000, 1, 2)
        samples = np.frombuffer(wav.readframes(wav.getnframes()), '<i2').astype('float32') / 32768
    assert abs(sum(s['duration'] for s in meta['sections']) - len(samples)/16000) < .0001
    if mode == 'ctc':
        x = torch.tensor(samples)
        with torch.inference_mode():
            scores = model(((x-x.mean()) / x.std())[None]).logits[0].numpy()
        marks = tool['forced'](scores, meta['spoken'], tokens)
        # Nur Wörter mit gleicher Folge der sichtbaren Verschlüsse paaren.
        import re
        words = re.findall('[a-zäöü]+', meta['spoken'].casefold())
        offsets = []
        piper = []
        for s in meta['sections']:
            for t, c, *_ in s['marks']:
                if c == '|':
                    piper.append([])
                elif c in 'mbp':
                    piper[-1].append((s['start']+t, c))
        if len(words) == len(piper):
            idx = 0
            for word, phones in zip(words, piper):
                refs = [(t, c) for t, c in marks[idx:idx+len(word)] if c in 'mbp']
                idx += len(word)+1
                if [c for t,c in phones] == [c for t,c in refs]:
                    offsets.extend([c, round(t,4), round(a,4), round((t-a)*1000)]
                                   for (t,c),(a,_) in zip(phones,refs))
        result = dict(words=len(words), groups=len(piper), contacts=offsets)
    else:
        segments, _ = model.transcribe(samples, language='de', beam_size=5, temperature=0)
        result = ' '.join(s.text.strip() for s in segments)
    print(path.stem, result, flush=True)
    report[path.stem] = result
(root / 'docs' / (prefix+mode+'.json')).write_text(json.dumps(report, ensure_ascii=False, indent=1)+'\n', 'utf8')
