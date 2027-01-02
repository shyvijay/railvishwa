"""Speaks the announcements with AI4Bharat's Indic-TTS models (MIT licence) and saves them as small MP3 files.

Models: https://github.com/AI4Bharat/Indic-TTS/releases/tag/v1-checkpoints-release, one zip for each language, unpacked to MODELS/<lang>/.
Needs coqui-tts, torch, soundfile and ffmpeg. Files that exist already are kept.

    npx tsx scripts/voices/lines.ts > lines.json
    python scripts/voices/make_voices.py MODELS lines.json public/voices [lang ...]
"""
import json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf, torch
from TTS.utils.synthesizer import Synthesizer
torch.set_num_threads(2)

def voice(models, lang):
    b = os.path.join(models, lang); cfg = json.load(open(f'{b}/fastpitch/config.json')); speakers = f'{b}/fastpitch/speakers.pth'
    cfg['speakers_file'] = cfg['model_args']['speakers_file'] = speakers  # the files name paths on the trainers' machine
    with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as f: json.dump(cfg, f)
    known = set(''.join(str(cfg['characters'].get(k) or '') for k in ('characters', 'punctuations')) + ' ')
    return Synthesizer(tts_checkpoint=f'{b}/fastpitch/best_model.pth', tts_config_path=f.name, tts_speakers_file=speakers, vocoder_checkpoint=f'{b}/hifigan/best_model.pth', vocoder_config=f'{b}/hifigan/config.json', use_cuda=False), known

models, lines, out = sys.argv[1:4]; lines = json.load(open(lines)); want = sys.argv[4:] or sorted({l['lang'] for l in lines})
for lang in want:
    jobs = [l for l in lines if l['lang'] == lang and not os.path.exists(os.path.join(out, l['file']))]
    if not jobs: continue
    tts, known = voice(models, lang); os.makedirs(os.path.join(out, lang), exist_ok=True)
    for l in jobs:
        odd = {c for c in l['text'] if c not in known and c.lower() not in known}
        if odd: print('not in the vocabulary:', lang, l['file'], odd)
        w = np.array(tts.tts(l['text'], speaker_name='female', split_sentences=False), dtype=np.float32); loud = np.flatnonzero(np.abs(w) > .01 * np.abs(w).max()); rate = tts.output_sample_rate
        w = w[max(0, loud[0] - rate // 20):loud[-1] + rate // 6]; rms = np.sqrt((w ** 2).mean()); w = np.tanh(w * .11 / rms * 1.1) / 1.1  # the same loudness for all
        with tempfile.NamedTemporaryFile(suffix='.wav') as t:
            sf.write(t.name, w, rate); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', t.name, '-ac', '1', '-ar', '24000', '-b:a', '40k', '-map_metadata', '-1', os.path.join(out, l['file'])], check=True)
    print(lang, len(jobs), flush=True)
