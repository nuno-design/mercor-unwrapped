"""Prepare quiet interface cues from CC0 recordings (requires ffmpeg + numpy)."""
from pathlib import Path
import json
import subprocess
import urllib.request
import wave
import numpy as np

root = Path(__file__).resolve().parent.parent
sources = json.loads((root / 'assets/interface-audio-sources.json').read_text())
cache = root / '.artifacts/interface-audio'
cache.mkdir(parents=True, exist_ok=True)
rate = 44100
for item in sources['recordings']:
    original = cache / item['original_file']
    if not original.exists():
        urllib.request.urlretrieve(item['download_url'], original)
    filters = f"atrim=start={item['trim'][0]}:end={item['trim'][1]},asetpts=PTS-STARTPTS,highpass=f={item['highpass_hz']},lowpass=f={item['lowpass_hz']},acompressor=threshold=0.025:ratio=3:attack=0.3:release=50:knee=4"
    data = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(original), '-ac', '1', '-ar', str(rate), '-af', filters, '-f', 'f32le', '-'])
    samples = np.frombuffer(data, dtype=np.float32).copy()
    for seconds, end in [(item['fade_in'], False), (item['fade_out'], True)]:
        n = min(int(seconds * rate), len(samples))
        fade = np.sin(np.linspace(0, np.pi / 2, n)) ** 2
        if end:
            samples[-n:] *= fade[::-1]
        else:
            samples[:n] *= fade
    gain = min(10 ** (item['rms_db'] / 20) / max(np.sqrt(np.mean(samples**2)), 1e-10), 10 ** (item['peak_db'] / 20) / max(abs(samples)))
    samples *= gain
    output = root / 'assets' / item['output_file']
    with wave.open(str(output), 'wb') as wav:
        wav.setnchannels(1); wav.setsampwidth(2); wav.setframerate(rate)
        wav.writeframes((samples * 32767).astype('<i2').tobytes())
    print(f'{output.name}: {len(samples)/rate:.3f}s, RMS {20*np.log10(np.sqrt(np.mean(samples**2))):.1f} dBFS, peak {20*np.log10(max(abs(samples))):.1f} dBFS')
