import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import './Illustration3D.css';
import { illustrationModels, illustrationLabels } from './illustrationModels';

export default function Illustration3D({ model, fallbackSrc }) {
  const hostRef = useRef(null);
  const mountRef = useRef(null);
  const playedEntrances = useRef(new Set());
  const [ready, setReady] = useState(false);
  const reduceMotion = useReducedMotion();
  const framePadding = 0.08;

  useEffect(() => {
    setReady(false);
    let cancelled = false;
    let started = false;
    let cleanup = () => {};
    const observer = new IntersectionObserver(entries => {
      if (started || !entries.some(entry => entry.isIntersecting)) return;
      started = true;
      import('./illustrationScene.js').then(({ createIllustrationScene }) => {
        if (cancelled) return;
        cleanup = createIllustrationScene(mountRef.current, {
          ...illustrationModels[model],
          framePadding,
          interactionElement: hostRef.current,
          reducedMotion: !!reduceMotion,
          playEntrance: !playedEntrances.current.has(model),
          onEntrance: () => playedEntrances.current.add(model),
          onReady: () => { if (!cancelled) setReady(true); },
          onError: () => { if (!cancelled) setReady(false); },
        });
      }).catch(() => { if (!cancelled) setReady(false); });
    }, { rootMargin: '480px' });
    observer.observe(hostRef.current);
    return () => {
      cancelled = true;
      observer.disconnect();
      cleanup();
    };
  }, [reduceMotion, model, framePadding]);

  return <div ref={hostRef} className={`story-art illustration-3d${ready ? ' illustration-3d--ready' : ''}`}
    role={ready ? 'group' : undefined} tabIndex={ready ? 0 : -1}
    aria-label={`${illustrationLabels[model]}. Hover to explore, or touch on mobile. Arrow keys turn; Escape resets.`}>
    <img className="illustration-3d__fallback" src={fallbackSrc} width="520" height="520" alt="" />
    <div className="illustration-3d__canvas" ref={mountRef} aria-hidden="true" style={{ inset: `${-framePadding * 100}%` }} />
  </div>;
}
