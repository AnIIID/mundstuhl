"""Optional local acoustic encoder. Runs in a separate Python environment."""
from pathlib import Path
import sys
import numpy as np
import torch
from transformers import WhisperModel, WhisperFeatureExtractor


def encode(folder):
    torch.set_num_threads(4)
    name = "openai/whisper-base"
    extractor = WhisperFeatureExtractor.from_pretrained(name, local_files_only=True)
    model = WhisperModel.from_pretrained(name, local_files_only=True).encoder.eval()
    for filename in folder:
        source = Path(filename)
        with np.load(source) as payload:
            pcm = payload["pcm"].astype(np.float32)
            n = int(payload["frames"])
        z = []
        # 25 s of content and up to 2 s of context on each side.
        for start in range(0, n, 625):
            a = max(0, start-50)
            b = min(n, start+675)
            x = extractor(pcm[a*640:b*640], sampling_rate=16000, return_tensors="pt")
            with torch.inference_mode():
                h = model(x.input_features, output_hidden_states=True).hidden_states[4][0]
            count = min(n-start, 625)
            offset = 2*(start-a)
            z.append(h[offset:offset+2*count].reshape(count, 2, -1).mean(1).numpy())
        np.save(source.with_suffix(".npy"), np.vstack(z))


if __name__ == "__main__":
    encode(sys.argv[1:])
