import { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import SiteControls from './components/SiteControls';
import { Cover, Earnings, Work, ProjectAndReferrals, CommunityAndBenchmarks } from './components/ReportSections';
import useAmbientSoundtrack from './hooks/useAmbientSoundtrack';
import useReportNavigation from './hooks/useReportNavigation';

export default function App() {
  const reportRef = useRef(null);
  const toastTimer = useRef(null);
  const [toast, setToast] = useState('');
  const showToast = useCallback(message => {
    clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(''), 2400);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  const sound = useAmbientSoundtrack(showToast);
  const { activeSection } = useReportNavigation(reportRef);

  return <MotionConfig reducedMotion="user">
    <SiteControls sound={sound} showToast={showToast} />
    <main ref={reportRef} id="report" aria-label="Mercor Wrapped 2026">
      <Cover onFoldMotion={sound.setPaperMotion} />
      <Earnings />
      <Work />
      <ProjectAndReferrals />
      <CommunityAndBenchmarks />
    </main>
    <div className={`toast${toast ? ' show' : ''}`} role="status" aria-live="polite">{toast}</div>
    <div className="sr-only" aria-live="polite">{activeSection}</div>
  </MotionConfig>;
}
