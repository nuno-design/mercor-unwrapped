import { useId, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react';
import { report } from '../report';
import HolographicFoil from './HolographicFoil';
import mercorCardBack from '../../assets/mercor-card-back.svg';
import './HolographicCard.css';

const number = new Intl.NumberFormat('en-US');

export default function HolographicCard({ includeIncome, onFlip }) {
  const [flipped, setFlipped] = useState(false);
  const reduceMotion = useReducedMotion();
  const descriptionId = useId();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 190, damping: 22, mass: .65 });
  const springY = useSpring(y, { stiffness: 190, damping: 22, mass: .65 });
  const foil = useMotionValue(0);
  const foilOpacity = useSpring(foil, { stiffness: 130, damping: 24 });
  const rotateX = useTransform(springY, [-1, 1], [18, -18]);
  const rotateY = useTransform(springX, [-1, 1], [-22, 22]);

  function followPointer(event) {
    if (event.pointerType === 'touch') { resetPointer(); return; }
    foil.set(1);
    if (reduceMotion) { resetTilt(); return; }
    const bounds = event.currentTarget.getBoundingClientRect();
    x.set(Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1)));
    y.set(Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1)));
  }
  function resetTilt() { x.set(0); y.set(0); }
  function resetPointer() { resetTilt(); foil.set(0); }
  function showFocusFoil(event) {
    if (!event.currentTarget.matches(':focus-visible')) return;
    resetTilt();
    foil.set(.7);
  }
  function flipCard() {
    setFlipped(value => !value);
    onFlip?.();
  }
  function onKeyDown(event) {
    if (event.key === 'Escape') {
      if (flipped) { setFlipped(false); onFlip?.(); }
      resetPointer();
    }
  }

  const income = { value: `$${number.format(report.earnings)}`, label: 'Total earnings' };
  const stats = [
    { value: number.format(report.hours), label: 'Hours worked', x: 40 },
    { value: number.format(report.activeWeeks), label: 'Active weeks', x: 185 },
    { value: number.format(report.contracts), label: 'Contracts', x: 325 },
  ];
  const highlights = [...stats, ...(includeIncome ? [income] : [])];

  return <div className="holo-stage" data-bend="always">
    <button type="button" className="holo-card-button" data-ui-sound="card" aria-label={`Flip your Mercor Wrapped card ${flipped ? 'to your results' : 'to the back'}`} aria-pressed={flipped} aria-describedby={descriptionId}
      onPointerEnter={followPointer} onPointerMove={followPointer} onPointerLeave={resetPointer} onPointerCancel={resetPointer} onBlur={resetPointer} onFocus={showFocusFoil}
      onClick={flipCard} onKeyDown={onKeyDown}>
      <motion.span className="holo-card-tilt" style={{
        rotateX: reduceMotion ? 0 : rotateX,
        rotateY: reduceMotion ? 0 : rotateY,
      }}>
        <motion.span className="holo-card-flipper" animate={{ rotateY: flipped ? 180 : 0 }} transition={{ duration: reduceMotion ? 0 : .85, ease: [.22, .72, .22, 1] }}>
          <span className="holo-face holo-front" aria-hidden={flipped}>
            <HolographicFoil x={springX} y={springY} opacity={reduceMotion ? foil : foilOpacity} />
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
            <HolographicFoil x={springX} y={springY} opacity={reduceMotion ? foil : foilOpacity} />
          </span>
        </motion.span>
      </motion.span>
    </button>
    <span className="sr-only" id={descriptionId} aria-live="polite">{flipped ? 'Mercor logo with circular construction lines.' : `${report.name}’s Mercor Unwrapped ${report.year}. ${highlights.map(item => `${item.value} ${item.label.toLowerCase()}`).join(', ')}.`} Press Enter or Space to flip; Escape returns to the front.</span>
  </div>;
}
