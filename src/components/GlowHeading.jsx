import { useEffect, useRef } from 'react';
import { motion, useMotionTemplate, useReducedMotion, useSpring } from 'motion/react';

import './GlowHeading.css';

const followSpring = { stiffness: 240, damping: 30, mass: 0.45 };

export default function GlowHeading({ as = 'h2', lines, className = '', lineClassName = '', inkStops }) {
  const Heading = motion[as];
  const headingRef = useRef(null);
  const sheenRef = useRef(null);
  const hasEntered = useRef(false);
  const glowActive = useRef(false);
  const reducedMotion = useReducedMotion();
  const glowX = useSpring(0, followSpring);
  const glowY = useSpring(0, followSpring);
  const glowOpacity = useSpring(0, { stiffness: 170, damping: 25 });
  const glowLeft = useMotionTemplate`${glowX}px`;
  const glowTop = useMotionTemplate`${glowY}px`;
  const words = lines;
  const stops = inkStops ?? lines.map((_, index) => 1 - .32 * index / lines.length).concat(.68);

  function followGlow(event, entering = false) {
    const heading = headingRef.current;
    if (!heading || (!entering && !glowActive.current)) return;
    const bounds = heading.getBoundingClientRect();
    // Map the pointer into the heading's local space, including its entrance scale.
    const x = (event.clientX - bounds.left) * heading.offsetWidth / Math.max(bounds.width, 1);
    const y = (event.clientY - bounds.top) * heading.offsetHeight / Math.max(bounds.height, 1);
    if (entering || reducedMotion) {
      glowX.jump(x);
      glowY.jump(y);
    } else {
      glowX.set(x);
      glowY.set(y);
    }
    if (entering) {
      stopSheen();
      glowActive.current = true;
      if (reducedMotion) glowOpacity.jump(1);
      else glowOpacity.set(1);
    }
  }

  function hideGlow() {
    glowActive.current = false;
    if (reducedMotion) glowOpacity.jump(0);
    else glowOpacity.set(0);
  }

  function stopSheen() {
    sheenRef.current?.forEach(animation => animation.cancel());
    sheenRef.current = null;
  }

  function playSheen(delay = 0) {
    const heading = headingRef.current;
    if (reducedMotion || document.hidden || glowActive.current || !heading?.animate || sheenRef.current) return;
    const frames = [
      { backgroundPosition: '150% 0%, 0% 0%' },
      { backgroundPosition: '-50% 0%, 0% 0%' },
    ];
    const animations = [...heading.querySelectorAll('.glow-heading-ink')]
      .map(ink => ink.animate(frames, { duration: 2400, delay, easing: 'cubic-bezier(.25, .1, .25, 1)' }));
    sheenRef.current = animations;
    animations.at(-1).onfinish = () => { if (sheenRef.current === animations) sheenRef.current = null; };
  }

  useEffect(() => {
    if (reducedMotion) stopSheen();
  }, [reducedMotion]);

  useEffect(() => {
    const reset = () => {
      stopSheen();
      glowActive.current = false;
      glowOpacity.jump(0);
    };
    const onVisibility = () => { if (document.hidden) reset(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', reset);
    return () => {
      reset();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', reset);
    };
  }, [glowOpacity]);

  return <Heading ref={headingRef} className={`glow-heading ${className}`} aria-label={lines.join(' ')}
    style={{ '--heading-glow-x': glowLeft, '--heading-glow-y': glowTop, '--heading-glow-opacity': glowOpacity }}
    initial={reducedMotion ? false : { opacity: 0, y: 30, scale: 0.985 }}
    whileInView={{ opacity: 1, y: 0, scale: 1 }}
    viewport={{ once: true, amount: 0.45 }}
    transition={{ duration: reducedMotion ? 0 : 1.3, ease: [0.22, 0.72, 0.22, 1] }}
    onViewportEnter={() => {
      if (hasEntered.current) return;
      hasEntered.current = true;
      playSheen(450);
    }}
    onPointerEnter={event => {
      if (event.pointerType !== 'touch') followGlow(event, true);
    }}
    onPointerMove={event => {
      if (event.pointerType !== 'touch' || glowActive.current) followGlow(event, !glowActive.current);
    }}
    onPointerLeave={hideGlow}
    onPointerDown={event => followGlow(event, true)}
    onPointerUp={event => { if (event.pointerType === 'touch') hideGlow(); }}
    onPointerCancel={hideGlow}>
    {words.map((word, index) =>
      <span key={word} className={`glow-heading-line ${lineClassName}`}>
        <span className="glow-heading-ink" style={{ '--heading-ink-top': `rgba(255, 255, 255, ${stops[index]})`, '--heading-ink-bottom': `rgba(255, 255, 255, ${stops[index + 1]})` }}>{word}</span>
      </span>,
    )}
    <span className="glow-heading-overlay" aria-hidden="true">
      {words.map(word =>
        <span key={word} className={`glow-heading-line ${lineClassName}`}>{word}</span>,
      )}
    </span>
  </Heading>;
}
