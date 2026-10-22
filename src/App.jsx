import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import SiteControls from './components/SiteControls';
import { Cover, ReportChapter } from './components/ReportSections';
import ClosingSection from './components/ClosingSection';
import ShareDialog from './components/ShareDialog';
import ViewportBlur from './components/ViewportBlur';
import useAmbientSoundtrack from './hooks/useAmbientSoundtrack';
import useReportNavigation from './hooks/useReportNavigation';
import useScrollBend from './hooks/useScrollBend';
import { buildReport, buildShareModel } from './report';
import { demoExpert, demoCohorts } from './demoReport';
import { shareContent } from './lib/share';
import { trackReportEvent, trackReportOpen } from './lib/analytics';

const readMode = () => new URLSearchParams(window.location.search).get('view') === 'mercor' ? 'mercor' : 'personal';

export default function App() {
  const reportRef = useRef(null);
  const toastTimer = useRef(null);
  const [mode, setMode] = useState(readMode);
  // Rank starts visible on every page load; hiding it lasts until refresh.
  const [hideEarnerRank, setHideEarnerRank] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [toast, setToast] = useState('');
  const report = useMemo(() => buildReport({ mode, expert: demoExpert, cohorts: demoCohorts, hideEarnerRank }), [mode, hideEarnerRank]);
  const shareModel = useMemo(() => buildShareModel(report), [report]);
  const contentKey = `${mode}:${hideEarnerRank}`;
  const showToast = useCallback(message => {
    clearTimeout(toastTimer.current); setToast(message);
    toastTimer.current = setTimeout(() => setToast(''), 3000);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  useEffect(() => {
    const sync = () => setMode(readMode());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  useEffect(() => { trackReportOpen(shareModel); }, [shareModel]);
  function changePrivacy(value) {
    setHideEarnerRank(value);
  }
  function changeMode(value) {
    if (value === mode) return;
    const url = new URL(window.location.href);
    url.searchParams.set('view', value); url.hash = '';
    window.history.pushState(null, '', url);
    setMode(value);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function openShare() {
    trackReportEvent('share_preview_opened', shareModel);
    setSharing(true);
  }
  const shareReferral = useCallback(async () => {
    if (!report.referralUrl) return;
    try {
      const result = await shareContent({ title: 'Find remote work with Mercor', url: report.referralUrl });
      if (result === 'shared') showToast('Referral link shared');
      if (result === 'copied') showToast('Referral link copied');
    } catch { showToast('Sharing was not available.'); }
  }, [report.referralUrl, showToast]);
  const { activeSection } = useReportNavigation(reportRef, contentKey);
  const sound = useAmbientSoundtrack(showToast);
  useScrollBend(reportRef, contentKey);

  return <MotionConfig reducedMotion="user">
    <SiteControls sound={sound} onShare={openShare} mode={mode} onModeChange={changeMode} />
    <main ref={reportRef} id="report" aria-label={`Mercor Unwrapped ${report.year} · ${mode === 'personal' ? 'Personal' : 'Mercor-wide'}`}>
      <Cover key={mode} report={report} onFoldMotion={sound.setPaperMotion} />
      {report.sections.map(section => <ReportChapter key={`${mode}:${section.id}`} section={section} report={report} onHideEarnerRankChange={changePrivacy} />)}
      <ClosingSection report={report} shareModel={shareModel} onShare={openShare} onHideEarnerRankChange={changePrivacy} onShareReferral={shareReferral} onCardFlip={sound.playCardFlip} />
    </main>
    <ViewportBlur />
    {sharing && <ShareDialog report={report} model={shareModel} onClose={() => setSharing(false)} onHideEarnerRankChange={changePrivacy} />}
    <div className={`toast${toast ? ' show' : ''}`} role="status" aria-live="polite">{toast}</div>
    <div className="sr-only" aria-live="polite">{activeSection}</div>
  </MotionConfig>;
}
