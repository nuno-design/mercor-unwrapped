// D-major pentatonic voicings complement Ambient 02's existing progression.
// MIDI notes: D, E, F#, A, B. Each chapter gets a held color and a brief motif.
const chapters = {
  intro:      { chord: [62, 69, 76], phrase: [69],             brightness: 1300, level: .007 },
  earnings:   { chord: [62, 66, 69], phrase: [66, 74],         brightness: 1650, level: .009 },
  work:       { chord: [59, 66, 69], phrase: [69, 66],         brightness: 1450, level: .008 },
  project:    { chord: [64, 69, 74], phrase: [74, 76],         brightness: 2400, level: .009 },
  referrals:  { chord: [62, 66, 71], phrase: [66, 71],         brightness: 1900, level: .009 },
  network:    { chord: [64, 69, 71], phrase: [71, 76],         brightness: 2100, level: .008 },
  community:  { chord: [66, 71, 76], phrase: [76, 74],         brightness: 2250, level: .008 },
  benchmarks: { chord: [66, 69, 74], phrase: [69, 71, 74],     brightness: 2100, level: .009 },
  closing:    { chord: [62, 66, 69], phrase: [76, 74, 69, 74], brightness: 1650, level: .009 },
};

const frequency = midi => 440 * 2 ** ((midi - 69) / 12);

function hold(parameter, time) {
  if (parameter.cancelAndHoldAtTime) parameter.cancelAndHoldAtTime(time);
  else {
    const value = parameter.value;
    parameter.cancelScheduledValues(time);
    parameter.setValueAtTime(value, time);
  }
}

function makeRoom(context) {
  const duration = 2.6;
  const buffer = context.createBuffer(2, Math.ceil(context.sampleRate * duration), context.sampleRate);
  let seed = 2026;
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    let smoothed = 0;
    for (let i = 0; i < samples.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      smoothed += .18 * (seed / 0x80000000 - 1 - smoothed);
      const time = i / context.sampleRate;
      const entrance = Math.min(1, Math.max(0, (time - .025) / .09));
      samples[i] = smoothed * entrance * Math.exp(-time * 3.1);
    }
  }
  return buffer;
}

/** A small procedural score sharing the soundtrack's master gain and mute. */
export function createSectionScore(context, destination) {
  const output = context.createGain();
  output.gain.value = .85;
  output.connect(destination);

  const tone = context.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 1500;
  tone.Q.value = .35;
  tone.connect(output);

  const room = context.createConvolver();
  room.buffer = makeRoom(context);
  const wet = context.createGain();
  wet.gain.value = .24;
  tone.connect(room);
  room.connect(wet);
  wet.connect(output);

  const padWave = context.createPeriodicWave(
    new Float32Array(4), new Float32Array([0, 1, .12, .025]),
  );
  const pads = new Map();
  const voices = new Set();
  const heard = new Set();
  let currentChapter = null;
  let disposed = false;

  function voice(pan, kind) {
    const gain = context.createGain();
    const panner = context.createStereoPanner();
    panner.pan.value = pan;
    gain.connect(panner);
    panner.connect(tone);
    const item = { kind, gain, panner, sources: [], nodes: [], releasing: false };
    voices.add(item);
    return item;
  }

  function connectSource(item, oscillator, envelope) {
    item.sources.push(oscillator);
    if (envelope) {
      item.nodes.push(envelope);
      oscillator.connect(envelope);
      envelope.connect(item.gain);
    } else oscillator.connect(item.gain);
    oscillator.onended = () => {
      oscillator.disconnect();
      item.sources = item.sources.filter(source => source !== oscillator);
      if (item.sources.length) return;
      item.nodes.forEach(node => node.disconnect());
      item.gain.disconnect();
      item.panner.disconnect();
      voices.delete(item);
    };
  }

  function release(item, duration = 1.4) {
    if (item.releasing) return;
    item.releasing = true;
    const now = context.currentTime;
    hold(item.gain.gain, now);
    item.gain.gain.linearRampToValueAtTime(0, now + duration);
    item.sources.forEach(source => source.stop(now + duration + .02));
  }

  function pad(midi, pan, level) {
    const item = voice(pan, 'pad');
    const now = context.currentTime;
    item.gain.gain.setValueAtTime(0, now);
    item.gain.gain.linearRampToValueAtTime(level, now + 1.6);
    for (const detune of [-1.8, 1.8]) {
      const oscillator = context.createOscillator();
      oscillator.setPeriodicWave(padWave);
      oscillator.frequency.value = frequency(midi);
      oscillator.detune.value = detune;
      connectSource(item, oscillator);
      oscillator.start(now);
    }
    return item;
  }

  function feltNote(midi, time, velocity, pan) {
    const item = voice(pan, 'note');
    // Each partial decays independently: a rounded attack with a soft, warm tail.
    for (const [harmonic, amount, duration] of [[1, 1, 4.8], [2, .19, 2.5], [3, .035, 1.3]]) {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency(midi) * harmonic;
      envelope.gain.value = 0;
      envelope.gain.setValueAtTime(0, time);
      envelope.gain.linearRampToValueAtTime(velocity * amount, time + .024);
      envelope.gain.exponentialRampToValueAtTime(.00001, time + duration);
      connectSource(item, oscillator, envelope);
      oscillator.start(time);
      oscillator.stop(time + duration + .03);
    }
  }

  function setSection(id, { cue = true } = {}) {
    const section = chapters[id] ? id : 'intro';
    if (disposed || context.state !== 'running' || section === currentChapter) return;
    currentChapter = section;
    const chapter = chapters[section];
    const now = context.currentTime;
    hold(tone.frequency, now);
    tone.frequency.linearRampToValueAtTime(chapter.brightness, now + 1.5);

    // Keep common tones held while the other notes crossfade into a new voicing.
    for (const [midi, item] of pads) {
      if (!chapter.chord.includes(midi)) { release(item); pads.delete(midi); }
    }
    chapter.chord.forEach((midi, index) => {
      const existing = pads.get(midi);
      if (existing) {
        hold(existing.gain.gain, now);
        existing.gain.gain.linearRampToValueAtTime(chapter.level, now + 1.6);
      } else pads.set(midi, pad(midi, (index - 1) * .25, chapter.level));
    });

    // Cancel unfinished motifs when moving on; returning changes the harmony
    // without replaying the same arrival phrase or stacking scheduled notes.
    for (const item of voices) if (item.kind === 'note') release(item, .18);
    if (!cue || heard.has(section)) return;
    heard.add(section);
    chapter.phrase.forEach((midi, index) => {
      const gap = section === 'closing' ? .6 : .42;
      const velocity = (section === 'intro' ? .024 : .052) * (index === 0 ? 1 : .82);
      feltNote(midi, now + .08 + index * gap, velocity, index % 2 ? .15 : -.15);
    });
  }

  function silence() {
    for (const item of voices) release(item, .1);
    pads.clear();
    currentChapter = null;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const item of voices) {
      item.sources.forEach(source => {
        source.onended = null;
        source.stop();
        source.disconnect();
      });
      item.nodes.forEach(node => node.disconnect());
      item.gain.disconnect();
      item.panner.disconnect();
    }
    voices.clear();
    pads.clear();
    tone.disconnect();
    room.disconnect();
    wet.disconnect();
    output.disconnect();
  }

  return { setSection, silence, dispose };
}
