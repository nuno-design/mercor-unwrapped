// Published figures from the team's 2026 brief; personal mock inputs are separate.
export const YEAR = 2026;
const format = value => new Intl.NumberFormat('en-US').format(value);
const compactFormat = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2, roundingMode: 'floor' });
// Compact grouped metric counts while leaving years, ranks and prose intact.
const compactMetric = value => value.replace(/\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b/g, number => compactFormat.format(Number(number.replaceAll(',', ''))));
const positive = value => Number.isFinite(value) && value > 0;
const validShare = value => Number.isFinite(value) && value >= 0 && value <= 1;
const highest = (value, tiers) => tiers.find(tier => value >= tier);
const card = (id, text, value, caption, extra = {}) => ({
  id, text, value: compactMetric(value), caption, ...extra,
  ...(extra.supporting && { supporting: extra.supporting.map(item => ({ ...item, value: compactMetric(item.value) })) }),
});
const monthName = index => new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(YEAR, index, 1)));

export const chapterInfo = {
  headline: { label: 'Our year, together', title: 'Human expertise.\nExtraordinary impact.', model: 'community-briefcase' },
  start: { label: 'Your start', title: 'Every story starts\nsomewhere.', model: 'domain-expert' },
  field: { label: 'Your field', title: 'The human side\nof intelligence.', model: 'project' },
  work: { label: 'How you worked', title: 'Time well spent.', model: 'growth' },
  credentials: { label: 'Your credentials', title: 'Expertise,\nrecognized.', model: 'work-activity' },
  referrals: { label: 'People you brought in', title: 'Good people\nknow good people.', model: 'referrals' },
  rank: { label: 'Your rank', title: 'A year to be\nproud of.', model: 'earnings' },
};

export function universalCards({ referralAttributionVerified = false } = {}) {
  return {
    headline: [card('headline', '140,000+ experts in 140+ countries and regions spent 9.8M+ hours training AI with Mercor in 2026.', '140,000+', 'experts training AI with Mercor', { supporting: [{ value: '140+', label: 'countries and regions' }, { value: '9.8M+', label: 'hours training AI' }] })],
    start: [
      card('growth', 'More than 3x as many experts trained AI with Mercor this year as in 2025.', '3×', 'as many experts training AI as in 2025'),
      card('august', '33,000+ experts started paid work with Mercor in August alone.', '33,000+', 'experts started paid work with Mercor in August alone'),
      card('first-year', "83% of this year's experts are in their first year with Mercor.", '83%', 'of this year’s experts are in their first year with Mercor'),
      card('countries', 'Experts from 140+ countries and regions, on 6 continents, trained AI with Mercor this year.', '140+', 'countries and regions training AI with Mercor', { supporting: [{ value: '6', label: 'continents represented' }] }),
      card('states', 'Experts in all 50 US states trained AI with Mercor this year.', '50', 'US states represented'),
    ],
    field: [
      card('creative', 'This year 3,500+ designers, 1,000+ music experts, 650+ voice actors, and 250+ painters and sculptors trained AI with Mercor.', '3,500+', 'designers trained AI with Mercor this year', { supporting: [
        { value: '1,000+', label: 'music experts' }, { value: '650+', label: 'voice actors' }, { value: '250+', label: 'painters and sculptors' },
      ] }),
      card('medical', 'This year 1,600+ nursing experts, 1,100+ internal medicine experts, 850+ surgical specialists, and 750+ mental health experts trained AI with Mercor.', '1,600+', 'nursing experts trained AI with Mercor this year', { supporting: [
        { value: '1,100+', label: 'internal medicine experts' }, { value: '850+', label: 'surgical specialists' }, { value: '750+', label: 'mental health experts' },
      ] }),
      card('specialists', 'This year 250+ food service experts, 150+ philosophers, 100+ fitness and sports experts, and 100+ religious studies experts trained AI with Mercor.', '250+', 'food service experts trained AI with Mercor this year', { supporting: [
        { value: '150+', label: 'philosophers' }, { value: '100+', label: 'fitness and sports experts' }, { value: '100+', label: 'religious studies experts' },
      ] }),
    ],
    work: [
      card('total-hours', 'Experts spent 9.8M+ hours training AI with Mercor this year. It would take one person 1,100+ years.', '9.8M+', 'hours training AI with Mercor this year', { supporting: [{ value: '1,100+', label: 'years for one person to do the same' }] }),
      card('outside-office', '6 in 10 hours happened outside weekday office hours.', '6 in 10', 'hours outside weekday office hours'),
    ],
    credentials: [card('certified', '31,000+ experts earned a Mercor certification, and 9,100+ graduated from Mercor Academy.', '31,000+', 'experts earned a Mercor certification', { supporting: [{ value: '9,100+', label: 'Mercor Academy graduates' }] })],
    referrals: [
      card('vouches', '18,000+ experts vouched for 33,000+ people this year.', '18,000+', 'experts vouched for someone', { supporting: [{ value: '33,000+', label: 'people vouched for' }] }),
      // Requires the launch check for people counted under two referrers.
      ...(referralAttributionVerified ? [card('referred-paid', 'About 1 in 4 experts paid this year came through another expert.', '1 in 4', 'paid experts came through another expert')] : []),
    ],
  };
}

export function getPersona(activity) {
  if (!activity || !(activity.trackedHours >= 10) || !activity.timeZone) return null;
  try { new Intl.DateTimeFormat('en', { timeZone: activity.timeZone }); } catch { return null; }
  const { earlyMorning, weekend, lateNight, officeHours } = activity;
  if (![earlyMorning, weekend, lateNight, officeHours].every(validShare)) return null;
  if (earlyMorning >= .25) return card('persona', 'A quarter of your hours were early morning, 5am to 9am.', 'Early Bird', 'Your working rhythm');
  if (weekend >= .4) return card('persona', '40% of your hours were on weekends.', 'Weekend Warrior', 'Your working rhythm');
  if (lateNight >= 1 / 3) return card('persona', 'A third of your hours were late at night, 9pm to 3am.', 'Night Owl', 'Your working rhythm');
  if (officeHours > .5) return card('persona', 'Most of your hours were on weekdays, 9 to 5.', 'Office Hours', 'Your working rhythm');
  return card('persona', 'Your hours were spread across the day and the week.', 'All-Rounder', 'Your working rhythm');
}

export function getStreak(activity = {}) {
  if (activity.longestWeeklyRun >= 26) return card('streak', 'Trained AI 26 weeks in a row.', '26 weeks', 'training AI in a row');
  if (activity.weeksSinceFirstPaid >= 13 && activity.everyWeekSinceStart === true && activity.activeAtFreeze === true) return card('streak', 'Trained AI every week since you started.', 'Every week', 'training AI since you started');
  if (activity.longestWeeklyRun >= 13) return card('streak', 'Trained AI 13 weeks in a row.', '13 weeks', 'training AI in a row');
  if (activity.activeDays >= 100) return card('streak', '100+ days training AI this year.', '100+ days', 'training AI this year');
  if (activity.activeWeeks >= 20) return card('streak', 'Trained AI in 20+ weeks this year.', '20+ weeks', 'training AI this year');
  return null;
}

export function getBusiestMonth(monthlyHours) {
  if (!Array.isArray(monthlyHours) || monthlyHours.length !== 12 || !monthlyHours.every(value => Number.isFinite(value) && value >= 0)) return null;
  if (Math.max(...monthlyHours) === 0) return null;
  // First month wins ties. Inputs are logged hours, never earnings.
  const index = monthlyHours.indexOf(Math.max(...monthlyHours));
  const month = monthName(index);
  return card('busiest-month', 'Your busiest month.', month, 'your busiest month by hours', { monthlyHours, monthIndex: index });
}

export function getEarnerRank(percentile) {
  return positive(percentile) ? [1, 5, 10, 20, 30].find(tier => percentile <= tier) ?? null : null;
}

export function personalCards(expert = {}, cohorts = {}) {
  const groups = { start: [], field: [], work: [], credentials: [], referrals: [], rank: [] };
  const add = (group, value) => { if (value) groups[group].push({ ...value, personal: true }); };
  const field = cohorts.fields?.[expert.fieldId];
  const hours = positive(expert.hours) ? expert.hours : 0;
  if (expert.paidInYear === true) {
    const first = expert.firstPaid;
    if (first?.year === YEAR && first.month >= 1 && first.month <= 12 && Number.isInteger(first.month)) {
      const starters = cohorts.monthlyStarters?.[first.month - 1];
      if (positive(starters)) add('start', card('started', `Started training AI with Mercor in ${monthName(first.month - 1)} 2026, one of ${format(starters)}+ who started that month.`, monthName(first.month - 1), `your first chapter with Mercor in 2026 · one of ${format(starters)}+ who started that month`));
    } else if (first?.year === 2025) add('start', card('started', 'Your second year training AI with Mercor.', 'Year two', 'training AI with Mercor'));
    else if (first?.year === 2024) add('start', card('started', 'Training AI with Mercor since 2024.', 'Since 2024', 'training AI with Mercor'));

    const country = cohorts.countries?.[expert.countryCode];
    if (country?.count >= 50) {
      const subdivision = ['US', 'CA'].includes(expert.countryCode) ? country.regions?.[expert.regionCode] : null;
      const region = subdivision?.count >= 50 ? subdivision : country;
      add('start', card('location', `1 of ${format(region.count)}+ experts in ${region.name} who trained AI with Mercor.`, `1 of ${format(region.count)}+`, `experts in ${region.name}`));
    }
    const pair = cohorts.fieldCountryPairs?.find(item => item.fieldId === expert.fieldId && item.countryCode === expert.countryCode && item.approved === true && item.count >= 50);
    if (field) {
      if (pair && country) add('field', card('field-country', `1 of ${format(pair.count)}+ ${field.name} experts in ${country.name}.`, `1 of ${format(pair.count)}+`, `${field.name} experts in ${country.name}`));
      else if (positive(field.count)) add('field', card('field', `1 of ${format(field.count)}+ ${field.name} experts who trained AI with Mercor in 2026.`, `1 of ${format(field.count)}+`, `${field.name} experts training AI`));
      if (field.hours >= 10000) add('field', card('field-hours', `Together, ${field.name} experts logged ${format(field.hours)}+ hours training AI with Mercor this year.`, `${format(field.hours)}+`, `hours from ${field.name} experts`));
    } else add('field', card('field', '1 of 140,000+ experts who trained AI with Mercor in 2026.', '1 of 140,000+', 'experts training AI with Mercor'));
  }
  const tier = highest(hours, [1000, 500, 250, 100, 50]);
  if (tier) add('work', card('hours', `${format(tier)}+ hours teaching AI in 2026.`, `${format(tier)}+`, 'hours teaching AI in 2026'));
  const fieldTier = positive(expert.fieldHoursPercentile) && field?.count >= 250
    ? [1, 5, 10, 20].find(tier => expert.fieldHoursPercentile <= tier && Math.floor(field.count * tier / 100) >= 50) : null;
  if (fieldTier) add('rank', card('field-rank', `Top ${fieldTier}% of ${field.name} experts by hours.`, `Top ${fieldTier}%`, `of ${field.name} experts by hours`));
  const overallTier = hours >= 827 ? 1 : hours >= 196 ? 10 : null;
  if (overallTier) add('rank', card('hours-rank', `Top ${overallTier}% of all Mercor experts by hours.`, `Top ${overallTier}%`, 'of all Mercor experts by hours'));
  const earnerTier = getEarnerRank(expert.earnerPercentile);
  if (expert.paidInYear === true && earnerTier) add('rank', card('earner-rank', `Top ${earnerTier}% earner on Mercor in 2026.`, `Top ${earnerTier}%`, 'earner on Mercor in 2026', { sensitive: true }));
  // Each remaining card has its own eligibility, independent of a 2026 payout.
  add('work', getPersona(expert.activity));
  if (hours > 0) add('work', getBusiestMonth(expert.monthlyHours));
  add('work', getStreak(expert.activity ?? {}));
  if (expert.reviewedTasks >= 1) add('work', card('reviewer', "1 of 42,000+ experts who reviewed other experts' AI training work this year.", '1 of 42,000+', 'experts who reviewed AI training work'));
  const ids = [...new Set(expert.certificationIds ?? [])];
  const certifications = ids.map(id => cohorts.certifications?.[id]).filter(Boolean);
  const rarest = [...certifications].filter(cert => positive(cert.count) && cert.meaning).sort((a, b) => a.count - b.count)[0];
  if (rarest) add('credentials', card('certification', `1 of ${format(rarest.count)}+ ${rarest.name}. ${rarest.meaning}`, rarest.name, `1 of ${format(rarest.count)}+`, { meaning: rarest.meaning }));
  if (ids.length >= 2) {
    const tier = ids.length >= 3 ? 3 : 2;
    const count = tier === 3 ? '400+' : '2,300+';
    add('credentials', card('multiple-certifications', `1 of ${count} experts with ${tier}+ Mercor certifications.`, `${tier}+`, `Mercor certifications · 1 of ${count} experts`));
  }
  if (expert.academyGraduate === true) add('credentials', card('academy', 'Mercor Academy graduate, 1 of 9,100+.', 'Academy graduate', '1 of 9,100+'));
  if (expert.vouches >= 1) {
    const tier = highest(expert.vouches, [10, 5, 3]);
    const coworkers = expert.coworkerVouches > expert.vouches / 2 && expert.coworkerVouches <= expert.vouches;
    add('referrals', card('personal-vouches', tier ? `You vouched for ${tier}+ people this year${coworkers ? ', mostly former coworkers' : ''}.` : 'You vouched for someone this year.', tier ? `${tier}+ people` : 'Someone new', `you vouched for this year${tier && coworkers ? ', mostly former coworkers' : ''}`));
    add('referrals', card('voucher-cohort', '1 of 18,000+ experts who vouched for someone this year.', '1 of 18,000+', 'experts who vouched for someone'));
  }
  if (expert.successfulReferrals >= 1) {
    const tier = highest(expert.successfulReferrals, [10, 3]);
    add('referrals', card('successful-referrals', tier ? `${tier}+ people you vouched for (or referred) started paid work at Mercor.` : 'Someone you vouched for (or referred) started paid work at Mercor.', tier ? `${tier}+ people` : 'An open door', 'started paid work through your introduction'));
  }
  return groups;
}

export function buildReport({ mode = 'personal', expert = {}, cohorts = {}, hideEarnerRank = false } = {}) {
  const universal = universalCards(cohorts);
  const personal = mode === 'personal' ? personalCards(expert, cohorts) : {};
  const certified = universal.credentials[0];
  const vouches = universal.referrals[0];
  const yearMetrics = [
    { ...universal.start.find(item => item.id === 'growth'), caption: 'as many experts as in 2025' },
    { ...universal.start.find(item => item.id === 'first-year'), caption: 'experts in their first year' },
    { ...certified, caption: 'experts earned a certification' },
    { id: 'academy-graduates', value: certified.supporting[0].value, caption: certified.supporting[0].label },
    vouches,
    { id: 'people-vouched', value: vouches.supporting[0].value, caption: vouches.supporting[0].label },
  ];
  const communityLabels = { start: 'A growing community', field: 'A world of expertise', work: 'How we worked', credentials: 'Credentials', referrals: 'People brought together' };
  const chapterIds = Object.keys(chapterInfo);
  const orderedIds = mode === 'personal' ? [...chapterIds.filter(id => id !== 'headline'), 'headline'] : chapterIds;
  const sections = orderedIds.flatMap(id => {
    const info = chapterInfo[id];
    const personalItems = (personal[id] ?? []).filter(item => !item.sensitive || !hideEarnerRank);
    const globalItems = universal[id] ?? [];
    // Community field counts belong with the opening community totals.
    // Keep a field chapter only when it contains the expert's personal stats.
    if (id === 'field' && !personalItems.length) return [];
    if (!personalItems.length && !globalItems.length) return [];
    return [{ id, ...info, label: mode === 'mercor' ? communityLabels[id] || info.label : info.label, cards: personalItems.length ? personalItems : globalItems,
      ...(id === 'headline' && (mode === 'personal' ? { yearMetrics } : { expertise: universal.field })),
    }];
  });
  return { year: YEAR, mode, name: mode === 'personal' ? expert.name || 'Your year' : 'MERCOR', isDemo: mode === 'personal' && expert.isDemo === true, referralUrl: mode === 'personal' ? expert.referralUrl : null, hasEarnerRank: Boolean(personal.rank?.some(item => item.sensitive)), hideEarnerRank, sections };
}

// Keep the established metric / illustration / support layout, with related
// facts sharing a row inside their chapter. Eligibility is resolved first.
export function getChapterRows(section) {
  return section.cards.length ? [{ id: section.cards[0].id, title: section.title, cards: section.cards, model: section.model }] : [];
}

// On-page card, image and copied text use this same privacy-filtered projection.
export function buildShareModel(report) {
  const personal = report.sections.flatMap(section => section.cards).filter(item => item.personal);
  const find = id => personal.find(item => item.id === id);
  const selected = ['hours', 'streak', 'multiple-certifications', 'certification', 'academy', 'personal-vouches', 'started'].map(find).filter(Boolean).slice(0, 3);
  const earner = find('earner-rank');
  if (earner) selected.push(earner);
  const highlights = report.mode === 'personal' && selected.length ? selected : [
    card('experts', '140,000+ experts trained AI with Mercor in 2026.', '140,000+', 'experts training AI'),
    card('reach', 'Experts in 140+ countries and regions.', '140+', 'countries and regions'),
    card('hours', '9.8M+ hours training AI with Mercor.', '9.8M+', 'hours training AI'),
    ...(report.mode === 'mercor' ? [universalCards().start.find(item => item.id === 'first-year')] : []),
  ];
  const title = `${report.mode === 'personal' ? 'My' : 'Our'} Mercor Unwrapped ${YEAR}`;
  const shareText = highlights.map(item => {
    if (item.id === 'multiple-certifications') return `I hold ${item.value} Mercor certifications.`;
    return item.personal
      ? item.text.replace(/\bYour\b/g, 'My').replace(/\byour\b/g, 'my').replace(/\b[Yy]ou\b/g, 'I')
      : item.text;
  }).join(' ');
  return { title, year: YEAR, name: report.name, mode: report.mode, isDemo: report.isDemo, highlights, summary: `${title}: ${shareText}` };
}
