import { useCallback, useEffect, useRef, useState } from 'react';
import soundtrackUrl from '../../assets/mercor-ambient-02.mp3';
import { createPaperRustle } from '../audio/paperRustle';
import { createInterfaceSounds } from '../audio/interfaceSounds';

export default function useAmbientSoundtrack(showToast) {
  const audio = useRef(null);
  const attempt = useRef(0);
  const state = useRef({ muted: false, loading: false, started: false });
  const [status, setStatus] = useState(state.current);
  const update = useCallback((next) => {
    state.current = { ...state.current, ...next };
    setStatus(state.current);
  }, []);

  const start = useCallback(async (explicit = false) => {
    if (state.current.loading) {
      // Autoplay may leave resume() pending until a click or tap unlocks audio.
      // Resume the same context instead of starting another buffer source.
      try { await audio.current?.context.resume(); } catch { /* The active attempt handles errors. */ }
      return;
    }
    const currentAttempt = ++attempt.current;
    update({ loading: true, muted: false });
    try {
      if (!audio.current) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) throw new Error('Web Audio unavailable');
        const context = new AudioContext();
        const gain = context.createGain();
        gain.gain.value = 0;
        gain.connect(context.destination);
        const soundtrackGain = context.createGain();
        soundtrackGain.gain.value = 0.18;
        soundtrackGain.connect(gain);
        const paper = createPaperRustle(context, gain);
        const effects = createInterfaceSounds(context, gain);
        audio.current = { context, gain, soundtrackGain, paper, effects, source: null, bufferPromise: null };
      }
      const resources = audio.current;
      // Resume inside the user gesture; decoding can finish asynchronously.
      const resumed = resources.context.resume();
      resources.bufferPromise ??= fetch(soundtrackUrl)
        .then(response => {
          if (!response.ok) throw new Error('Soundtrack could not load');
          return response.arrayBuffer();
        })
        .then(buffer => resources.context.decodeAudioData(buffer))
        .catch(error => { resources.bufferPromise = null; throw error; });
      const [buffer] = await Promise.all([resources.bufferPromise, resumed, resources.paper.prime(), resources.effects.prime()]);
      if (currentAttempt !== attempt.current || audio.current !== resources) return;
      if (!resources.source) {
        resources.source = resources.context.createBufferSource();
        resources.source.buffer = buffer;
        resources.source.loop = true;
        resources.source.connect(resources.soundtrackGain);
        resources.source.start();
      }
      resources.gain.gain.setTargetAtTime(1, resources.context.currentTime, 0.4);
      update({ loading: false, started: true, muted: false });
    } catch (error) {
      if (currentAttempt !== attempt.current) return;
      audio.current?.paper.silence();
      audio.current?.effects.silence();
      // Keep sound enabled when autoplay is blocked so the first gesture retries.
      const awaitingGesture = !explicit && error.name === 'NotAllowedError';
      update({ loading: false, muted: !awaitingGesture });
      if (explicit) showToast('Sound could not start. Please try again.');
    }
  }, [showToast, update]);

  const toggle = useCallback(() => {
    if (state.current.loading || !state.current.muted) {
      ++attempt.current;
      const resources = audio.current;
      if (resources) {
        resources.gain.gain.setTargetAtTime(0, resources.context.currentTime, 0.12);
        resources.paper.silence();
        resources.effects.silence();
      }
      update({ muted: true, loading: false });
    } else start(true);
  }, [start, update]);

  const setPaperMotion = useCallback((previousProgress, progress) => {
    const resources = audio.current;
    if (state.current.muted || state.current.loading || resources?.context.state !== 'running') return;
    resources.paper.setMotion(previousProgress, progress);
  }, []);

  const playEffect = useCallback(kind => {
    const resources = audio.current;
    if (state.current.muted || state.current.loading || resources?.context.state !== 'running') return;
    resources.effects.play(kind);
  }, []);
  const playCardFlip = useCallback(() => playEffect('card'), [playEffect]);

  useEffect(() => {
    const click = event => {
      if (event.defaultPrevented) return;
      const control = event.target.closest?.('button, a[href], input[type="checkbox"], input[type="radio"], [role="button"], [role="switch"]');
      if (!control || control.matches(':disabled, [aria-disabled="true"]')) return;
      // The card has its own cue. Mute changes must never make an extra sound.
      if (control.closest('#soundToggle, [data-ui-sound="card"]')) return;
      playEffect('pen');
    };
    document.addEventListener('click', click);
    return () => document.removeEventListener('click', click);
  }, [playEffect]);

  useEffect(() => {
    const activate = event => {
      if (state.current.muted || state.current.started || event.target.closest?.('#soundToggle')) return;
      if (event.type === 'keydown' && (event.metaKey || event.ctrlKey || event.altKey || event.key === 'Tab')) return;
      start();
    };
    window.addEventListener('pointerdown', activate, { passive: true });
    window.addEventListener('pointerup', activate, { passive: true });
    window.addEventListener('keydown', activate);
    if (!state.current.muted) start();
    return () => {
      window.removeEventListener('pointerdown', activate);
      window.removeEventListener('pointerup', activate);
      window.removeEventListener('keydown', activate);
      ++attempt.current;
      if (audio.current) {
        audio.current.paper.dispose();
        audio.current.effects.dispose();
        audio.current.source?.stop();
        audio.current.context.close().catch(() => {});
        audio.current = null;
      }
      // React StrictMode replays the effect; its new context needs a fresh start.
      state.current = { ...state.current, loading: false, started: false };
    };
  }, [start]);

  const label = !status.muted ? 'Mute sound' : status.started ? 'Unmute sound' : 'Enable sound';
  return { ...status, label, toggle, setPaperMotion, playCardFlip };
}
