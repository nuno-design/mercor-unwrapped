export const report = {
  year: 2026,
  name: 'Manan A.',
  // Sample editorial eligibility. Populate from the reporting service's
  // performance assessment; false or missing uses the neutral closing.
  hadStrongYear: true,
  // Supply the expert's personal referral URL; otherwise open their dashboard.
  referralUrl: null,
  earnings: 172198,
  hours: 223,
  contracts: 2,
  project: 'Project Atlas',
  referrals: 12,
  bonuses: 10810,
  bestMonth: { name: 'November', earnings: 21990 },
  monthBars: [43, 57, 34, 72, 51, 83, 60, 47, 68, 58, 96, 78],
  // Design placeholders from the supplied 2025 reference. Replace with 2026
  // results before release. Existing sample figures above remain unchanged.
  activeWeeks: 47,
  friendsReferred: 27,
  referralBonus: 950,
  badges: ['Nova Badge', 'Multimedia Fluent', 'Rubric Fellow', 'Red-Teaming Fellow'],
  referralCountries: [
    { name: 'India', flag: '🇮🇳', percent: 42 },
    { name: 'United States', flag: '🇺🇸', percent: 25 },
    { name: 'Philippines', flag: '🇵🇭', percent: 17 },
    { name: 'Brazil', flag: '🇧🇷', percent: 17 },
  ],
  expertiseAreas: [
    { name: 'Software Engineering', percent: 42 },
    { name: 'Machine Learning', percent: 33 },
    { name: 'Data Science', percent: 17 },
    { name: 'DevOps', percent: 8 },
  ],
  community: { countries: 136, weeklyContracts: 15000, skipInterviewsPercent: 73 },
  benchmarks: { work: 17000, hourlyRate: 120, referrals: 4000 },
  // The reference's $154,145 contract total conflicts with its $8,500 total
  // earnings. The layout supports this field once a reconciled value is supplied.
  contractEarnings: null,
};

const number = new Intl.NumberFormat('en-US');
export function buildShareSummary({ includeIncome = false } = {}) {
  const highlights = [
    `${report.hours} hours across ${report.contracts} contracts`,
    `${report.activeWeeks} active weeks`,
    `${report.project} as my highest contribution`,
    `${report.friendsReferred} friends referred`,
    `${report.referrals} referral hires`,
  ];
  if (includeIncome) {
    highlights.unshift(`$${number.format(report.earnings)} total earnings`);
    highlights.splice(4, 0, `${report.bestMonth.name} as my best month at $${number.format(report.bestMonth.earnings)}`);
    highlights.push(`$${number.format(report.referralBonus)} in referral bonuses`, `$${number.format(report.bonuses)} in bonuses`);
  }
  return `My Mercor Wrapped ${report.year}: ${highlights.join(', ')}.`;
}
