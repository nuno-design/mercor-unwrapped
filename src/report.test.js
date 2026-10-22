import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, buildShareModel, getChapterRows, personalCards, universalCards, getPersona, getStreak, getBusiestMonth, getEarnerRank } from './report.js';
import { demoExpert, demoCohorts } from './demoReport.js';
const cards = (overrides = {}, cohorts = demoCohorts) => personalCards({ ...demoExpert, ...overrides }, cohorts);
const find = (group, id) => group.find(item => item.id === id);
const activity = { trackedHours: 10, timeZone: 'Asia/Kolkata', earlyMorning: 0, weekend: 0, lateNight: 0, officeHours: 0 };

test('Mercor edition contains only universal metrics and never individual data', () => {
  const report = buildReport({ mode: 'mercor', expert: demoExpert, cohorts: demoCohorts });
  assert.equal(report.sections.length, 5);
  assert.equal(report.hasEarnerRank, false);
  assert.ok(report.sections.flatMap(s => s.cards).every(c => !c.personal));
  assert.doesNotMatch(JSON.stringify(buildShareModel(report)), /Manan|earner|642|500\+/);
  assert.match(buildShareModel(report).summary, /140,000\+.*140\+.*9.8M\+/);
});

test('all supplied universal figures remain in the Mercor edition', () => {
  const report = buildReport({ mode: 'mercor' });
  const text = report.sections.flatMap(section => [...section.cards, ...(section.expertise ?? [])]).map(c => c.text).join(' ');
  for (const value of ['140,000+', '140+', '9.8M+', '3x', '33,000+', '83%', '6 continents', '50 US states', '3,500+', '1,000+', '650+', '250+', '1,600+', '1,100+', '850+', '750+', '150+', '100+', '1,100+ years', '6 in 10', '31,000+', '9,100+', '18,000+']) assert.ok(text.includes(value), value);
});

test('unverified double-referrer claim stays gated', () => {
  assert.equal(find(universalCards().referrals, 'referred-paid'), undefined);
  assert.match(find(universalCards({ referralAttributionVerified: true }).referrals, 'referred-paid').text, /1 in 4/);
});

test('start variants use first paid year and month; require payment this year', () => {
  assert.match(find(cards().start, 'started').text, /second year/);
  assert.match(find(cards({ firstPaid: { year: 2024 } }).start, 'started').text, /since 2024/);
  assert.match(find(cards({ firstPaid: { year: 2026, month: 8 } }).start, 'started').text, /August 2026, one of 33,000\+/);
  assert.equal(find(cards({ firstPaid: { year: 2026, month: 13 } }).start, 'started'), undefined);
  assert.equal(cards({ paidInYear: false }).start.length, 0);
});

test('US and Canada use qualifying subdivisions and fall back to country', () => {
  assert.match(find(cards({ countryCode: 'US', regionCode: 'CA' }).start, 'location').text, /California/);
  assert.match(find(cards({ countryCode: 'US', regionCode: 'WY' }).start, 'location').text, /United States/);
  assert.match(find(cards({ countryCode: 'CA', regionCode: 'ON' }).start, 'location').text, /Ontario/);
  const cohorts = { ...demoCohorts, countries: { IN: { name: 'India', count: 49 } } };
  assert.equal(find(cards({}, cohorts).start, 'location'), undefined);
  cohorts.countries.IN.count = 50;
  assert.match(find(cards({}, cohorts).start, 'location').text, /1 of 50\+/);
});

test('approved field-country pair replaces field; 50-person cutoff is inclusive', () => {
  assert.ok(find(cards().field, 'field-country'));
  assert.equal(find(cards().field, 'field'), undefined);
  for (const [count, approved, expected] of [[49, true, false], [50, true, true], [100, false, false]]) {
    const cohorts = { ...demoCohorts, fieldCountryPairs: [{ fieldId: 'software', countryCode: 'IN', count, approved }] };
    assert.equal(Boolean(find(cards({}, cohorts).field, 'field-country')), expected);
    assert.equal(Boolean(find(cards({}, cohorts).field, 'field')), !expected);
  }
  assert.match(find(cards({ fieldId: null }).field, 'field').text, /140,000/);
  assert.equal(cards({ paidInYear: false }).field.length, 0);
});

test('field collective hours are suppressed below 10,000', () => {
  for (const [hours, expected] of [[9999, false], [10000, true]]) {
    const cohorts = { ...demoCohorts, fields: { software: { ...demoCohorts.fields.software, hours } } };
    assert.equal(Boolean(find(cards({}, cohorts).field, 'field-hours')), expected);
  }
});

test('hours use only the highest reached tier, including at every boundary', () => {
  for (const [hours, expected] of [[0, null], [49.99, null], [50, '50+'], [100, '100+'], [249, '100+'], [250, '250+'], [500, '500+'], [1000, '1K+'], [1500, '1K+'], [Infinity, null]]) {
    assert.equal(find(cards({ hours }).work, 'hours')?.value ?? null, expected);
  }
  assert.ok(find(cards({ paidInYear: false }).work, 'hours'));
});

test('persona precedence and all five thresholds', () => {
  const persona = overrides => getPersona({ ...activity, ...overrides })?.value;
  assert.equal(persona({ earlyMorning: .25, weekend: .4, lateNight: .34 }), 'Early Bird');
  assert.equal(persona({ earlyMorning: .249, weekend: .4, lateNight: .34 }), 'Weekend Warrior');
  assert.equal(persona({ lateNight: 1 / 3, officeHours: .6 }), 'Night Owl');
  assert.equal(persona({ officeHours: .5001 }), 'Office Hours');
  assert.equal(persona({ officeHours: .5 }), 'All-Rounder');
});

test('persona requires enough tracked hours, a known zone, and complete proportions', () => {
  for (const overrides of [{ trackedHours: 9.99 }, { timeZone: null }, { timeZone: 'invalid' }, { weekend: undefined }, { lateNight: 1.2 }]) assert.equal(getPersona({ ...activity, ...overrides }), null);
});

test('streak uses only the first qualifying achievement', () => {
  assert.equal(getStreak({ longestWeeklyRun: 26, activeDays: 150 }).value, '26 weeks');
  assert.equal(getStreak({ longestWeeklyRun: 25, weeksSinceFirstPaid: 13, everyWeekSinceStart: true, activeAtFreeze: true }).value, 'Every week');
  assert.equal(getStreak({ longestWeeklyRun: 13, weeksSinceFirstPaid: 14, everyWeekSinceStart: true, activeAtFreeze: false }).value, '13 weeks');
  assert.equal(getStreak({ longestWeeklyRun: 12, activeDays: 100, activeWeeks: 25 }).value, '100+ days');
  assert.equal(getStreak({ activeDays: 99, activeWeeks: 20 }).value, '20+ weeks');
  assert.equal(getStreak({ activeDays: 99, activeWeeks: 19 }), null);
  assert.equal(getStreak({ weeksSinceFirstPaid: 12, everyWeekSinceStart: true, activeAtFreeze: true }), null);
});

test('busiest month uses hours, handles missing data, and resolves ties consistently', () => {
  assert.equal(getBusiestMonth(demoExpert.monthlyHours).value, 'August');
  assert.equal(getBusiestMonth([2, 2, ...Array(10).fill(0)]).value, 'January');
  for (const input of [null, [], Array(12).fill(0), [NaN, ...Array(11).fill(1)]]) assert.equal(getBusiestMonth(input), null);
  assert.equal(find(cards({ hours: 0 }).work, 'busiest-month'), undefined);
});

test('reviewers need at least one reviewed task', () => {
  assert.equal(find(cards({ reviewedTasks: 0 }).work, 'reviewer'), undefined);
  assert.ok(find(cards({ reviewedTasks: 1 }).work, 'reviewer'));
});

test('only the rarest certification appears; multiple credentials have two bands', () => {
  const group = cards().credentials;
  assert.equal(group.filter(c => c.id === 'certification').length, 1);
  assert.match(find(group, 'certification').text, /1,700\+ Rubric Fellows/);
  assert.match(find(group, 'multiple-certifications').text, /2,300\+.*2\+/);
  assert.match(find(cards({ certificationIds: ['rubric', 'multimedia', 'third', 'fourth'] }).credentials, 'multiple-certifications').text, /400\+.*3\+/);
  assert.equal(find(cards({ certificationIds: ['rubric', 'rubric'] }).credentials, 'multiple-certifications'), undefined);
  assert.equal(find(cards({ academyGraduate: false }).credentials, 'academy'), undefined);
});

test('vouch tiers and former-coworker majority', () => {
  for (const [vouches, expected] of [[0, null], [1, 'Someone new'], [2, 'Someone new'], [3, '3+ people'], [5, '5+ people'], [10, '10+ people']]) assert.equal(find(cards({ vouches }).referrals, 'personal-vouches')?.value ?? null, expected);
  assert.match(find(cards().referrals, 'personal-vouches').text, /mostly former coworkers/);
  assert.doesNotMatch(find(cards({ vouches: 6, coworkerVouches: 3 }).referrals, 'personal-vouches').text, /coworkers/);
});

test('successful referrals have singular, 3+ and 10+ variants', () => {
  for (const [successfulReferrals, expected] of [[0, null], [1, 'An open door'], [2, 'An open door'], [3, '3+ people'], [9, '3+ people'], [10, '10+ people']]) assert.equal(find(cards({ successfulReferrals }).referrals, 'successful-referrals')?.value ?? null, expected);
});

test('field ranking requires at least 50 people in the chosen tier', () => {
  for (const [count, percentile, expected] of [[249, 1, null], [250, 1, 'Top 20%'], [1000, 1, 'Top 5%'], [4999, 1, 'Top 5%'], [5000, 1, 'Top 1%'], [5000, 5.1, 'Top 10%'], [5000, 20.1, null]]) {
    const cohorts = { ...demoCohorts, fields: { software: { ...demoCohorts.fields.software, count } } };
    assert.equal(find(cards({ fieldHoursPercentile: percentile }, cohorts).rank, 'field-rank')?.value ?? null, expected);
  }
});

test('overall hours thresholds are exactly 196 and 827', () => {
  for (const [hours, expected] of [[195.99, null], [196, 'Top 10%'], [826.99, 'Top 10%'], [827, 'Top 1%']]) assert.equal(find(cards({ hours }).rank, 'hours-rank')?.value ?? null, expected);
});

test('earner rank chooses the best eligible tier, with top 1 replacing all others', () => {
  for (const [percentile, expected] of [[null, null], [0, null], [.4, 1], [1, 1], [1.1, 5], [5, 5], [5.1, 10], [10.1, 20], [20.1, 30], [30, 30], [30.1, null]]) assert.equal(getEarnerRank(percentile), expected);
  assert.equal(cards({ earnerPercentile: .5 }).rank.filter(c => c.sensitive).length, 1);
  assert.equal(find(cards({ paidInYear: false }).rank, 'earner-rank'), undefined);
});

test('one hide setting removes earner data from all card and share projections', () => {
  for (const percentile of [.5, 4.6, 28]) {
    const input = { expert: { ...demoExpert, earnerPercentile: percentile }, cohorts: demoCohorts };
    const visible = buildReport(input);
    assert.ok(visible.sections.flatMap(s => s.cards).some(c => c.sensitive));
    assert.match(buildShareModel(visible).summary, /earner/);
    const hidden = buildReport({ ...input, hideEarnerRank: true });
    assert.ok(hidden.sections.flatMap(s => s.cards).every(c => !c.sensitive));
    assert.doesNotMatch(JSON.stringify(buildShareModel(hidden)), /earner|sensitive/);
    assert.equal(hidden.hasEarnerRank, true);
  }
});

test('missing personal data produces a complete, honest universal fallback', () => {
  const report = buildReport();
  assert.equal(report.sections.length, 5);
  assert.equal(report.hasEarnerRank, false);
  assert.doesNotMatch(JSON.stringify(report), /undefined|NaN/);
  assert.ok(report.sections.every(s => s.cards.length > 0));
});

test('chapter rows preserve every eligible fact once, including sparse work data and hidden ranks', () => {
  for (const mode of ['mercor', 'personal']) {
    for (const hideEarnerRank of [false, true]) {
      const report = buildReport({ mode, expert: demoExpert, cohorts: demoCohorts, hideEarnerRank });
      for (const section of report.sections) {
        assert.equal(getChapterRows(section).length, 1);
        assert.deepEqual(getChapterRows(section).flatMap(row => row.cards), section.cards);
      }
    }
  }
  const work = buildReport({ expert: demoExpert, cohorts: demoCohorts }).sections.find(section => section.id === 'work');
  for (let mask = 1; mask < 2 ** work.cards.length; mask++) {
    const section = { ...work, cards: work.cards.filter((_, index) => mask & (1 << index)) };
    const rows = getChapterRows(section);
    assert.deepEqual(rows.flatMap(row => row.cards), section.cards);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].title, work.title);
  }
});

test('mock monthly hours reconcile and shared text starts with the report title', () => {
  assert.equal(demoExpert.monthlyHours.reduce((sum, value) => sum + value, 0), demoExpert.hours);
  const model = buildShareModel(buildReport({ expert: demoExpert, cohorts: demoCohorts }));
  assert.equal(model.isDemo, true);
  assert.match(model.summary, /^My Mercor Unwrapped 2026:/);
});
