"""Render Mercor Ambient 02: an original, seamless 96-second composition.

Requires Python + numpy and ffmpeg. No samples, external music, or soundfonts.
Run: python3 scripts/render-ambient.py
The lossless master stays in .artifacts/audio; the website uses a 192 kbps MP3.
"""
from pathlib import Path
import json
import math
import re
import subprocess
import wave

import numpy as np


ROOT = Path(__file__).resolve().parents[1]
SR = 44100
DURATION = 96
N = SR * DURATION
TAU = math.tau
RNG = np.random.default_rng(202602)
dry = np.zeros((N, 2), dtype=np.float32)
send = np.zeros_like(dry)


def frequency(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def smoothstep(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def place(signal, start, level, pan=0, room=.4):
    """Wrap every note and release around the loop instead of fading the mix."""
    signal = np.asarray(signal * level, dtype=np.float32)
    stereo = np.array([math.cos((pan + 1) * math.pi / 4),
                       math.sin((pan + 1) * math.pi / 4)], dtype=np.float32)
    start = round(start * SR) % N
    count = len(signal)
    split = min(count, N - start)
    for channel in range(2):
        chunk = signal * stereo[channel]
        dry[start:start + split, channel] += chunk[:split]
        send[start:start + split, channel] += chunk[:split] * room
        if split < count:
            dry[:count - split, channel] += chunk[split:]
            send[:count - split, channel] += chunk[split:] * room


def pad(midi, duration, phase):
    """Quiet rounded harmonics and slight unison movement, with long releases."""
    t = np.arange(round(duration * SR)) / SR
    f = frequency(midi)
    envelope = smoothstep(t / 2.8) * smoothstep((duration - t) / 2.8)
    drift = .09 * np.sin(TAU * .11 * t + phase)
    tone = np.zeros_like(t)
    for cents, weight in [(-3.2, .28), (0, .44), (3.2, .28)]:
        angle = TAU * f * 2 ** (cents / 1200) * t + phase + drift
        tone += weight * (np.sin(angle) + .13 * np.sin(2 * angle + .4)
                          + .035 * np.sin(3 * angle + .9))
    breath = .94 + .06 * np.sin(TAU * .075 * t + phase)
    return tone * envelope * breath


def felt_key(midi, velocity):
    """Soft hammer attack, decaying partials, and two lightly detuned strings."""
    duration = 10
    t = np.arange(duration * SR) / SR
    f = frequency(midi)
    tone = np.zeros_like(t)
    amplitudes = [1, .34, .16, .065, .026, .010]
    for harmonic, amount in enumerate(amplitudes, 1):
        decay = (3.4 * (261.63 / f) ** .18) / harmonic ** .42
        envelope = np.exp(-t / decay)
        inharmonic = math.sqrt(1 + .00007 * harmonic * harmonic)
        for cents in [-.7, .7]:
            angle = TAU * f * harmonic * inharmonic * 2 ** (cents / 1200) * t
            tone += .5 * amount * np.sin(angle) * envelope
    tone *= smoothstep(t / .018) * smoothstep((duration - t) / .8)
    # Almost inaudible hammer texture takes the edge off a pure synthesized tone.
    hammer_count = round(.12 * SR)
    hammer = RNG.normal(0, 1, hammer_count)
    hammer = np.convolve(hammer, np.ones(9) / 9, mode='same')
    hammer_t = np.arange(hammer_count) / SR
    tone[:hammer_count] += hammer * np.exp(-hammer_t / .016) * .016
    return tone * velocity


# Open voicings avoid crowded low thirds. D-major pentatonic melody above
# D6/9, Bm11, Gmaj9 and Asus2 creates a bright, reflective progression.
chords = [
    [50, 57, 64, 66, 71],
    [47, 54, 62, 64, 69],
    [43, 55, 62, 66, 71],
    [45, 57, 64, 69, 71],
    [50, 57, 62, 66, 76],
    [47, 54, 62, 66, 69],
    [43, 55, 62, 66, 69],
    [45, 57, 62, 64, 71],
]
phrases = [
    [(1.0, 66), (4.0, 69), (7.75, 74), (10.0, 71)],
    [(2.0, 66), (5.5, 64), (9.0, 62)],
    [(1.5, 69), (5.25, 71), (9.0, 74)],
    [(1.0, 76), (4.75, 74), (8.5, 69)],
    [(1.75, 66), (5.0, 69), (8.75, 71)],
    [(2.5, 74), (6.25, 71), (9.75, 66)],
    [(1.25, 69), (4.75, 66), (8.5, 64)],
    [(1.5, 62), (5.25, 64), (8.75, 69)],
]

print('Rendering warm pads and felt-key phrases…', flush=True)
for chord_index, chord in enumerate(chords):
    start = chord_index * 12
    for voice, midi in enumerate(chord):
        pan = [-.18, .30, -.52, .52, -.22][voice]
        level = [.075, .050, .038, .033, .025][voice]
        place(pad(midi, 17.6, RNG.uniform(0, TAU)), start - 2.8,
              level, pan, room=.23)
    # A few quieter chord tones support the melody without a regular arpeggio.
    for offset, voice in [(.45, 1), (6.6, 2)]:
        midi = chord[voice]
        place(felt_key(midi, .75), start + offset, .055,
              -.25 if voice == 1 else .30, room=.48)
    for note_index, (offset, midi) in enumerate(phrases[chord_index]):
        velocity = [1, .82, .9, .75][note_index]
        pan = [-.15, .2, -.27, .12][(chord_index + note_index) % 4]
        human_time = RNG.uniform(-.035, .035)
        place(felt_key(midi, velocity), start + offset + human_time,
              .105, pan, room=.64)


def room_impulse(seed):
    rng = np.random.default_rng(seed)
    size = SR * 7
    t = np.arange(size) / SR
    noise = rng.normal(0, 1, size)
    spectrum = np.fft.rfft(noise)
    hz = np.fft.rfftfreq(size, 1 / SR)
    # A dark, diffuse room; no metallic echo or bright, ringing reverb tail.
    spectrum *= (1 - np.exp(-(hz / 160) ** 2)) / (1 + (hz / 3100) ** 4)
    diffuse = np.fft.irfft(spectrum, n=size)
    diffuse *= np.exp(-t * 6.91 / 4.9) * smoothstep((t - .035) / .12)
    diffuse *= .45 / np.sqrt(np.sum(diffuse * diffuse))
    for delay, level in [(.039, .25), (.067, .18), (.113, .12), (.179, .08)]:
        diffuse[round((delay + rng.uniform(-.002, .002)) * SR)] += level
    return diffuse


print('Rendering stereo room and seamless tails…', flush=True)
for channel in range(2):
    source = .82 * send[:, channel] + .18 * send[:, 1 - channel]
    room = np.fft.irfft(np.fft.rfft(source) * np.fft.rfft(room_impulse(71 + channel), n=N), n=N)
    dry[:, channel] += room.astype(np.float32)

# Mastering filters work on a circular signal, preserving the loop boundary.
hz = np.fft.rfftfreq(N, 1 / SR)
master_filter = (1 - np.exp(-(hz / 32) ** 4)) / np.sqrt(1 + (hz / 7200) ** 6)
master_filter *= 1 - .10 * np.exp(-.5 * (np.log2(np.maximum(hz, 1) / 2600) / .8) ** 2)
for channel in range(2):
    dry[:, channel] = np.fft.irfft(np.fft.rfft(dry[:, channel]) * master_filter, n=N)
dry *= .72 / np.max(np.abs(dry))

output_dir = ROOT / '.artifacts' / 'audio'
output_dir.mkdir(parents=True, exist_ok=True)
master = output_dir / 'mercor-ambient-02-master.wav'
dither = (RNG.random(dry.shape) - RNG.random(dry.shape)) / 65536
pcm = np.clip(np.rint((dry + dither) * 32767), -32768, 32767).astype('<i2')
with wave.open(str(master), 'wb') as output:
    output.setnchannels(2)
    output.setsampwidth(2)
    output.setframerate(SR)
    output.writeframes(pcm.tobytes())

# Measure once and apply a fixed gain on export. Time-varying normalization
# would make the start and end of a seamless loop respond differently.
measurement = subprocess.run([
    'ffmpeg', '-hide_banner', '-nostats', '-i', str(master),
    '-af', 'loudnorm=I=-17:TP=-1.5:LRA=7:print_format=json',
    '-f', 'null', '-',
], capture_output=True, text=True, check=True)
stats = json.loads(re.findall(r'\{[^{}]+\}', measurement.stderr)[-1])
gain_db = min(-17 - float(stats['input_i']), -1.5 - float(stats['input_tp']))
asset = ROOT / 'assets' / 'mercor-ambient-02.mp3'
subprocess.run([
    'ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-i', str(master),
    '-af', f'volume={gain_db:.4f}dB', '-c:a', 'libmp3lame', '-b:a', '192k',
    '-ar', str(SR), '-write_xing', '1',
    '-metadata', 'title=Mercor Ambient 02',
    '-metadata', 'comment=Original instrumental composition; 96-second seamless loop.',
    str(asset),
], check=True)
print(f'Created {asset.relative_to(ROOT)} ({asset.stat().st_size / 1e6:.2f} MB)', flush=True)
print(f'Duration: {DURATION}s; fixed mastering gain: {gain_db:.2f} dB; '
      f'estimated integrated loudness: {float(stats["input_i"]) + gain_db:.1f} LUFS', flush=True)
