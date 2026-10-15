import { motion, useReducedMotion } from 'motion/react';

export default function Reveal({ as = 'div', delay = 0, children, ...props }) {
  const reduceMotion = useReducedMotion();
  const Component = motion[as];
  return (
    <Component
      initial={reduceMotion ? false : { opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2, margin: '0px 0px -8% 0px' }}
      transition={{ duration: reduceMotion ? 0 : 0.8, delay: reduceMotion ? 0 : delay, ease: [0.22, 0.72, 0.22, 1] }}
      {...props}
    >
      {children}
    </Component>
  );
}
