import { motion, useTransform } from 'motion/react';
import './HolographicFoil.css';

/** Always-visible etched lines with reflections that appear as the card tilts. */
export default function HolographicFoil({ x, y, opacity }) {
  // Opposing reflection directions make the printed foil change with its angle.
  const lightX = useTransform(x, [-1, 1], ['0%', '100%']);
  const lightY = useTransform(y, [-1, 1], ['0%', '100%']);
  const foilX = useTransform(x, [-1, 1], ['18%', '82%']);
  const foilY = useTransform(y, [-1, 1], ['82%', '18%']);
  const reverseX = useTransform(x, [-1, 1], ['82%', '18%']);
  const reverseY = useTransform(y, [-1, 1], ['20%', '80%']);
  const angle = useTransform([x, y], ([px, py]) => `${118 + px * 12 - py * 8}deg`);

  return <motion.span className="holo-foil" aria-hidden="true" style={{
    '--foil-x': foilX,
    '--foil-y': foilY,
    '--foil-reverse-x': reverseX,
    '--foil-reverse-y': reverseY,
    '--foil-light-x': lightX,
    '--foil-light-y': lightY,
    '--foil-angle': angle,
    '--foil-active': opacity,
  }}>
    <span className="holo-foil__spectrum" />
    <span className="holo-foil__etching" />
    <span className="holo-foil__grain" />
    <span className="holo-foil__reflection" />
    <span className="holo-foil__edge" />
  </motion.span>;
}
