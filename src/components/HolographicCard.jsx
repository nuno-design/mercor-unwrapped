import { useEffect, useId, useRef, useState } from 'react';
import { animate, motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react';
import { report } from '../report';
import HolographicFoil from './HolographicFoil';
import mercorCardBack from '../../assets/mercor-card-back.svg';
import './HolographicCard.css';

const number = new Intl.NumberFormat('en-US');
const clamp = value => Math.max(-1, Math.min(1, value));
const normalizeAngle = angle => ((angle % 360) + 360) % 360;
const isBack = angle => Math.round(angle / 180) % 2 !== 0;
const turnEase = [.22, .72, .22, 1];

export default function HolographicCard({ includeIncome, onFlip }) {
  const [flipped, setFlipped] = useState(false);
  const [dragging, setDragging] = useState(false);
  const stageRef = useRef(null);
  const gesture = useRef(null);
  const suppressClick = useRef(false);
  const hasEntered = useRef(false);
  const entering = useRef(false);
  const turnAnimation = useRef(null);
  const shimmerAnimation = useRef(null);
  const onFlipRef = useRef(onFlip);
  onFlipRef.current = onFlip;
  const inView = useInView(stageRef, { once: true, amount: .55, margin: '0px 0px -6% 0px' });
  const reduceMotion = useReducedMotion();
  const descriptionId = useId();
  const rotation = useMotionValue(0);
  const entrance = useMotionValue(0);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 190, damping: 22, mass: .65 });
  const springY = useSpring(y, { stiffness: 190, damping: 22, mass: .65 });
  const foil = useMotionValue(0);
  const hoverFoil = useSpring(foil, { stiffness: 130, damping: 24 });
  const entranceGlow = useTransform(entrance, [0, .12, .78, 1], [0, 1, 1, 0]);
  const foilOpacity = useTransform([hoverFoil, entranceGlow], ([hover, glow]) => Math.max(hover, glow));
  const lightX = useTransform([springX, entrance, entranceGlow], ([pointer, progress, glow]) => pointer * (1 - glow) + (progress * 2 - 1) * glow);
  const lightY = useTransform([springY, entrance, entranceGlow], ([pointer, progress, glow]) => pointer * (1 - glow) + (.7 - progress * 1.4) * glow);
  const shimmerX = useTransform(entrance, [0, 1], ['-130%', '130%']);
  const rotateX = useTransform(springY, [-1, 1], [18, -18]);
  const rotateY = useTransform(springX, [-1, 1], [-22, 22]);

  useEffect(() => {
    if (reduceMotion && entering.current) {
      turnAnimation.current?.stop();
      shimmerAnimation.current?.stop();
      rotation.set(0);
      entrance.set(1);
      entering.current = false;
    }
    if (!inView || hasEntered.current) return;
    hasEntered.current = true;
    if (reduceMotion) return;
    entering.current = true;
    onFlipRef.current?.();
    shimmerAnimation.current = animate(entrance, 1, { duration: 1.9, ease: 'linear' });
    turnAnimation.current = animate(rotation, 360, {
      duration: 1.9, ease: [.35, 0, .2, 1],
      onComplete: () => {
        rotation.set(0);
        entering.current = false;
      },
    });
  }, [inView, reduceMotion, rotation, entrance]);

  useEffect(() => () => {
    turnAnimation.current?.stop();
    shimmerAnimation.current?.stop();
  }, []);

  function stopEntrance() {
    hasEntered.current = true;
    entering.current = false;
    turnAnimation.current?.stop();
    shimmerAnimation.current?.stop();
    entrance.set(1);
  }

  function settle(target, sound = false) {
    stopEntrance();
    setFlipped(isBack(target));
    if (sound) onFlipRef.current?.();
    if (reduceMotion) { rotation.set(normalizeAngle(target)); return; }
    turnAnimation.current = animate(rotation, target, {
      duration: .75, ease: turnEase,
      onComplete: () => rotation.set(normalizeAngle(target)),
    });
  }

  function followPointer(event) {
    const drag = gesture.current;
    if (drag && event.pointerId === drag.pointerId) {
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.started) {
        if (event.pointerType === 'touch' && Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
          finishDrag(event, true);
          return;
        }
        if (Math.abs(dx) < 6) return;
        drag.started = true;
        suppressClick.current = true;
        setDragging(true);
        onFlipRef.current?.();
      }
      const angle = drag.startRotation + dx / drag.width * 180;
      rotation.set(angle);
      setFlipped(isBack(angle));
      x.set(clamp(dx / drag.width));
      y.set(clamp(dy / drag.width));
      return;
    }
    if (entering.current) return;
    if (event.pointerType === 'touch') { resetPointer(); return; }
    foil.set(1);
    if (reduceMotion) { resetTilt(); return; }
    const bounds = event.currentTarget.getBoundingClientRect();
    x.set(clamp((event.clientX - bounds.left) / bounds.width * 2 - 1));
    y.set(clamp((event.clientY - bounds.top) / bounds.height * 2 - 1));
  }
  function startDrag(event) {
    if (!event.isPrimary || event.button !== 0) return;
    stopEntrance();
    resetTilt();
    suppressClick.current = false;
    gesture.current = {
      pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
      startRotation: rotation.get(), width: event.currentTarget.clientWidth, started: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    foil.set(1);
  }
  function finishDrag(event, cancelled = false) {
    const drag = gesture.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    gesture.current = null;
    if (event.currentTarget.hasPointerCapture(drag.pointerId)) event.currentTarget.releasePointerCapture(drag.pointerId);
    setDragging(false);
    if (drag.started || cancelled) {
      suppressClick.current = true;
      settle(Math.round(rotation.get() / 180) * 180);
    }
    resetPointer();
  }
  function resetTilt() { x.set(0); y.set(0); }
  function resetPointer() {
    if (gesture.current || entering.current) return;
    resetTilt(); foil.set(0);
  }
  function showFocusFoil(event) {
    if (entering.current || !event.currentTarget.matches(':focus-visible')) return;
    resetTilt();
    foil.set(.7);
  }
  function flipCard(event) {
    // Pointer release also fires click: a drag must not turn the card twice.
    if (suppressClick.current && event.detail !== 0) {
      suppressClick.current = false;
      event.preventDefault();
      return;
    }
    settle(Math.round(rotation.get() / 180) * 180 + 180, true);
  }
  function onKeyDown(event) {
    if (event.key === 'Escape') {
      settle(Math.round(rotation.get() / 360) * 360, flipped);
      resetPointer();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      settle(Math.round(rotation.get() / 180) * 180 + (event.key === 'ArrowLeft' ? -180 : 180), true);
    }
  }

  const income = { value: `$${number.format(report.earnings)}`, label: 'Total earnings' };
  const stats = [
    { value: number.format(report.hours), label: 'Hours worked', x: 40 },
    { value: number.format(report.activeWeeks), label: 'Active weeks', x: 185 },
    { value: number.format(report.contracts), label: 'Contracts', x: 325 },
  ];
  const highlights = [...stats, ...(includeIncome ? [income] : [])];

  return <div ref={stageRef} className="holo-stage" data-bend="always">
    <button type="button" className={`holo-card-button${dragging ? ' is-dragging' : ''}`} data-ui-sound="card" aria-label={`Flip your Mercor Wrapped card ${flipped ? 'to your results' : 'to the back'}`} aria-pressed={flipped} aria-describedby={descriptionId}
      onPointerDown={startDrag} onPointerUp={finishDrag} onPointerEnter={followPointer} onPointerMove={followPointer} onPointerLeave={resetPointer}
      onPointerCancel={event => finishDrag(event, true)} onLostPointerCapture={event => finishDrag(event, true)} onBlur={resetPointer} onFocus={showFocusFoil}
      onClick={flipCard} onKeyDown={onKeyDown}>
      <motion.span className="holo-card-tilt" style={{
        rotateX: reduceMotion || dragging ? 0 : rotateX,
        rotateY: reduceMotion || dragging ? 0 : rotateY,
      }}>
        <motion.span className="holo-card-flipper" style={{ rotateY: rotation }}>
          <span className="holo-face holo-front" aria-hidden={flipped}>
            <HolographicFoil x={lightX} y={lightY} opacity={reduceMotion ? foil : foilOpacity} />
            <motion.span className="holo-entrance-shimmer" aria-hidden="true" style={{ x: shimmerX, opacity: entranceGlow }} />
            <svg className="holo-front-layout" viewBox="0 0 561 709" aria-hidden="true">
              <text className="holo-front-name" x="40" y="68.2305">{report.name}</text>
              <text className="holo-front-title">
                <tspan x="39" y="157.461">Mercor</tspan>
                <tspan x="39" y="205.461">Unwrapped</tspan>
                <tspan x="39" y="253.461">{report.year}</tspan>
              </text>
              {stats.map(item => <g key={item.label}>
                <text className="holo-stat-label" x={item.x} y="325.545">{item.label}</text>
                <text className="holo-stat-value" x={item.x} y="368.096">{item.value}</text>
              </g>)}
              {includeIncome && <g className="holo-income">
                <text className="holo-stat-label" x="40" y="429">{income.label}</text>
                <text className="holo-stat-value" x="40" y="471">{income.value}</text>
              </g>}
            </svg>
          </span>

          <span className="holo-face holo-back" aria-hidden={!flipped}>
            <img className="holo-back-art" src={mercorCardBack} alt="" draggable="false" />
            <HolographicFoil x={lightX} y={lightY} opacity={reduceMotion ? foil : foilOpacity} />
            <motion.span className="holo-entrance-shimmer" aria-hidden="true" style={{ x: shimmerX, opacity: entranceGlow }} />
          </span>
        </motion.span>
      </motion.span>
    </button>
    <span className="sr-only" id={descriptionId} aria-live="polite">{flipped ? 'Mercor logo with circular construction lines.' : `${report.name}’s Mercor Unwrapped ${report.year}. ${highlights.map(item => `${item.value} ${item.label.toLowerCase()}`).join(', ')}.`} Drag left or right to turn. Press Enter, Space, or an arrow key to flip; Escape returns to the front.</span>
  </div>;
}
