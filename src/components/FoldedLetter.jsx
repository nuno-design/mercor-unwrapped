import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import './FoldedLetter.css';

/** The DOM letter remains the accessible source and the no-WebGL fallback. */
export default function FoldedLetter({ children, onFoldMotion }) {
  const hostRef = useRef(null);
  const letterRef = useRef(null);
  const canvasRef = useRef(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const host = hostRef.current;
    if (reducedMotion) {
      host.classList.remove('fold-pending');
      return;
    }
    let cancelled = false;
    let dispose = () => {};
    Promise.all([import('./letterScene.js'), document.fonts.ready]).then(async ([{ createLetterScene }]) => {
      if (cancelled) return;
      const cleanup = createLetterScene(host, letterRef.current, canvasRef.current, onFoldMotion);
      if (cancelled) cleanup();
      else dispose = cleanup;
    }).catch(() => {
      if (!cancelled) host.classList.remove('fold-pending', 'fold-ready', 'fold-open');
    });
    return () => { cancelled = true; dispose(); };
  }, [reducedMotion, onFoldMotion]);

  return (
    <div className="folded-letter fold-pending" ref={hostRef}>
      <article className="letter-card" ref={letterRef} aria-label="A note from Mercor CEO Brendan Foody">
        {children}
      </article>
      <div className="letter-canvas" ref={canvasRef} aria-hidden="true" />
    </div>
  );
}
