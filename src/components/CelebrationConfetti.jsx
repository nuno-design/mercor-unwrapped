import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useReducedMotion } from 'motion/react';
import { playMercorConfetti } from '../animation/mercorConfetti';
import './CelebrationConfetti.css';

export default function CelebrationConfetti({ triggerRef, enabled }) {
  const canvasRef = useRef(null);
  const hasCelebrated = useRef(false);
  const [active, setActive] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!enabled || reducedMotion || hasCelebrated.current || !triggerRef.current) return;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.6)) return;
      hasCelebrated.current = true;
      observer.disconnect();
      setActive(true);
    }, {
      threshold: 0.6,
      rootMargin: `-${window.innerHeight * 0.08}px 0px -${window.innerHeight * 0.18}px 0px`,
    });
    observer.observe(triggerRef.current);
    return () => observer.disconnect();
  }, [enabled, reducedMotion, triggerRef]);

  useEffect(() => {
    if (reducedMotion || !enabled) { setActive(false); return; }
    if (!active || !canvasRef.current) return;
    return playMercorConfetti(canvasRef.current, () => setActive(false));
  }, [active, enabled, reducedMotion]);

  // Escape section clipping and 3D transforms so the burst fills the viewport.
  return active && !reducedMotion ? createPortal(
    <canvas ref={canvasRef} className="celebration-confetti" aria-hidden="true" />,
    document.body,
  ) : null;
}
