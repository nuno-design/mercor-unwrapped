# Mercor Unwrapped

React + Vite, with Motion for React animations and Lenis for smooth scrolling.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:5173. Vite reloads the page as source files change.

```sh
npm run build    # Production output in dist/
npm run preview  # Serve the production build locally
npm test         # Eligibility, privacy, and scroll-bend rules
```

## Where to edit

- `src/report.js`: published universal figures, eligibility rules, and the shared privacy-filtered presentation model.
- `src/demoReport.js`: realistic fictional personal and cohort inputs for the mock.
- `src/components/ShareDialog.jsx` and `src/lib/shareImage.js`: native sharing, PNG download, and clipboard summary.
- `src/components/ReportSections.jsx`: page sections and Figma artwork.
- `src/components/AnimatedNumber.jsx`: rolling digit animation, triggered once when visible; respects reduced motion and exposes the final value to screen readers.
- `src/components/Reveal.jsx`: shared section entrance motion.
- `src/hooks/useReportNavigation.js`: smooth scrolling, keyboard navigation, and section tracking.
- `src/hooks/useAmbientSoundtrack.js`: soundtrack loading, playback, and mute controls.
- `src/audio/sectionScore.js`: pentatonic chapter harmonies and felt-key arrival phrases; chord levels and voicings live in the `chapters` map. Changes wait for a 650 ms section dwell, share the master mute, and retain the continuous ambient track.
- `src/styles.css` and `src/report-layout.css`: Mercor layout, typography, and responsive styles.
- `assets/`: original SVG exports and soundtrack files, imported through Vite.

The pre-migration HTML is saved locally in `.backups/index.pre-react.html`.

## Earnings illustration in 3D

The earnings piggy bank is modeled in Blender and rendered with Three.js. The
editable source is `assets/models/mercor-piggy-bank.blend`; the website loads
`assets/models/mercor-piggy-bank.glb` when the section approaches the viewport.
It turns gently through six degrees on a 16-second cycle, pauses offscreen and
in background tabs, and uses the original SVG for reduced motion or WebGL failure.

Rebuild the model and its studio preview with Blender 4.5:

```sh
blender --background --python scripts/build-piggy-bank.py
```

`src/components/PiggyBank.jsx` handles loading and fallback, and
`src/components/piggyBankScene.js` controls lighting, framing, and motion.


## 2026 editions and mock data

Use `/?view=personal` (the default) and `/?view=mercor`, or the edition switch
in the header. Both editions retain the original illustrations, folded letter,
holographic card, soundtrack, and reduced-motion support. The personal edition
uses the mock inputs without sample labels in the UI, downloaded PNG, or copied text.

The demo expert has 642 hours (500+ tier), a Night Owl rhythm, a 26-week streak,
an August hours peak, two certifications, seven vouches, three successful
introductions, a top 5% field-hours rank, a top 10% overall-hours rank, and a top
5% earner rank. Personal data, field/country cohorts and certification details
in `demoReport.js` are fictional. Universal figures in `report.js` come from the
team's brief. Reach percentages describe expected audience eligibility, and are
not random sampling probabilities or user-facing claims.

`buildReport` accepts `{ mode, expert, cohorts, hideEarnerRank }`. Personal
sections use eligible individual cards without universal context callouts; sections
without eligible personal cards fall back to universal figures. Ineligible rank
sections disappear. The Mercor edition includes every approved universal card.
The Personal edition ends with the community totals immediately before the
shareable card, with six year metrics in place of the roles grid: expert growth,
first-year experts, certifications, Academy graduates, experts who vouched,
and people vouched for. `getChapterRows` keeps each chapter in one
illustrated row: community growth has one heading and illustration, with its
geography metrics underneath. Universal field counts sit below the opening
community totals as smaller metrics with relevant icons in the Mercor edition;
there is no separate universal field chapter. Eligible personal field stats
keep their own chapter.
Personal work stays in one row with one hero illustration: hours/persona
on the left and streak/month/reviewing on the right.
Compound universal figures are broken out into their individual metrics.

Input contract:

- Counts and aggregate hours are publication-ready lower-bound bands for `[N]+`.
- Activity totals, tasks, vouches, distinct successful referrals, days, weeks and
  longest weekly runs are for 2026, computed at one consistent stats freeze.
- Time proportions are 0–1, already computed in the expert's known time zone:
  early morning 05:00–09:00, late night 21:00–03:00, weekends, and weekday
  office hours 09:00–17:00. At least 10 tracked hours are required.
- `firstPaid` is the first-ever paid year/month; `paidInYear` means paid in 2026.
  `weeksSinceFirstPaid`, `everyWeekSinceStart`, and `activeAtFreeze` come from
  the reporting feed; the browser never infers streak continuity from totals.
- `monthlyHours` contains 12 nonnegative January–December hour totals. No array
  means no busiest-month card. Ties choose the earliest month. Never pass pay.
- `reviewedTasks` counts reviewed tasks only on projects with task tracking.
- Percentiles use the scale 0–100 (e.g. 4.6 means within the top 5%). A missing
  or zero percentile is not treated as a top rank.
- `certificationIds` contains distinct held certifications; the catalogue
  supplies published holder counts, plural cohort labels, and explanations.
- `fieldCountryPairs` is an explicit approved list with a 50-person minimum.
  The mock contains one illustrative pair. Replace with the team's top 10 and
  final pair-selection rules before connecting real data.

The proposed 10,000-hour field cutoff is implemented. The “about 1 in 4” referral
claim is implemented behind `cohorts.referralAttributionVerified`, which is off
until the team checks people with two referrers. The optional pyramids comparison
is not used; the primary 1,100+ years wording is used.

## Sharing and privacy

Earner rank starts visible. One shared setting, “Hide your earner rank,” removes
all earner tiers from report cards, the holographic card, PNGs and copied text.
The setting applies across edition switches while the page is open. It resets
to off on every page load or refresh, so earner rank starts visible.
Share previews clear stale rendered images when the setting changes and disable
image actions until the new image is ready. Native file sharing is used where
available; otherwise “Share image” downloads a PNG. “Copy summary” is separate.
The dialog shows editable share text by default; Copy and native Share use the
edited text. Changing rank privacy refreshes the text to the safe report summary.
Preview and download render the same card face as the page, including its artwork,
text layout, and resting foil finish.

Open Graph and Twitter metadata, including `public/og-mercor-2026.png`, always
contain universal figures. Personal ranks never enter share URLs or link
previews. When deploying to a fixed public origin, configure absolute URLs for
these social image metadata entries. No public personalized-report endpoint or
backend is included in this mock.

The app emits `mercor:analytics` browser events with only edition, year, demo
status, event name and channel. An analytics adapter can subscribe to
`report_opened` (once per edition per browser session), `share_preview_opened`,
`share_completed` (successful native handoff), `image_downloaded`, and
`summary_copied`. No analytics service is connected. Downloads/copies and native
handoffs are proxies for intent, not proof of a social post. A production share
rate needs distinct-expert identity and the chosen conversion definition in the
host analytics adapter.
