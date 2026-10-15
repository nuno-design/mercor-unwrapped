// A quiet, non-tonal paper texture: soft friction with tiny irregular creases.
// Generated locally so the effect needs no download or additional audio file.
function createPaperBuffer(context) {
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * 2.3), context.sampleRate);
  const samples = buffer.getChannelData(0);
  const smoothing = frequency => 1 - Math.exp(-2 * Math.PI * frequency / context.sampleRate);
  const bodyRate = smoothing(2600);
  const lowRate = smoothing(320);
  const flutterRate = smoothing(35);
  const crackleDecay = Math.exp(-1 / (context.sampleRate * 0.0015));
  let seed = 72431;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  let body = 0;
  let low = 0;
  let flutter = 0;
  let crackle = 0;
  for (let i = 0; i < samples.length; i++) {
    const noise = random() * 2 - 1;
    body += bodyRate * (noise - body);
    low += lowRate * (noise - low);
    flutter += flutterRate * (noise - flutter);
    if (random() < 95 / context.sampleRate) crackle = random() * 0.8 + 0.2;
    crackle *= crackleDecay;
    const texture = (body - low) * (0.55 + Math.min(0.45, Math.abs(flutter) * 5));
    samples[i] = texture + (noise - body) * crackle * 0.22;
  }
  // Keep the loop seam quiet, even during a long, slow unfold.
  const fade = Math.round(context.sampleRate * 0.015);
  for (let i = 0; i < fade; i++) {
    const amount = i / fade;
    samples[i] *= amount;
    samples[samples.length - 1 - i] *= amount;
  }
  return buffer;
}

export function createPaperRustle(context, destination) {
  const tone = context.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 3800;
  tone.Q.value = 0.45;
  const gain = context.createGain();
  gain.gain.value = 0;
  tone.connect(gain);
  gain.connect(destination);
  let source = null;
  let disposed = false;

  function silence() {
    if (disposed) return;
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.012);
  }

  function setMotion(firstSpeed, secondSpeed) {
    if (disposed || !Number.isFinite(firstSpeed) || !Number.isFinite(secondSpeed)) return;
    const speed = Math.abs(firstSpeed) + Math.abs(secondSpeed);
    if (speed < 0.025) { silence(); return; }
    if (!source) {
      source = context.createBufferSource();
      source.buffer = createPaperBuffer(context);
      source.loop = true;
      source.connect(tone);
      source.start();
    }
    const now = context.currentTime;
    const secondShare = Math.abs(secondSpeed) / speed;
    tone.frequency.setTargetAtTime(2800 + secondShare * 1400, now, 0.04);
    const volume = Math.min(0.26, 0.12 * Math.sqrt(speed));
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(volume, now, 0.025);
    // Renewed while the hinges move; releases automatically if rendering stops
    // because the letter settles, leaves the viewport, or the tab is hidden.
    gain.gain.setTargetAtTime(0, now + 0.055, 0.04);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    source?.stop();
    source?.disconnect();
    tone.disconnect();
    gain.disconnect();
  }

  return { setMotion, silence, dispose };
}
