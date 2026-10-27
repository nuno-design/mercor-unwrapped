import { useLayoutEffect, useRef } from 'react';
import { useMotionValue } from 'motion/react';
import { YEAR } from '../report';
import HolographicFoil from './HolographicFoil';
import briefcaseArt from '../../assets/mercor-card-briefcase.svg';
import './CardFront.css';

export const CARD_WIDTH = 561;
export const CARD_HEIGHT = 709;

const cardLabels = {
  experts: 'Experts', reach: 'Countries', hours: 'Hours training AI',
  'first-year': `New Experts (${YEAR})`,
  streak: 'Consistency', 'multiple-certifications': 'Mercor certifications',
  certification: 'Certification', academy: 'Mercor Academy',
  'personal-vouches': 'People vouched for', started: 'Your start', 'earner-rank': 'Earner rank',
};
const columns = [{ x: 40, width: 228 }, { x: 293, width: 228 }];
const personalColumns = [{ x: 40, width: 265 }, { x: 325, width: 196 }];

function CardStat({ item, x, labelY, valueY, width }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    let cancelled = false;
    function fit() {
      if (cancelled || !ref.current) return;
      for (const text of ref.current.querySelectorAll('text')) {
        text.removeAttribute('textLength');
        if (text.getComputedTextLength() > width) text.setAttribute('textLength', width);
      }
    }
    fit();
    document.fonts.ready.then(fit);
    return () => { cancelled = true; };
  }, [item.value, item.caption, item.id, width]);
  return <g ref={ref} data-card-stat={item.id}>
    <text className="holo-stat-label" x={x} y={labelY} lengthAdjust="spacingAndGlyphs">{cardLabels[item.id] || item.caption}</text>
    <text className="holo-stat-value" x={x} y={valueY} lengthAdjust="spacingAndGlyphs">{item.value}</text>
  </g>;
}

// Both the interactive card and its export render this same face. The export
// uses the resting foil finish; the interactive card supplies moving light.
export function CardFrontFace({ model, x, y, opacity, children, ref, ...props }) {
  const restingX = useMotionValue(0);
  const restingY = useMotionValue(0);
  const restingOpacity = useMotionValue(0);
  const hasFullSecondRow = model.highlights.length >= 4;
  return <span ref={ref} className="holo-face holo-front" {...props}>
    <img className={`holo-front-illustration${hasFullSecondRow ? ' holo-front-illustration--lowered' : ''}`} src={briefcaseArt} alt="" aria-hidden="true" />
    <HolographicFoil x={x ?? restingX} y={y ?? restingY} opacity={opacity ?? restingOpacity} />
    {children}
    <CardFront model={model} />
  </span>;
}

export default function CardFront({ model }) {
  const statColumns = model.mode === 'personal' ? personalColumns : columns;
  const highlights = model.mode === 'mercor'
    ? ['experts', 'hours', 'first-year', 'reach'].map(id => model.highlights.find(item => item.id === id)).filter(Boolean)
    : model.highlights;
  return <svg className="holo-front-layout" xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${CARD_WIDTH} ${CARD_HEIGHT}`} width={CARD_WIDTH} height={CARD_HEIGHT} aria-hidden="true">
    <text className={`holo-front-name${model.mode === 'mercor' ? ' holo-front-name--overline' : ''}`} x="40" y="68.2305">{model.name}</text>
    <text className="holo-front-title">
      <tspan x="39" y="157.461">Mercor</tspan>
      <tspan x="39" y="205.461">Unwrapped</tspan>
      <tspan x="39" y="253.461">{model.year}</tspan>
    </text>
    {highlights.slice(0, statColumns.length).map((item, index) => <CardStat key={item.id} item={item} {...statColumns[index]} labelY={325.545} valueY={368.096} />)}
    {highlights.slice(statColumns.length).map((item, index) => <CardStat key={item.id} item={item} {...statColumns[index]} labelY={429} valueY={471} />)}
  </svg>;
}
