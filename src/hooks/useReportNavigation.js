import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import Lenis from 'lenis';
import { publishScrollFrame } from '../animation/scrollFrame';

export default function useReportNavigation(reportRef, contentKey) {
  const reduceMotion = useReducedMotion();
  const lenis = useRef(null);
  const activeIndex = useRef(0);
  const [activeSection, setActiveSection] = useState('Mercor Wrapped 2026');
  const [activeSectionId, setActiveSectionId] = useState('intro');

  const scrollToSection = useCallback((id, updateHistory = true) => {
    const target = document.getElementById(id);
    if (!target) return;
    if (updateHistory && window.location.hash !== `#${id}`) window.history.pushState(null, '', `#${id}`);
    if (lenis.current) lenis.current.scrollTo(target, { offset: -12, duration: 1.05 });
    else target.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'start' });
  }, [reduceMotion]);

  useEffect(() => {
    if (reduceMotion) return;
    const instance = new Lenis({ autoRaf: false, lerp: 0.085, smoothWheel: true, syncTouch: false, anchors: false });
    lenis.current = instance;
    let frame;
    function animate(time) {
      instance.raf(time);
      publishScrollFrame(time, window.scrollY);
      frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      instance.destroy();
      lenis.current = null;
    };
  }, [reduceMotion]);

  useEffect(() => {
    const sections = Array.from(reportRef.current.querySelectorAll('.nav-section'));
    let frame = 0;
    function updateActive() {
      frame = 0;
      let selected = 0;
      let tone = 'dark';
      const controls = document.querySelector('.site-controls')?.getBoundingClientRect();
      const controlY = controls ? controls.top + controls.height / 2 : 38;
      sections.forEach((section, index) => {
        const { top, height } = section.getBoundingClientRect();
        if (top <= window.innerHeight * 0.35) selected = index;
        if (top <= controlY) {
          tone = section.dataset.tone;
          // The cover becomes pale before the first white content section.
          if (section.classList.contains('report-cover') && (controlY - top) / height >= 0.64) tone = 'light';
          // The closing fades from white into the same deep violet as the cover.
          if (section.dataset.darkFrom && (controlY - top) / height >= Number(section.dataset.darkFrom)) tone = 'dark';
        }
      });
      activeIndex.current = selected;
      if (document.body.dataset.tone !== tone) document.body.dataset.tone = tone;
      setActiveSection(sections[selected].dataset.label);
      setActiveSectionId(sections[selected].id);
    }
    function queueUpdate() {
      if (!frame) frame = requestAnimationFrame(updateActive);
    }
    function onKeyDown(event) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('button, a, input, textarea, select, [contenteditable="true"]')) return;
      const direction = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[event.key];
      if (!direction) return;
      event.preventDefault();
      const index = Math.max(0, Math.min(sections.length - 1, activeIndex.current + direction));
      scrollToSection(sections[index].id);
    }
    const onHistory = () => scrollToSection(window.location.hash.slice(1) || 'intro', false);
    window.addEventListener('scroll', queueUpdate, { passive: true });
    window.addEventListener('resize', queueUpdate);
    window.addEventListener('popstate', onHistory);
    window.addEventListener('hashchange', onHistory);
    document.addEventListener('keydown', onKeyDown);
    updateActive();
    const initialFrame = requestAnimationFrame(() => {
      if (window.location.hash) {
        const target = document.getElementById(window.location.hash.slice(1));
        if (target) {
          if (lenis.current) lenis.current.scrollTo(target, { immediate: true, offset: -12 });
          else target.scrollIntoView({ behavior: 'instant' });
        }
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(initialFrame);
      window.removeEventListener('scroll', queueUpdate);
      window.removeEventListener('resize', queueUpdate);
      window.removeEventListener('popstate', onHistory);
      window.removeEventListener('hashchange', onHistory);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [reportRef, scrollToSection, contentKey]);

  return { activeSection, activeSectionId, scrollToSection };
}
