# GridPulse optimization — design

## Context

GridPulse (`blzhack2026`) is a hackathon demo (per `PRODUCT.md`): an 11-page React/Vite dashboard showing simulated AI-driven electricity-grid insight for Indian households, via a 3D city, a global grid view, heatmap terrain, charts, a leaderboard/challenges layer, and an AI chat bubble. It's grown heavy, slow, and visually flat. This project is free to be restructured aggressively between sessions (not actively demoed) — see brainstorming answers below.

Codebase facts gathered before this design:

- `App.jsx` is 1218 lines mixing routing, chart config, business-logic simulation math (`sr`, `getHourly`), and data normalization. `PageGlobe.jsx` (768 lines) and `AIChatBubble.jsx` (537 lines) are similarly overloaded.
- Dead dependencies, confirmed by grep — never imported anywhere: `recharts`, `axios`, `@tanstack/react-query`. `framer-motion` is installed but also never imported.
- `useGridStore()` (Zustand) is called **with no selector in 20 places across 13 files** — every WebSocket tick re-renders nearly the whole app. This is the leading suspect for "slow."
- Zero CSS exists in the repo. Tailwind is a devDependency but never configured (no `tailwind.config.js`, no CSS import in `main.jsx`). Every visual is an inline `style={{}}` object — 196+ in `App.jsx` alone — with the same neon hex values (`#00d4ff`, `#00ff88`, `#ffaa00`, `#ff4444`, `#00ffcc`) retyped by hand hundreds of times.
- `src/constants/index.js` already defines `COLORS`, `SPACE`, `FONT`, `ANIM` token objects — but nothing in the app actually references them for styling; components hardcode literals instead.
- `vite.config.js` has no manual chunking and `chunkSizeWarningLimit` raised to 900 (masking bundle-size warnings). PDF export (`jspdf`, `html2canvas`, `pdfReport.js`) is bundled into the main chunk even though it's only used on demand.
- `useLiveData.js` is a well-built singleton WebSocket hook (ref-counted, exponential backoff, mock-data fallback) — worth preserving as-is; it's the store *consumption* pattern downstream that's the problem, not this hook.

Brainstorming answers (already confirmed with the user):

- Free to restructure aggressively; no live-demo constraint.
- Charting: consolidate & trim — turned out to be simpler than expected, since `recharts` is dead weight and only `chart.js`/`react-chartjs-2` are actually used.
- Visual direction: **refine** the existing dark neon grid-ops theme (don't replace it) — rebuild it on a real design system instead of inline styles.

Design work in Phases 0 and 3 is driven through the `impeccable` skill's own commands (`document`, `extract`, `critique`, `bolder`/`polish`) against the now-created `PRODUCT.md`, rather than an ad hoc token scheme, so the visual system stays traceable through that tool's own artifacts (`DESIGN.md`, critique snapshots).

## Phases

### Phase 0 — Design system foundation
- `/impeccable document` to generate `DESIGN.md` capturing the incumbent neon/grid-ops system as authoritative (colors, type, spacing already half-defined in `constants/index.js`).
- `/impeccable extract` to pull the repeated inline-style patterns into reusable tokens/components.
- Wire up Tailwind (already a devDependency) with a theme extending the existing `COLORS`/`SPACE`/`FONT` tokens by name; add one global `index.css`, imported once from `main.jsx`.
- Build a small primitive set (Card, Panel, StatTile, Badge, Button) used to replace the inline-style blocks in later phases.

### Phase 1 — Break up the god files
Pure refactor, no behavior change — makes Phases 2–3 safe to execute.
- `App.jsx`: extract simulation math (`sr`, `getHourly`) and normalization functions (`normalizeKpis`, `normalizeGridPulse`, `normalizeVisualSettings`) into `utils`/dedicated modules; extract chart config; slim down to a routing shell + layout components.
- `PageGlobe.jsx` and `AIChatBubble.jsx`: same treatment — separate data/logic from presentation.

### Phase 2 — Performance
Following `impeccable`'s `optimize` playbook (measure → fix biggest bottleneck → verify):
- Convert all 20 `useGridStore()` full-subscriptions to selector-based reads (`useGridStore(s => s.x)`, `shallow` for multi-field reads) — the primary fix for re-render cascades on every WebSocket tick.
- Dynamically import the PDF export path (`jspdf`, `html2canvas`, `pdfReport.js`) so it's excluded from the main bundle.
- Add manual Vite chunk splitting for the three.js/`@react-three/*`/`postprocessing` group.
- Memoize hot components in the 3D scene and chart-heavy pages (`React.memo`, `useMemo` for derived data and style objects).
- Remove `recharts`, `axios`, `@tanstack/react-query` from `package.json`.
- Extend `useAdaptiveQuality` coverage to more of the 3D/particle surfaces.
- Measure bundle size and re-render counts before/after.

### Phase 3 — UX/visual polish
- Apply the Phase 0 design system consistently across all 11 pages.
- `/impeccable critique` for a heuristic pass, then `/impeccable bolder` and/or `polish` to act on it.
- Put `framer-motion` (installed, currently unused) to work for real transitions/micro-interactions — page transitions, toast entrances, hover/press states, live-data updates.
- Consistency pass on empty/loading/error states via the existing `ErrorBoundary`/`Skeleton`.
- Accessibility pass on neon-on-dark contrast and focus states.

### Phase 4 — Verify & clean up
- Bundle-size before/after comparison.
- Smoke-test all 11 pages.
- Remove now-dead code.
- Run `node .claude/skills/impeccable/scripts/detect.mjs --json <targets>` once over the changed UI (per impeccable's manual-detector requirement) and fix what it finds.
- Final Lighthouse pass.

## Testing approach
No existing automated test suite (none found in the repo). Verification per phase is manual/measured: dev server smoke-test of all routes after Phases 1–3, bundle-size diff (`vite build`) after Phase 2, visual review after Phase 3, Lighthouse + the impeccable detector after Phase 4. No new test framework is being introduced as part of this optimization — out of scope unless the user asks separately.

## Out of scope
- Backend (`/api`, `/ws/live`) — confirmed frontend-only concern per `PRODUCT.md`; the WebSocket/mock-data fallback behavior in `useLiveData.js` is preserved as-is.
- Adding a test framework.
- Changing product scope/features — this is an optimization pass, not a feature change.
