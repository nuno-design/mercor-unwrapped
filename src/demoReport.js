// Fictional, realistic mock inputs, not production results. Replace expert and
// cohort inputs together with the reporting feed; counts are published bands.
export const demoExpert = {
  isDemo: true, name: 'Manan A.', paidInYear: true,
  firstPaid: { year: 2025, month: 8 }, countryCode: 'IN', fieldId: 'software',
  hours: 642,
  monthlyHours: [28, 35, 42, 48, 62, 58, 76, 94, 68, 56, 43, 32],
  activity: {
    trackedHours: 642, timeZone: 'Asia/Kolkata',
    earlyMorning: .18, weekend: .31, lateNight: .38, officeHours: .41,
    longestWeeklyRun: 28, weeksSinceFirstPaid: 72,
    everyWeekSinceStart: false, activeAtFreeze: true, activeDays: 142, activeWeeks: 39,
  },
  reviewedTasks: 86, certificationIds: ['rubric', 'multimedia'], academyGraduate: true,
  vouches: 7, coworkerVouches: 5, successfulReferrals: 3,
  fieldHoursPercentile: 4.2, earnerPercentile: 4.6, referralUrl: null,
};

export const demoCohorts = {
  monthlyStarters: [4200, 5100, 6300, 7100, 8200, 9400, 12000, 33000, 17000, 11000, 6900, 6000],
  countries: {
    IN: { name: 'India', count: 42000 },
    US: { name: 'the United States', count: 36000, regions: { CA: { name: 'California', count: 7200 }, WY: { name: 'Wyoming', count: 30 } } },
    CA: { name: 'Canada', count: 5400, regions: { ON: { name: 'Ontario', count: 2400 } } },
  },
  fields: { software: { name: 'software engineering', count: 24000, hours: 1920000 } },
  // Demonstrates the gate; replace with the team's actual approved top 10 pairs.
  fieldCountryPairs: [{ fieldId: 'software', countryCode: 'IN', count: 9200, approved: true }],
  certifications: {
    rubric: { name: 'Rubric Fellows', count: 1700, meaning: 'Certified to build the rubrics that help evaluate AI.' },
    multimedia: { name: 'Multimedia Fluent experts', count: 4600, meaning: 'Certified to evaluate AI across text, images, and audio.' },
  },
  // About 1 in 4: disabled pending the double-referrer deduplication check.
  referralAttributionVerified: false,
};
