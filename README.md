# 🧪 Satisfy Lab

**100 tiny ways to make your brain happy.**

Satisfy Lab is a digital playground of exactly **100 fully interactive, satisfying toys** — pop bubble wrap, slice kinetic sand, pressure-wash grimy walls, crack safes, skip stones, swirl ink through water, build Rube Goldberg machines, and 92 more. Every toy responds to mouse, trackpad, stylus and touch, has its own physics, sounds, settings and personality.

No backend. No accounts. No API keys. Everything runs in your browser and everything you do is stored locally.

## Quick start

```bash
npm install
npm run dev
```

Open the printed URL (usually `http://localhost:5173`).

### Production build

```bash
npm run build      # type-checks, then builds to dist/
npm run preview    # serve the production build locally
```

### Automated checks

```bash
npm run check      # tsc + verifies all 100 toys are registered, unique and real
```

## What's inside

| Area | Details |
| --- | --- |
| **100 toys** | 10 categories: tactile, fluids, cleaning, organizing, cutting, drawing, particles, physics, mechanical, nature |
| **Sound** | Fully procedural Web Audio (no audio files) — pitch-jittered pops, clicks, slices, splashes; master/effects/ambient volumes, Quiet Mode; starts muted; pauses when the tab is hidden |
| **Homepage** | Interactive hero background, Surprise Me, Toy of the Day, daily challenge, recently played, favorites, live interaction counter |
| **Library** | Search, 15 filters, 5 sort modes, animated card previews, played indicators, energy labels |
| **Toy player** | Reset, randomize, per-toy settings (live), favorite, fullscreen, screenshots, prev/next/random, focus mode, auto-hiding controls, completion celebrations |
| **Modes** | Light/dark theme (soft dark, never pure black), Calm Mode, Focus Mode, quality presets (low/balanced/high/auto) |
| **Accessibility** | Keyboard navigation, visible focus states, ARIA labels, reduced-motion mode, high-contrast option, sound captions ("pop", "click"), per-toy canvas descriptions |
| **Persistence** | Favorites, history, play counts, per-toy settings, sound, theme, challenge progress and saved machine layouts — all in `localStorage` |
| **Performance** | Every toy is its own lazy chunk (~2 KB gz), pooled particles, DPR caps, pause-when-hidden, debounced resize, automatic quality scaling |

## Project layout

```
src/
  app/          App shell + hash router
  components/   Header, Home, Library, ToyCard, ToyPlayer, SettingsPanel, Diagnostics
  data/         toys.ts (registry of all 100), challenges.ts
  engines/      audio, particles, physics (verlet + circles), dirt layer, utils
  stores/       localStorage-backed app state
  toys/         100 toy modules in 10 category folders
  styles/       design system CSS
scripts/
  verify-toys.mjs   registry integrity checks (run via npm run check)
```

Each toy implements a shared interface (`ToyModule` in `src/types.ts`): `settings` schema plus a factory returning `update / render / pointer handlers / reset / randomize / destroy`. The `ToyHost` component owns the canvas lifecycle — rAF loop, DPR sizing, unified Pointer Events, pausing, cleanup — so toys only contain toy logic.

## Diagnostics

A developer-only page lives at `#/diagnostics` (linked in tiny text from the footer). It reports registered toys, duplicate IDs, missing metadata, live FPS, active animation loops, audio state, quality mode and localStorage usage, and can load-and-verify all 100 toy modules in the browser.

## Tips

- 🔊 Sound starts muted (browser autoplay rules) — tap the speaker icon.
- 🎲 Every toy has a **Randomize** that creates an attractive setup, not chaos.
- 📸 Visual toys (ink, galaxy, mandala, zen garden…) have a screenshot button.
- 🖱️ In machine builders, scroll the wheel (or press **R**) over a ramp/fan to rotate it.
- 🍃 Calm Mode filters the library to only relaxing toys and softens everything.
