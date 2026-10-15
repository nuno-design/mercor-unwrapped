import logo from '../../assets/mercor-logo.svg';
import purpleLogo from '../../assets/mercor-logo-purple.svg';
import { report, shareSummary } from '../report';

export default function SiteControls({ sound, showToast }) {
  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: `Mercor Wrapped ${report.year}`, text: shareSummary });
        showToast('Ready to share');
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareSummary);
        showToast('Summary copied');
      } else showToast('Sharing is not available in this browser.');
    } catch (error) {
      if (error.name !== 'AbortError') showToast('Sharing was not available.');
    }
  }

  return <>
    <div className="site-controls">
      <div className="site-brand" role="img" aria-label="Mercor">
        <span className="mercor-logo-stack" aria-hidden="true">
          <img className="mercor-logo mercor-logo--white" src={logo} alt="" />
          <img className="mercor-logo mercor-logo--purple" src={purpleLogo} alt="" />
        </span>
      </div>
    </div>
    <div className="site-actions">
      <button className="control-pill fixed-sound" id="soundToggle" type="button" aria-pressed={!sound.muted} data-muted={sound.muted} aria-busy={sound.loading} aria-label={sound.label} title={sound.label} onClick={sound.toggle}>
        <svg className="sound-on" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 10v4h3l4 3V7l-4 3H4Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /><path d="M15 9.2a4 4 0 0 1 0 5.6m2.8-8.4a8 8 0 0 1 0 11.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        <svg className="sound-off" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 10v4h3l4 3V7l-4 3H4Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /><path d="m16 9 5 6m0-6-5 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
      </button>
      <button className="share-button fixed-share" id="shareButton" type="button" aria-label="Share your Mercor year" onClick={share}>
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="15" cy="4" r="2" stroke="currentColor" strokeWidth="1.4" /><circle cx="5" cy="10" r="2" stroke="currentColor" strokeWidth="1.4" /><circle cx="15" cy="16" r="2" stroke="currentColor" strokeWidth="1.4" /><path d="m7 9 6-4m-6 6 6 4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
        <span>Share</span>
      </button>
    </div>
  </>;
}
