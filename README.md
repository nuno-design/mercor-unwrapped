# Mercor Wrapped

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
```

## Where to edit

- `src/report.js`: report values and chapter links.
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

