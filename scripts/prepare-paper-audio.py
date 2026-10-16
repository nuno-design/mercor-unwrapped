"""Prepare two quiet paper gestures from OwlStorm's CC0 field recordings.
Source URLs and license: assets/paper-audio-sources.json.
Run from the repository root; ffmpeg and numpy are required.
"""
from pathlib import Path
import json
import subprocess
import urllib.request
import wave
import numpy as np

root = Path(__file__).resolve().parent.parent
sources = json.loads((root / 'assets/paper-audio-sources.json').read_text())
cache = root / '.artifacts/paper-audio'
cache.mkdir(parents=True, exist_ok=True)
rate = 44100
for item in sources['recordings']:
    original = cache / item['original_file']
    if not original.exists():
        urllib.request.urlretrieve(item['download_url'], original)
    # Keep the physical friction detail, remove handling rumble and the sharp
    # upper edge. Preserve the real recording's dynamics without compression.
    filters = f"atrim=start={item['trim'][0]}:end={item['trim'][1]},asetpts=PTS-STARTPTS,highpass=f={item['highpass_hz']},lowpass=f=4600"
    if item['rate'] != 1:
        filters += f",asetrate={rate * item['rate']},aresample={rate}"
    data = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(original), '-ac', '1', '-ar', str(rate), '-af', filters, '-f', 'f32le', '-'])
    samples = np.frombuffer(data, dtype=np.float32).copy()
    for seconds, end in [(.018, False), (.085, True)]:
        n = min(int(seconds * rate), len(samples))
        fade = np.sin(np.linspace(0, np.pi / 2, n)) ** 2
        if end:
            samples[-n:] *= fade[::-1]
        else:
            samples[:n] *= fade
    # Match the reference's restrained average level; peaks are lower than
    # its recordings, which avoids the sharp ticks in the old noise effect.
    rms = np.sqrt(np.mean(samples ** 2))
    gain = min(10 ** (-28 / 20) / max(rms, 1e-10), 10 ** (-8 / 20) / max(abs(samples)))
    samples *= gain
    output = root / 'assets' / item['output_file']
    with wave.open(str(output), 'wb') as wav:
        wav.setnchannels(1); wav.setsampwidth(2); wav.setframerate(rate)
        wav.writeframes((np.clip(samples, -1, 1) * 32767).astype('<i2').tobytes())
    print(f'{output.name}: {len(samples)/rate:.3f}s, RMS {20*np.log10(np.sqrt(np.mean(samples**2))):.1f} dBFS, peak {20*np.log10(max(abs(samples))):.1f} dBFS')
