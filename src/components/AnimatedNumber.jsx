import { useEffect, useRef } from 'react';
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from 'motion/react';

const formatter = new Intl.NumberFormat('en-US');
// Ease out with zero velocity and acceleration at the end for a gentle settle.
const settleEase = progress => 1 - (1 - progress) ** 5;

export default function AnimatedNumber({ value, prefix = '', suffix = '', as: Tag = 'strong', className = 'metric-value', delay = 0 }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.6, margin: '0px 0px -8% 0px' });
  const reduceMotion = useReducedMotion();
  const count = useMotionValue(0);
  const fraction = formatter.formatToParts(value).find(part => part.type === 'fraction');
  const precision = 10 ** (fraction?.value.length ?? 0);
  const formatted = `${prefix}${formatter.format(value)}${suffix}`;
  const display = useTransform(count, current => `${prefix}${formatter.format(Math.round(current * precision) / precision)}${suffix}`);

  useEffect(() => {
    if (reduceMotion) {
      count.set(value);
      return;
    }
    if (!inView) return;
    const animation = animate(count, value, {
      duration: 2.2,
      delay,
      ease: settleEase,
    });
    return () => animation.stop();
  }, [count, value, inView, reduceMotion, delay]);

  return (
    <Tag ref={ref} className={className} data-counter-value={value} data-counter-leading={formatted.charAt(0)}>
      <span className="sr-only animated-number__static">{formatted}</span>
      <span className="animated-number__visual" aria-hidden="true">
        <span className="animated-number__sizer">{formatted}</span>
        <motion.span className="animated-number__count">{display}</motion.span>
      </span>
    </Tag>
  );
}
