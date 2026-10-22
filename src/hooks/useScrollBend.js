import { useLayoutEffect } from 'react';
import { useReducedMotion } from 'motion/react';
import { subscribeScrollFrame } from '../animation/scrollFrame';
import { getScrollBend } from '../animation/scrollBend';
import './useScrollBend.css';

// Offset geometry stays stable while the rendered surface rotates in 3D.
function documentTop(element) {
  let top = 0;
  for (let node = element; node; node = node.offsetParent) top += node.offsetTop;
  return top;
}

export default function useScrollBend(reportRef, contentKey) {
  const reducedMotion = useReducedMotion();

  useLayoutEffect(() => {
    const report = reportRef.current;
    if (!report || reducedMotion) return;
    const surfaces = [...report.querySelectorAll('[data-bend]')];
    const containers = [...report.querySelectorAll('[data-bend-space]')];
    let geometry = [];
    let spaces = [];
    let viewportHeight = 0;
    let maxScroll = 0;
    let compact = false;
    let dirty = true;
    let previousScroll = -1;
    let disposed = false;

    function measure() {
      compact = window.innerWidth <= 760;
      viewportHeight = window.innerHeight;
      maxScroll = Math.max(0, document.documentElement.scrollHeight - viewportHeight);
      geometry = surfaces.map(element => {
        const style = getComputedStyle(element);
        const insetTop = parseFloat(style.paddingTop) || 0;
        const insetBottom = parseFloat(style.paddingBottom) || 0;
        return {
          element,
          // Fold at the content edge, excluding the section's breathing room.
          top: documentTop(element) + insetTop,
          height: Math.max(0, element.offsetHeight - insetTop - insetBottom),
          insetTop,
          enabled: element.dataset.bend === 'always' || element.dataset.bend === (compact ? 'cell' : 'row'),
        };
      });
      spaces = containers.map(element => ({ element, top: documentTop(element) }));
      dirty = false;
    }

    function update(_time, position = window.scrollY) {
      if (disposed) return;
      if (!dirty && position === previousScroll) return;
      if (dirty) measure();
      const scroll = Math.max(0, Math.min(maxScroll, position));
      spaces.forEach(({ element, top }) => {
        element.style.setProperty('--bend-eye', `${scroll + viewportHeight / 2 - top}px`);
      });
      geometry.forEach(({ element, top, height, insetTop, enabled }) => {
        const pose = enabled
          ? getScrollBend({ top, height, viewportHeight, scroll, maxScroll, compact })
          : { angle: 0, scale: 1, origin: 50 };
        element.style.setProperty('--bend-angle', `${pose.angle.toFixed(3)}deg`);
        element.style.setProperty('--bend-scale', pose.scale.toFixed(5));
        element.style.setProperty('--bend-origin', `${insetTop + height * pose.origin / 100}px`);
      });
      previousScroll = position;
    }

    function invalidate() { dirty = true; update(); }
    const observer = new ResizeObserver(invalidate);
    observer.observe(report);
    surfaces.forEach(element => observer.observe(element));
    const unsubscribe = subscribeScrollFrame(update);
    window.addEventListener('resize', invalidate, { passive: true });
    document.fonts.ready.then(() => { if (!disposed) invalidate(); });
    report.classList.add('scroll-bend-enabled');
    update();

    return () => {
      disposed = true;
      unsubscribe();
      observer.disconnect();
      window.removeEventListener('resize', invalidate);
      report.classList.remove('scroll-bend-enabled');
      surfaces.forEach(element => {
        for (const property of ['--bend-angle', '--bend-scale', '--bend-origin']) element.style.removeProperty(property);
      });
      containers.forEach(element => element.style.removeProperty('--bend-eye'));
    };
  }, [reportRef, reducedMotion, contentKey]);
}
