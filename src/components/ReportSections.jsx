import Reveal from './Reveal';
import { PenTool, Music2, Mic, Palette, HeartPulse, Stethoscope, Cross, Brain, Utensils, Lightbulb, Dumbbell, BookOpen } from 'lucide-react';
import AnimatedNumber from './AnimatedNumber';
import FoldedLetter from './FoldedLetter';
import HeroTitle from './HeroTitle';
import PiggyBank from './PiggyBank';
import Illustration3D from './Illustration3D';
import RankPrivacyControl from './RankPrivacyControl';
import { getChapterRows } from '../report';
import earningsArt from '../../assets/art-earnings.svg';
import workArt from '../../assets/art-work-activity.svg';
import projectArt from '../../assets/art-project.svg';
import referralArt from '../../assets/art-referrals.svg';
import communityArt from '../../assets/art-community-briefcase.svg';
import reachArt from '../../assets/art-community.svg';
import growthArt from '../../assets/art-growth.svg';
import domainExpertArt from '../../assets/art-domain-expert.svg';

const artwork = { 'work-activity': workArt, project: projectArt, referrals: referralArt, 'community-briefcase': communityArt, community: reachArt, growth: growthArt, 'domain-expert': domainExpertArt };

export function Cover({ report, onFoldMotion }) {
  return <section className="page-section hero report-cover nav-section" id="intro" data-label={`Mercor Unwrapped ${report.year}`} data-tone="dark" data-bend-space>
    <div className="hero-content" data-bend="always">
      <HeroTitle year={report.year} />
    </div>
    <FoldedLetter onFoldMotion={onFoldMotion}>
      <p className="letter-greeting">{report.mode === 'personal' ? `Hi ${report.name.split(' ')[0]},` : 'To the Mercor community,'}</p>
      {report.mode === 'personal' ? <>
        <p>Congratulations on an outstanding year with Mercor! Your dedication and hard work have not gone unnoticed, and we are truly grateful for the skills and passion you bring to our team. It’s your commitment that drives our success and makes our workplace feel like a family.</p>
        <p>As we look ahead, I encourage you to continue shining and pushing boundaries. Together, we can achieve even greater heights. Thank you for being such an integral part of our journey. Keep up the fantastic work!</p>
      </> : <>
        <p>This year, 140,000+ experts in 140+ countries and regions spent 9.8M+ hours training AI with Mercor. Behind those numbers are people bringing their knowledge, creativity, and care to the work. I’m deeply grateful for what this community has accomplished together.</p>
        <p>Across fields, time zones, and continents, you showed what human expertise can make possible. Thank you for the dedication you bring to your work and for being part of Mercor’s journey. As we look ahead, I’m excited for what we’ll build together next.</p>
      </>}
      <p className="letter-signature"><strong>Brendan Foody</strong>CEO, Mercor</p>
    </FoldedLetter>
  </section>;
}

function HoursChart({ card }) {
  const maximum = Math.max(...card.monthlyHours);
  return <div className="hours-chart" role="img" aria-label={`Monthly hours: ${card.monthlyHours.map((hours, index) => `${new Date(2026, index, 1).toLocaleString('en', { month: 'short' })} ${hours}`).join(', ')}. The busiest month is highlighted.`}>
    {card.monthlyHours.map((hours, index) => <span key={index} className={index === card.monthIndex ? 'is-peak' : ''} style={{ '--height': `${Math.max(2, hours / maximum * 100)}%` }} title={`${hours} hours`} />)}
  </div>;
}

// Standalone sentences belong in share summaries. On the page, the large
// value already supplies the number, so pair it with its complementary caption.
function metricCaption(item) {
  if (item.id === 'persona') return item.text;
  return item.meaning ? `${item.caption}. ${item.meaning}` : item.caption;
}

function ReportFacts({ cards, className = '' }) {
  if (!cards.length) return null;
  return <ul className={`report-facts ${className}`}>
    {cards.map(item => <li key={item.id} data-stat={item.id}>
      <strong className="support-value">{item.value}</strong>
      <p>{metricCaption(item)}</p>
      {item.monthlyHours && <HoursChart card={item} />}
    </li>)}
  </ul>;
}

function ReportRow({ row, section, first, report, onHideEarnerRankChange }) {
  const [lead, ...remaining] = row.cards;
  const personalWork = section.id === 'work' && lead.personal;
  const communityStart = section.id === 'start' && !lead.personal;
  const copyFacts = personalWork ? remaining.filter(item => item.id === 'persona') : [];
  const reachCards = communityStart ? remaining.filter(item => ['countries', 'states'].includes(item.id)) : [];
  const reachFacts = reachCards.flatMap(item => [item, ...(item.supporting ?? []).map((metric, index) => ({ id: `${item.id}-${index}`, value: metric.value, caption: metric.label }))]);
  const supportFacts = remaining.filter(item => !copyFacts.includes(item) && !reachCards.includes(item));
  const supportingMetrics = (lead.supporting ?? []).map((item, index) => ({ id: `${lead.id}-support-${index}`, value: item.value, text: item.label, caption: item.label }));
  const numeric = lead.value.match(/^([\d,]+(?:\.\d+)?)([KMB](?:\+)?|\+|%|×)?$/);
  const metricClass = `metric-value report-metric${lead.value.length > 9 ? ' report-metric--long' : ''}`;
  const Heading = first ? 'h2' : 'h3';
  const titleId = first ? `${section.id}-title` : `${section.id}-${row.id}-title`;
  return <div className="report-inner story-grid" data-report-row={row.id} data-bend="row" data-bend-space>
      <Reveal className="story-copy" data-stat={lead.id} data-bend="cell">
        <p className="report-eyebrow">{section.label}</p>
        <Heading className="story-title" id={titleId}>{row.title}</Heading>
        {numeric ? <AnimatedNumber className={metricClass} value={Number(numeric[1].replaceAll(',', ''))} suffix={numeric[2] || ''} /> : <strong className={metricClass}>{lead.value}</strong>}
        <p className="metric-caption">{metricCaption(lead)}</p>
        {lead.monthlyHours && <HoursChart card={lead} />}
        <ReportFacts cards={copyFacts} className="story-copy-facts" />
      </Reveal>
      <Reveal className="story-visual" data-bend="cell" delay={0.1}>
        {row.model === 'earnings' ? <PiggyBank fallbackSrc={earningsArt} /> : <Illustration3D model={row.model} fallbackSrc={artwork[row.model]} />}
      </Reveal>
      <Reveal className="story-support" data-bend="cell" delay={0.15}>
        <ReportFacts cards={[...supportingMetrics, ...supportFacts]} />
        {first && section.id === 'rank' && report.hasEarnerRank && <RankPrivacyControl hidden={report.hideEarnerRank} onChange={onHideEarnerRankChange} />}
      </Reveal>
      {reachFacts.length > 0 && <Reveal className="community-reach" data-bend="cell" delay={0.15}>
        <ReportFacts cards={reachFacts} className="community-reach-facts" />
      </Reveal>}
    </div>;
}

const expertiseIcons = {
  creative: [PenTool, Music2, Mic, Palette],
  medical: [HeartPulse, Stethoscope, Cross, Brain],
  specialists: [Utensils, Lightbulb, Dumbbell, BookOpen],
};
const expertiseLeadLabels = { creative: 'designers', medical: 'nursing experts', specialists: 'food service experts' };

function ExpertiseStats({ cards }) {
  return <div className="report-inner headline-expertise" data-bend-space>
    <Reveal as="dl" className="expertise-stats" aria-label="Fields of expertise in the Mercor community" data-bend="row">
      {cards.flatMap(item => [{ value: item.value, label: expertiseLeadLabels[item.id] }, ...item.supporting].map((metric, index) => {
        const Icon = expertiseIcons[item.id][index];
        return <div key={`${item.id}-${index}`} className="expertise-stat" data-bend="cell">
          <dt><Icon aria-hidden="true" strokeWidth={1.6} />{metric.label}</dt>
          <dd>{metric.value}</dd>
        </div>;
      }))}
    </Reveal>
  </div>;
}

function YearStats({ metrics }) {
  return <div className="report-inner headline-year" data-bend-space>
    <Reveal as="dl" className="year-stats" aria-label="Mercor’s 2026 in numbers" data-bend="row">
      {metrics.map(item => <div key={item.id} className="year-stat" data-bend="cell">
        <dt>{metricCaption(item)}</dt>
        <dd>{item.value}</dd>
      </div>)}
    </Reveal>
  </div>;
}

export function ReportChapter({ section, report, onHideEarnerRankChange }) {
  return <section className={`page-section report-section nav-section${section.expertise || section.yearMetrics ? ' report-section--with-expertise' : ''}`} id={section.id} data-label={section.label} data-tone="light" aria-labelledby={`${section.id}-title`} data-bend-space>
    {getChapterRows(section).map((row, index) => <ReportRow key={row.id} row={row} section={section} first={index === 0} report={report} onHideEarnerRankChange={onHideEarnerRankChange} />)}
    {section.expertise && <ExpertiseStats cards={section.expertise} />}
    {section.yearMetrics && <YearStats metrics={section.yearMetrics} />}
  </section>;
}
