import penClickUrl from '../../assets/pen-click-soft.wav';
import cardFlipUrl from '../../assets/card-rotate-whoosh.wav';

// Short recorded foley, routed through the same master mute as the music.
export function createInterfaceSounds(context, destination) {
  const clips = {
    pen: { url: penClickUrl, volume: .065, cooldown: .08 },
    // The source whoosh is already soft; keep its short sweep audible over music.
    card: { url: cardFlipUrl, volume: .32, cooldown: .09 },
  };
  const voices = new Set();
  let disposed = false;

  function prime() {
    if (disposed) return Promise.resolve();
    return Promise.all(Object.values(clips).map(clip => {
      if (clip.buffer) return clip.buffer;
      clip.pending ??= fetch(clip.url)
        .then(response => {
          if (!response.ok) throw new Error('Interaction sound could not load');
          return response.arrayBuffer();
        })
        .then(data => context.decodeAudioData(data))
        .then(buffer => { if (!disposed) clip.buffer = buffer; })
        .catch(() => {})
        .finally(() => { clip.pending = null; });
      return clip.pending;
    }));
  }

  function release(voice) {
    if (voice.stopping) return;
    voice.stopping = true;
    const now = context.currentTime;
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setValueAtTime(voice.gain.gain.value, now);
    voice.gain.gain.linearRampToValueAtTime(0, now + .025);
    voice.source.stop(now + .03);
  }

  function play(kind) {
    const clip = clips[kind];
    if (disposed || !clip?.buffer || context.state !== 'running') return;
    const now = context.currentTime;
    if (now - (clip.playedAt ?? -Infinity) < clip.cooldown) return;
    // Replace an overlapping cue to keep repeated interactions quiet.
    for (const voice of voices) if (voice.kind === kind) release(voice);
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = clip.buffer;
    source.loop = false;
    gain.gain.value = clip.volume;
    source.connect(gain);
    gain.connect(destination);
    const voice = { source, gain, kind, stopping: false };
    voices.add(voice);
    source.onended = () => {
      voices.delete(voice);
      source.disconnect();
      gain.disconnect();
    };
    source.start(now);
    clip.playedAt = now;
  }

  function silence() {
    for (const voice of voices) release(voice);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const { source, gain } of voices) {
      source.onended = null;
      source.stop();
      source.disconnect();
      gain.disconnect();
    }
    voices.clear();
    Object.values(clips).forEach(clip => { clip.buffer = null; });
  }

  return { prime, play, silence, dispose };
}
