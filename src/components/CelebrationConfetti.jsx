import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useReducedMotion } from 'motion/react';
import { playMercorConfetti } from '../animation/mercorConfetti';
import './CelebrationConfetti.css';

export default function CelebrationConfetti({ triggerRef, enabled }) {
  const canvasRef = useRef(null);
  const [active, setActive] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!enabled || reducedMotion || !triggerRef.current) return;
    let armed = true;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        // Re-arm only after the heading fully leaves the viewport, so small
        // scroll movements around the trigger point cannot restart the burst.
        if (!entry.isIntersecting) {
          armed = true;
          setActive(false);
        } else if (armed && entry.intersectionRatio >= 0.6) {
          armed = false;
          setActive(true);
        }
      }
    }, {
      threshold: [0, 0.6],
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
