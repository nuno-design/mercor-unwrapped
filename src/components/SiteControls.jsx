import { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Share2, Volume2, VolumeX } from 'lucide-react';
import logo from '../../assets/mercor-logo.svg';
import purpleLogo from '../../assets/mercor-logo-purple.svg';

export default function SiteControls({ sound, onShare, mode, onModeChange }) {
  const highlightId = useId();
  const reducedMotion = useReducedMotion();
  return <>
    <div className="site-controls">
      <div className="site-brand" role="img" aria-label="Mercor">
        <span className="mercor-logo-stack" aria-hidden="true">
          <img className="mercor-logo mercor-logo--white" src={logo} alt="" />
          <img className="mercor-logo mercor-logo--purple" src={purpleLogo} alt="" />
        </span>
      </div>
    </div>
    <div className="site-edition">
      <div className="edition-control" role="group" aria-label="Report version">
        {['mercor', 'personal'].map(edition => <button key={edition} type="button" aria-pressed={mode === edition} onClick={() => onModeChange(edition)}>
          {mode === edition && <motion.span className="edition-highlight" layoutId={highlightId} aria-hidden="true"
            transition={{ layout: { duration: reducedMotion ? 0 : .38, ease: [.22, .72, .22, 1] } }} />}
          <span className="edition-label">{edition === 'mercor' ? 'Mercor' : 'Personal'}</span>
        </button>)}
      </div>
    </div>
    <div className="site-actions">
      <button className="control-pill fixed-sound" id="soundToggle" type="button" aria-pressed={sound.playing} data-muted={!sound.playing} aria-busy={sound.loading} aria-label={sound.label} title={sound.label} onClick={sound.toggle}>
        <Volume2 className="sound-on" aria-hidden="true" />
        <VolumeX className="sound-off" aria-hidden="true" />
      </button>
      <button className="share-button fixed-share" id="shareButton" type="button" aria-label="Share your Mercor year" onClick={onShare}>
        <Share2 aria-hidden="true" />
        <span>Share</span>
      </button>
    </div>
  </>;
}
