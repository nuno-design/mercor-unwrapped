import { motion, useReducedMotion } from 'motion/react';
import AnimatedNumber from './AnimatedNumber';
import Reveal from './Reveal';
import FoldedLetter from './FoldedLetter';
import PiggyBank from './PiggyBank';
import Illustration3D from './Illustration3D';
import { report } from '../report';
import earningsArt from '../../assets/art-earnings.svg';
import workArt from '../../assets/art-work-activity.svg';
import projectArt from '../../assets/art-project.svg';
import referralArt from '../../assets/art-referrals.svg';
import communityArt from '../../assets/art-community-briefcase.svg';
import reachArt from '../../assets/art-community.svg';
import growthArt from '../../assets/art-growth.svg';
import novaBadgeArt from '../../assets/badge-nova.svg';
import multimediaBadgeArt from '../../assets/badge-multimedia.svg';
import rubricBadgeArt from '../../assets/badge-rubric.svg';
import redTeamBadgeArt from '../../assets/badge-red-team.svg';

const badgeArtwork = {
  'Nova Badge': novaBadgeArt,
  'Multimedia Fluent': multimediaBadgeArt,
  'Rubric Fellow': rubricBadgeArt,
  'Red-Teaming Fellow': redTeamBadgeArt,
};

export function Cover({ onFoldMotion }) {
  const reduceMotion = useReducedMotion();
  return <section className="page-section hero report-cover nav-section" id="intro" data-label={`Mercor Wrapped ${report.year}`} data-tone="dark" data-bend-space>
    <div className="hero-content" data-bend="always">
      {/* Animate the painted heading so the gradient fill and stroke stay together. */}
      <motion.h1 className="hero-title"
        initial={reduceMotion ? false : { opacity: 0, y: 26 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 1, ease: [0.22, 0.72, 0.22, 1] }}>
        {['Mercor', 'Wrapped', String(report.year)].map((word, index) => <span key={word} className={index === 1 ? 'last-word' : undefined}>{word}</span>)}
      </motion.h1>
    </div>
    <FoldedLetter onFoldMotion={onFoldMotion}>
      <p className="letter-greeting">Hi {report.name.split(' ')[0]},</p>
      <p>Congratulations on an outstanding year with Mercor! Your dedication and hard work have not gone unnoticed, and we are truly grateful for the skills and passion you bring to our team. It’s your commitment that drives our success and makes our workplace feel like a family.</p>
      <p>As we look ahead, I encourage you to continue shining and pushing boundaries. Together, we can achieve even greater heights. Thank you for being such an integral part of our journey. Keep up the fantastic work!</p>
      <p className="letter-signature"><strong>Brendan Foody</strong>CEO, Mercor</p>
    </FoldedLetter>
  </section>;
}

function Story({ id, label, title, artwork, visual, children, support, className = '' }) {
  return <section className={`page-section report-section nav-section ${className}`} id={id} data-label={label} data-tone="light" aria-labelledby={`${id}-title`} data-bend-space>
    <div className="report-inner story-grid" data-bend="row" data-bend-space>
      <Reveal className="story-copy" data-bend="cell">
        <h2 className="story-title" id={`${id}-title`}>{title}</h2>
        {children}
      </Reveal>
      <Reveal className="story-visual" data-bend="cell" aria-hidden={visual ? undefined : true} delay={0.1}>
        {visual ?? <img className="artwork story-art" src={artwork} width="520" height="520" alt="" />}
      </Reveal>
      <Reveal className="story-support" data-bend="cell" delay={0.15}>{support}</Reveal>
    </div>
  </section>;
}

function Distribution({ items, label }) {
  return <ul className="distribution" aria-label={label}>
    {items.map(item => <li key={item.name}>
      <span className="distribution-label">
        {item.flag && <span className="distribution-flag" aria-hidden="true">{item.flag}</span>}
        {item.name}
      </span><strong>{item.percent}%</strong>
      <span className="distribution-track" aria-hidden="true"><span className="distribution-fill" style={{ '--amount': `${item.percent}%` }} /></span>
    </li>)}
  </ul>;
}

function SupportNumber({ value, prefix = '', suffix = '' }) {
  return <AnimatedNumber className="support-value" value={value} prefix={prefix} suffix={suffix} />;
}

export function Earnings() {
  const reduceMotion = useReducedMotion();
  return <Story id="earnings" label="Your year in earnings" title="Expertise, rewarded." visual={<PiggyBank fallbackSrc={earningsArt} />} support={<div className="earnings-summary">
    <h3 className="support-title">{report.bestMonth.name} was<br />your moment.</h3>
    <SupportNumber value={report.bestMonth.earnings} prefix="$" />
    <div className="month-chart" aria-hidden="true">
      <div className="month-bars">
        {report.monthBars.map((height, index) => <motion.span key={index} style={{ '--bar': height, transformOrigin: 'bottom' }} initial={reduceMotion ? false : { scaleY: 0 }} whileInView={{ scaleY: 1 }} viewport={{ once: true, amount: 0.5 }} transition={{ duration: reduceMotion ? 0 : 0.9, delay: reduceMotion ? 0 : index * 0.035, ease: [0.22, 0.72, 0.22, 1] }} />)}
      </div>
      <p className="month-axis"><span>Nov</span></p>
    </div>
  </div>}>
    <AnimatedNumber value={report.earnings} prefix="$" />
    <p className="metric-caption">Your total earnings from contracts, bonuses and referrals.</p>
  </Story>;
}

export function Work() {
  return <Story id="work" label="Time well spent" title="You showed up." visual={<Illustration3D model="work-activity" fallbackSrc={workArt} />} support={<>
    <h3 className="support-title">Consistency<br />looks good on you.</h3>
    <div className="support-metrics support-metrics--stacked">
      <div><SupportNumber value={report.activeWeeks} /><p>active weeks</p></div>
      <div><SupportNumber value={report.contracts} /><p>contracts</p></div>
    </div>
    {report.contractEarnings != null && <div className="support-divider"><SupportNumber value={report.contractEarnings} prefix="$" /><p className="support-copy">From your contracts</p></div>}
  </>}>
    <AnimatedNumber value={report.hours} suffix=" hrs" />
    <p className="metric-caption">Contributed across your contracts.</p>
  </Story>;
}

export function ProjectAndReferrals() {
  return <>
    <Story id="project" label="Your expertise at work" title="Your biggest contribution." visual={<Illustration3D model="project" fallbackSrc={projectArt} />} support={<>
      <h3 className="support-title">A skill set<br />worth celebrating.</h3>
      <ul className="badge-list" aria-label="Earned badges">
        {report.badges.map(badge => <li key={badge}>
          <span>{badge}</span>
          <span className="badge-mark" aria-hidden="true">
            {badgeArtwork[badge] && <img src={badgeArtwork[badge]} width="40" height="40" alt="" />}
          </span>
        </li>)}
      </ul>
    </>}>
      <strong className="metric-value metric-word">{report.project}</strong>
    </Story>
    <Story id="referrals" label="Your ripple effect" title="You opened doors." visual={<Illustration3D model="referrals" fallbackSrc={referralArt} />} support={<>
      <SupportNumber value={report.referrals} />
      <p className="support-copy support-spaced">Hired</p>
      <div className="support-divider">
        <SupportNumber value={report.referralBonus} prefix="$" />
        <p className="support-copy">Referral bonuses.</p>
      </div>
    </>}>
      <AnimatedNumber value={report.friendsReferred} />
      <p className="metric-caption">Friends referred.</p>
    </Story>
    <Story id="network" label="Connections without borders" title="Your reach went further." visual={<Illustration3D model="community" fallbackSrc={reachArt} />} className="network-section" support={<>
      <h3 className="support-title"><span className="heading-number">{report.expertiseAreas.length}</span> areas of expertise.</h3>
      <Distribution items={report.expertiseAreas} label="Expertise areas of your referrals" />
    </>}>
      <AnimatedNumber value={report.referralCountries.length} />
      <p className="metric-caption">Countries connected by your referrals.</p>
      <ul className="country-pills" aria-label="Countries your referrals came from">
        {report.referralCountries.map(country => <li key={country.name}>
          <span className="country-flag" aria-hidden="true">{country.flag}</span>
          <span>{country.name}</span>
        </li>)}
      </ul>
    </Story>
  </>;
}

export function CommunityAndBenchmarks() {
  return <>
    <Story id="community" label="Part of something bigger" title="A world of expertise." visual={<Illustration3D model="community-briefcase" fallbackSrc={communityArt} />} support={<>
      <SupportNumber value={report.community.weeklyContracts / 1000} suffix="k" />
      <p className="support-copy support-spaced">Contracts every week.</p>
      <div className="support-divider">
        <SupportNumber value={report.community.skipInterviewsPercent} suffix="%" />
        <p className="support-copy">Skip interviews.</p>
      </div>
    </>}>
      <AnimatedNumber value={report.community.countries} />
      <p className="metric-caption">Countries with experts working on Mercor.</p>
    </Story>
    <Story id="benchmarks" label="A glimpse of what's possible" title="Keep looking ahead." visual={<Illustration3D model="growth" fallbackSrc={growthArt} />} support={<>
      <h3 className="support-title">Your next chapter<br />is yours to write.</h3>
      <div className="support-metrics support-metrics--stacked benchmark-metrics">
        <div><SupportNumber value={report.benchmarks.hourlyRate} prefix="$" /><p>community rate / hour</p></div>
        <div><SupportNumber value={report.benchmarks.referrals / 1000} prefix="$" suffix="k" /><p>community referral earnings</p></div>
      </div>
    </>}>
      <AnimatedNumber value={report.benchmarks.work / 1000} prefix="$" suffix="k" />
      <p className="metric-caption">From work, for Mercor's top 20% last quarter.</p>
    </Story>
  </>;
}
