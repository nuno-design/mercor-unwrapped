import { useRef } from 'react';
import { Check, Link2, Share2 } from 'lucide-react';
import Reveal from './Reveal';
import HolographicCard from './HolographicCard';
import CelebrationConfetti from './CelebrationConfetti';
import GlowHeading from './GlowHeading';
import GlowMark from './GlowMark';
import { report } from '../report';
import mercorMark from '../../assets/mercor-logo.svg';
import referralArt from '../../assets/art-referrals.svg';
import './ClosingSection.css';

export default function ClosingSection({ onShare, includeIncome, onIncludeIncomeChange, onShareReferral, onCardFlip }) {
  const hadStrongYear = report.hadStrongYear === true;
  const titleRef = useRef(null);

  return <section className="page-section closing-section nav-section" id="closing" data-label="Until next year" data-tone="light" data-dark-from="0.78" aria-labelledby="closing-title">
    <CelebrationConfetti triggerRef={titleRef} enabled={hadStrongYear} />
    <div className="closing-inner" data-bend-space>
      <Reveal className="closing-celebration" data-bend-space>
        <div className="closing-share-copy" data-bend="always">
          <h2 ref={titleRef} id="closing-title" className="closing-title">
            {hadStrongYear ? <>You did really well<br />this year</> : <>Your year,<br />in perspective</>}
          </h2>
          <p className="closing-caption">
            <span className="closing-caption-line">{hadStrongYear ? 'Take a moment to pat yourself on the back and share' : `Take a moment to look back and share your ${report.year}`}</span>{' '}
            <span className="closing-caption-line">{hadStrongYear ? `your ${report.year} Mercor Journey with the world` : 'Mercor Journey with the world'}</span>
          </p>
          <button className="closing-button closing-button--primary" type="button" onClick={onShare}>
            <Share2 aria-hidden="true" /> Share
          </button>
          <label className="closing-income">
            <input type="checkbox" checked={includeIncome} onChange={event => onIncludeIncomeChange(event.target.checked)} />
            <span className="closing-checkbox" aria-hidden="true"><Check /></span>
            <span>Include Income</span>
          </label>
        </div>
        <HolographicCard includeIncome={includeIncome} onFlip={onCardFlip} />
      </Reveal>

      <Reveal className="closing-referral" data-bend="always">
        <img className="closing-referral-art" src={referralArt} width="264" height="176" alt="" loading="lazy" decoding="async" />
        <h3>Help your friends earn more<br />with remote jobs</h3>
        {report.referralUrl ? <button className="closing-button closing-button--secondary" type="button" onClick={onShareReferral}>
          <Link2 aria-hidden="true" /> Share Referral Link
        </button> : <a className="closing-button closing-button--secondary" href="https://work.mercor.com/refer" target="_blank" rel="noopener noreferrer">
          <Link2 aria-hidden="true" /> Share Referral Link
          <span className="sr-only"> (get your referral link on Mercor, opens in a new tab)</span>
        </a>}
      </Reveal>

      <Reveal as="footer" className="closing-note" data-bend="always">
        <GlowMark className="closing-mark" src={mercorMark} width="84" height="74" alt="Mercor" />
        <GlowHeading as="h3" lines={['Thank', 'You']} />
        <p>
          <span className="closing-note-line">We truly appreciate your help on our mission to</span>{' '}
          <span className="closing-note-line">organizing human intelligence to power the</span>{' '}
          <span className="closing-note-line">AI economy</span>
        </p>
      </Reveal>
    </div>
  </section>;
}
