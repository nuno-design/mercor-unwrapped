import { useEffect, useRef } from 'react';
import { motion, useMotionTemplate, useReducedMotion, useSpring } from 'motion/react';
import './GlowMark.css';

const followSpring = { stiffness: 240, damping: 30, mass: 0.45 };

export default function GlowMark({ src, alt, className = '', width, height }) {
  const markRef = useRef(null);
  const active = useRef(false);
  const reducedMotion = useReducedMotion();
  const x = useSpring(0, followSpring);
  const y = useSpring(0, followSpring);
  const opacity = useSpring(0, { stiffness: 170, damping: 25 });
  const glowX = useMotionTemplate`${x}px`;
  const glowY = useMotionTemplate`${y}px`;

  function follow(event) {
    const mark = markRef.current;
    const bounds = mark.getBoundingClientRect();
    const localX = (event.clientX - bounds.left) * mark.offsetWidth / Math.max(bounds.width, 1);
    const localY = (event.clientY - bounds.top) * mark.offsetHeight / Math.max(bounds.height, 1);
    const position = reducedMotion || !active.current ? 'jump' : 'set';
    x[position](localX);
    y[position](localY);
    active.current = true;
    opacity[reducedMotion ? 'jump' : 'set'](1);
  }

  function hide() {
    active.current = false;
    opacity[reducedMotion ? 'jump' : 'set'](0);
  }

  useEffect(() => {
    const reset = () => { active.current = false; opacity.jump(0); };
    const onVisibility = () => { if (document.hidden) reset(); };
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [opacity]);

  return <motion.span ref={markRef} className={`glow-mark ${className}`}
    style={{ '--mark-glow-x': glowX, '--mark-glow-y': glowY, '--mark-glow-opacity': opacity }}
    onPointerEnter={event => { if (event.pointerType !== 'touch') follow(event); }}
    onPointerMove={event => { if (event.pointerType !== 'touch' || active.current) follow(event); }}
    onPointerLeave={hide} onPointerCancel={hide} onPointerDown={follow}
    onPointerUp={event => { if (event.pointerType === 'touch') hide(); }}>
    <img className="glow-mark-image" src={src} alt={alt} width={width} height={height} draggable="false" />
    <span className="glow-mark-halo" aria-hidden="true">
      <img className="glow-mark-image" src={src} alt="" width={width} height={height} draggable="false" />
    </span>
  </motion.span>;
}
