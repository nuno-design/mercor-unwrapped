import firstFoldUrl from '../../assets/paper-fold-soft-1.wav';
import secondFoldUrl from '../../assets/paper-fold-soft-2.wav';

// Two real paper gestures, played once at the hinge midpoints. These recordings
// already have a quiet body; keep the rustle audible beneath the ambient track.
const FOLD_VOLUME = 0.16;
const FOLD_POINTS = [0.285, 0.715];

export function createPaperRustle(context, destination) {
  const clips = [firstFoldUrl, secondFoldUrl].map(url => ({ url, buffer: null, pending: null }));
  const folds = FOLD_POINTS.map(point => ({ point, armed: true, playedAt: -Infinity }));
  const voices = new Set();
  let disposed = false;
  let lastStarted = -Infinity;

  function prime() {
    if (disposed) return Promise.resolve();
    return Promise.all(clips.map(clip => {
      if (clip.buffer) return clip.buffer;
      clip.pending ??= fetch(clip.url)
        .then(response => {
          if (!response.ok) throw new Error('Paper sound could not load');
          return response.arrayBuffer();
        })
        .then(data => context.decodeAudioData(data))
        .then(buffer => { if (!disposed) clip.buffer = buffer; })
        // An unavailable effect must not prevent the soundtrack from starting.
        // Never play a delayed fold after a download finishes.
        .catch(() => {})
        .finally(() => { clip.pending = null; });
      return clip.pending;
    }));
  }

  function play(index) {
    const buffer = clips[index].buffer;
    if (disposed || !buffer || context.state !== 'running') return false;
    const source = context.createBufferSource();
    const gain = context.createGain();
    const start = Math.max(context.currentTime, lastStarted + 0.16);
    source.buffer = buffer;
    source.loop = false;
    gain.gain.value = FOLD_VOLUME;
    source.connect(gain);
    gain.connect(destination);
    const voice = { source, gain, stopping: false };
    voices.add(voice);
    source.onended = () => {
      voices.delete(voice);
      source.disconnect();
      gain.disconnect();
    };
    source.start(start);
    lastStarted = start;
    return true;
  }

  function setMotion(previousProgress, progress) {
    if (disposed || !Number.isFinite(previousProgress) || !Number.isFinite(progress)) return;
    if (progress === previousProgress) return;
    const now = context.currentTime;
    const opening = progress > previousProgress;
    const order = opening ? [0, 1] : [1, 0];
    for (const index of order) {
      const fold = folds[index];
      const crossed = opening
        ? previousProgress < fold.point && progress >= fold.point
        : previousProgress > fold.point && progress <= fold.point;
      if (crossed && fold.armed && now - fold.playedAt > 0.65 && play(index)) {
        fold.armed = false;
        fold.playedAt = now;
      }
      // Travel away from the crease before another gesture can sound. Tiny
      // trackpad reversals around a fold cannot chatter or stack recordings.
      if (Math.abs(progress - fold.point) > 0.06) fold.armed = true;
    }
  }

  function silence() {
    if (disposed) return;
    const now = context.currentTime;
    for (const voice of voices) {
      if (voice.stopping) continue;
      voice.stopping = true;
      const param = voice.gain.gain;
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
      param.linearRampToValueAtTime(0, now + 0.07);
      voice.source.stop(now + 0.08);
    }
    lastStarted = -Infinity;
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
    clips.forEach(clip => { clip.buffer = null; });
  }

  return { prime, setMotion, silence, dispose };
}
