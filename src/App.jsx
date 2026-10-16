import { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import SiteControls from './components/SiteControls';
import { Cover, Earnings, Work, ProjectAndReferrals, CommunityAndBenchmarks } from './components/ReportSections';
import ClosingSection from './components/ClosingSection';
import ViewportBlur from './components/ViewportBlur';
import useAmbientSoundtrack from './hooks/useAmbientSoundtrack';
import useReportNavigation from './hooks/useReportNavigation';
import useScrollBend from './hooks/useScrollBend';
import { report, buildShareSummary } from './report';
import { shareContent } from './lib/share';

export default function App() {
  const reportRef = useRef(null);
  const toastTimer = useRef(null);
  const [toast, setToast] = useState('');
  const [includeIncome, setIncludeIncome] = useState(false);
  const showToast = useCallback(message => {
    clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(''), 2400);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  const share = useCallback(async () => {
    try {
      const result = await shareContent({ title: `Mercor Wrapped ${report.year}`, text: buildShareSummary({ includeIncome }) });
      if (result === 'shared') showToast('Results shared');
      if (result === 'copied') showToast('Summary copied');
    } catch {
      showToast('Sharing was not available.');
    }
  }, [includeIncome, showToast]);
  const shareReferral = useCallback(async () => {
    if (!report.referralUrl) return;
    try {
      const result = await shareContent({ title: 'Find remote work with Mercor', url: report.referralUrl });
      if (result === 'shared') showToast('Referral link shared');
      if (result === 'copied') showToast('Referral link copied');
    } catch {
      showToast('Sharing was not available.');
    }
  }, [showToast]);
  const sound = useAmbientSoundtrack(showToast);
  const { activeSection } = useReportNavigation(reportRef);
  useScrollBend(reportRef);

  return <MotionConfig reducedMotion="user">
    <SiteControls sound={sound} onShare={share} />
    <main ref={reportRef} id="report" aria-label={`Mercor Wrapped ${report.year}`}>
      <Cover onFoldMotion={sound.setPaperMotion} />
      <Earnings />
      <Work />
      <ProjectAndReferrals />
      <CommunityAndBenchmarks />
      <ClosingSection onShare={share} includeIncome={includeIncome} onIncludeIncomeChange={setIncludeIncome} onShareReferral={shareReferral} onCardFlip={sound.playCardFlip} />
    </main>
    <ViewportBlur />
    <div className={`toast${toast ? ' show' : ''}`} role="status" aria-live="polite">{toast}</div>
    <div className="sr-only" aria-live="polite">{activeSection}</div>
  </MotionConfig>;
}
