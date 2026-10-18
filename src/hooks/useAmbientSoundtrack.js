import { useCallback, useEffect, useRef, useState } from 'react';
import soundtrackUrl from '../../assets/mercor-ambient-02.mp3';
import { createPaperRustle } from '../audio/paperRustle';
import { createInterfaceSounds } from '../audio/interfaceSounds';

export default function useAmbientSoundtrack(showToast) {
  const audio = useRef(null);
  const attempt = useRef(0);
  const state = useRef({ muted: false, loading: false, started: false, playing: false });
  const [status, setStatus] = useState(state.current);
  const update = useCallback((next) => {
    state.current = { ...state.current, ...next };
    setStatus(state.current);
  }, []);

  const start = useCallback(async (explicit = false) => {
    let currentAttempt = attempt.current;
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
        const resources = { context, gain, soundtrackGain, paper, effects, source: null, bufferPromise: null, audible: false };
        resources.syncPlayback = () => {
          if (audio.current !== resources) return;
          // The small paper clips can be ready before the music download.
          // Open the shared output as soon as sound is enabled, so their first
          // crease isn't silently lost while the soundtrack is still loading.
          const audible = context.state === 'running' && !state.current.muted;
          const playing = !!resources.source && audible;
          if (audible !== resources.audible) {
            gain.gain.setTargetAtTime(audible ? 1 : 0, context.currentTime, audible ? 0.4 : 0.12);
            resources.audible = audible;
          }
          update({ playing, started: state.current.started || playing });
        };
        context.addEventListener('statechange', resources.syncPlayback);
        audio.current = resources;
      }
      const resources = audio.current;
      // A blocked resume() can stay pending indefinitely. Decode independently
      // and retry synchronously on activation, without holding the UI busy.
      void resources.context.resume().catch(error => {
        if (audio.current === resources && explicit && error.name !== 'NotAllowedError') {
          showToast('Sound could not start. Please try again.');
        }
      });
      if (state.current.loading) return;
      currentAttempt = ++attempt.current;
      update({ loading: !resources.source, muted: false });
      resources.syncPlayback();
      // Optional cues must not delay the soundtrack.
      void resources.paper.prime();
      void resources.effects.prime();
      resources.bufferPromise ??= fetch(soundtrackUrl)
        .then(response => {
          if (!response.ok) throw new Error('Soundtrack could not load');
          return response.arrayBuffer();
        })
        .then(buffer => resources.context.decodeAudioData(buffer))
        .catch(error => { resources.bufferPromise = null; throw error; });
      const buffer = await resources.bufferPromise;
      if (currentAttempt !== attempt.current || audio.current !== resources) return;
      if (!resources.source) {
        resources.source = resources.context.createBufferSource();
        resources.source.buffer = buffer;
        resources.source.loop = true;
        resources.source.connect(resources.soundtrackGain);
        resources.source.start();
      }
      update({ loading: false });
      resources.syncPlayback();
    } catch (error) {
      if (currentAttempt !== attempt.current) return;
      audio.current?.paper.silence();
      audio.current?.effects.silence();
      // Keep sound enabled when autoplay is blocked so the first gesture retries.
      const awaitingGesture = !explicit && error.name === 'NotAllowedError';
      update({ loading: false, playing: false, muted: !awaitingGesture });
      if (explicit) showToast('Sound could not start. Please try again.');
    }
  }, [showToast, update]);

  const toggle = useCallback(() => {
    if (state.current.playing || (state.current.loading && audio.current?.context.state === 'running')) {
      ++attempt.current;
      const resources = audio.current;
      if (resources) {
        resources.gain.gain.setTargetAtTime(0, resources.context.currentTime, 0.12);
        resources.audible = false;
        resources.paper.silence();
        resources.effects.silence();
      }
      update({ muted: true, loading: false, playing: false });
    } else start(true);
  }, [start, update]);

  const setPaperMotion = useCallback((previousProgress, progress) => {
    const resources = audio.current;
    if (state.current.muted || resources?.context.state !== 'running') return;
    resources.paper.setMotion(previousProgress, progress);
  }, []);

  const playEffect = useCallback(kind => {
    const resources = audio.current;
    if (state.current.muted || resources?.context.state !== 'running') return;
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
      if (state.current.muted || state.current.playing || event.target.closest?.('#soundToggle')) return;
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
        audio.current.context.removeEventListener('statechange', audio.current.syncPlayback);
        audio.current.paper.dispose();
        audio.current.effects.dispose();
        audio.current.source?.stop();
        audio.current.context.close().catch(() => {});
        audio.current = null;
      }
      // React StrictMode replays the effect; its new context needs a fresh start.
      state.current = { ...state.current, loading: false, started: false, playing: false };
    };
  }, [start]);

  const label = status.playing ? 'Mute sound' : status.started ? 'Unmute sound' : 'Enable sound';
  return { ...status, label, toggle, setPaperMotion, playCardFlip };
}
