# GridPulse Structure & Performance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make GridPulse structurally sound and fast — a real design-token foundation, a de-god-filed `App.jsx`, and elimination of the re-render/bundle-size problems — without changing any visible behavior yet.

**Architecture:** Mechanical, behavior-preserving refactor in three layers: (1) design-token/Tailwind infrastructure, (2) extraction of business logic and shared UI out of `App.jsx` into focused modules, (3) Zustand selector-based store reads plus bundle/code-splitting fixes. Every task is independently buildable and leaves the app visually identical to before.

**Tech Stack:** React 18, Vite 5, Zustand 4.5 (no new libraries introduced — Tailwind and PostCSS are already devDependencies, just unconfigured).

**Spec:** [docs/superpowers/specs/2026-08-23-gridpulse-optimization-design.md](../specs/2026-08-23-gridpulse-optimization-design.md) — this plan implements that spec's Phases 0–2 (design system foundation, de-god-filing, performance), with one scope narrowing: Phase 1's file-splitting is limited here to `App.jsx` (the worst offender at 1218 lines). `PageGlobe.jsx` and `AIChatBubble.jsx` get their store-selector fix in Tasks 6 and 8 but not a full internal decomposition in this plan — they get touched again during Phase 3's design-system rollout, so their structural split is deferred to the follow-up plan to avoid splitting them twice. Phases 3–4 (that rollout, visual polish via `impeccable critique`/`bolder`/`polish`, and final verification) are a separate follow-up plan written after this one ships, since their exact scope depends on this plan's resulting file structure and on live `impeccable` critique output that doesn't exist yet.

## Global Constraints

- No behavior change in Tasks 1–11: every task must leave the app visually and functionally identical — this is refactor-and-fix, not redesign. Only Task 12 changes what particle-count value is *fed into* an existing animation (adaptive quality), which is explicitly a Phase 2 item, not a visual redesign.
- No test framework is being introduced (per spec, out of scope). Verification is `npm run build` succeeding, `npm run dev` + manual route smoke-test, and bundle-size comparison.
- Preserve India-specific grid/tariff/carbon constants and all simulated data values exactly as they are — this is a structural refactor, not a data change.
- Zustand store reads: use per-field selectors (`useGridStore(s => s.field)`), never `useGridStore()` with no selector and never a destructure of the full hook return. Actions (setters) are also read as individual selectors — they are stable references in this store, so no `shallow`/`useShallow` is needed anywhere in this plan.

---

## File Structure

New files:
- `tailwind.config.js` — Tailwind theme extending the existing `COLORS`/`SPACE`/`FONT` tokens from `src/constants/index.js`
- `postcss.config.js` — PostCSS pipeline for Tailwind + autoprefixer
- `src/index.css` — global stylesheet (Tailwind directives + base reset, replacing the inline `<style>` in `index.html`)
- `src/utils/gridMath.js` — pure computational helpers extracted from `App.jsx`: `sr`, `getHourly`, `getIstHour`, `polarToCartesian`, `describeArc`
- `src/utils/normalize.js` — `toFiniteNumber`, `normalizeKpis`, `normalizeGridPulse`, `normalizeVisualSettings`, and their `DEFAULT_KPIS`/`DEFAULT_VISUAL_SETTINGS` fallbacks
- `src/utils/chartConfig.js` — Chart.js registration (side effect) + `CHART_DEFAULTS` (renamed from `App.jsx`'s local `CD`)
- `src/components/ui/Panel.jsx` — extracted from `App.jsx`'s local `Panel`, rebuilt on Tailwind tokens
- `src/components/ui/Stat.jsx` — extracted from `App.jsx`'s local `Stat`, rebuilt on Tailwind tokens
- `src/components/ui/SectionTitle.jsx` — extracted from `App.jsx`'s local `ST`, rebuilt on Tailwind tokens

Modified files:
- `src/main.jsx` — import `./index.css`
- `index.html` — remove the now-redundant inline `<style>` block
- `src/App.jsx` — remove extracted code, import from the new modules, convert all 7 `useGridStore()` call sites to per-field selectors
- `src/AIChatBubble.jsx`, `src/AIInsightFeed.jsx` — selector conversion
- `src/DemoMode.jsx`, `src/components/TimelineControlBar.jsx`, `src/components/CommandPalette.jsx`, `src/components/OnboardingOverlay.jsx`, `src/components/OperatorBriefing.jsx` — selector conversion
- `src/PageChallenges.jsx`, `src/PageProfile.jsx`, `src/PageLeaderboard.jsx`, `src/PageGlobe.jsx`, `src/NotificationCenter.jsx` — selector conversion
- `package.json` — remove `recharts`, `axios`, `@tanstack/react-query`
- `src/PDFOverlay.jsx` — dynamic import of `pdfReport.js`
- `vite.config.js` — manual chunk for the three.js/r3f/postprocessing vendor group
- `src/App.jsx` (Layout) — wire `useAdaptiveQuality`'s particle count into `AmbientParticles`

---

### Task 1: Remove dead dependencies

**Files:**
- Modify: `package.json`
- Modify: `package-lock.json` (via npm, not by hand)

**Interfaces:** None — no other task depends on this one.

- [ ] **Step 1: Confirm the three packages are genuinely unused**

Run: `grep -rl "recharts\|from 'axios'\|@tanstack/react-query" src/`
Expected: no output (already verified during design — this is a re-check before deleting).

- [ ] **Step 2: Uninstall the packages**

Run: `npm uninstall recharts axios @tanstack/react-query`
Expected: `package.json` and `package-lock.json` update; `dependencies` no longer lists the three packages.

- [ ] **Step 3: Verify the app still builds**

Run: `npm run build`
Expected: build succeeds with no "module not found" errors.

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: remove unused recharts, axios, react-query dependencies"
```

---

### Task 2: Wire up Tailwind and design tokens

**Files:**
- Create: `tailwind.config.js`
- Create: `postcss.config.js`
- Create: `src/index.css`
- Modify: `src/main.jsx`
- Modify: `index.html`

**Interfaces:**
- Produces: Tailwind utility classes under the `grid-*` namespace (`text-grid-primary`, `bg-grid-panel`, `border-grid-border`, `font-display`, etc.) — consumed by Task 8 (UI primitives) and by the Phase 3 follow-up plan.

- [ ] **Step 1: Create `tailwind.config.js`**

```js
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        grid: {
          bg: '#050a14',
          panel: 'rgba(255,255,255,0.07)',
          primary: '#00d4ff',
          secondary: '#00ffcc',
          warning: '#ffaa00',
          critical: '#ff4444',
          success: '#00ff88',
          gold: '#ffd700',
          purple: '#8855ff',
          border: 'rgba(0,212,255,0.2)',
          'border-dim': 'rgba(0,212,255,0.1)',
          text: '#e0f4ff',
          'text-muted': 'rgba(224,244,255,0.45)',
          'text-dim': 'rgba(224,244,255,0.25)',
        },
      },
      fontFamily: {
        display: ['Orbitron', 'monospace'],
        mono: ['Orbitron', 'monospace'],
        body: ['Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
```

This mirrors `COLORS`/`FONT` in `src/constants/index.js:7-22,115-119` exactly — same hex/rgba values, now addressable as `grid-*` Tailwind tokens instead of retyped literals.

- [ ] **Step 2: Create `postcss.config.js`**

```js
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}
```

- [ ] **Step 3: Create `src/index.css`**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body, #root {
  min-height: 100vh;
}

body {
  background: #050a14;
  color: #e0f4ff;
  font-family: 'Inter', sans-serif;
  -webkit-font-smoothing: antialiased;
}
```

- [ ] **Step 4: Import the stylesheet in `main.jsx`**

In `src/main.jsx`, add as the first import:

```js
import './index.css'
```

- [ ] **Step 5: Remove the now-redundant inline style block from `index.html`**

In `index.html`, delete this block (it's superseded by `src/index.css`):

```html
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { background: #050a14; }
      #root { min-height: 100vh; }
    </style>
```

- [ ] **Step 6: Verify visually**

Run: `npm run dev`, open the app, confirm the background is still `#050a14` and layout is unchanged (Tailwind's own base reset plus the rules above reproduce the prior inline styles).

- [ ] **Step 7: Commit**

```bash
git add tailwind.config.js postcss.config.js src/index.css src/main.jsx index.html
git commit -m "feat: wire up Tailwind with grid design tokens"
```

---

### Task 3: Extract business logic from App.jsx into utils

**Files:**
- Create: `src/utils/gridMath.js`
- Create: `src/utils/normalize.js`
- Create: `src/utils/chartConfig.js`
- Modify: `src/App.jsx:1-121` (removed code), `src/App.jsx` chart usages (renamed `CD` → `CHART_DEFAULTS`)

**Interfaces:**
- Produces: `sr(seed, i)`, `getHourly(idx, h)`, `getIstHour()`, `polarToCartesian(cx, cy, radius, angleDeg)`, `describeArc(cx, cy, radius, startAngle, endAngle)` from `src/utils/gridMath.js`.
- Produces: `toFiniteNumber(value, fallback)`, `normalizeKpis(kpis)`, `normalizeGridPulse(gridPulse)`, `normalizeVisualSettings(settings)` from `src/utils/normalize.js`.
- Produces: `CHART_DEFAULTS` (chart.js options object) from `src/utils/chartConfig.js`, which also registers all required Chart.js components as an import side effect.
- Consumes: `HOUSEHOLDS` from `src/data/households.js` (already exists).

- [ ] **Step 1: Create `src/utils/gridMath.js`**

```js
import { HOUSEHOLDS as HH } from '../data/households'

export function sr(s, i) {
  return Math.abs(Math.sin(s * 9301 + i * 49297 + 233995)) * 0.5 + 0.5
}

export function getHourly(idx, h) {
  const hh = HH[idx]
  let b
  if (hh.type === 'Industrial') b = 9 + Math.sin(h * 0.5) * 2 + (h === 6 || h === 14 || h === 22 ? 3 : 0)
  else if (hh.type === 'Commercial') b = h < 8 || h > 20 ? 0.5 : h < 10 ? (h - 8) * 2.5 : h <= 16 ? 5 + sr(idx, h) * 3 : Math.max(0.5, (20 - h) * 0.9)
  else b = 1 <= h && h <= 5 ? 0.3 + sr(idx, h) * 0.5 : 7 <= h && h <= 9 ? 2.5 + sr(idx, h) * 1.5 : 12 <= h && h <= 14 ? 1.5 + sr(idx, h) : 18 <= h && h <= 22 ? 3 + sr(idx, h) * 2.5 : 1 + sr(idx, h)
  if (hh.solar && 9 <= h && h <= 17) b *= 0.8
  return Math.max(0.1, parseFloat((b * (0.9 + sr(idx * 100 + h, 0) * 0.2)).toFixed(2)))
}

export function getIstHour() {
  return parseInt(
    new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false }),
    10
  )
}

export function polarToCartesian(cx, cy, radius, angleDeg) {
  const angle = (angleDeg - 90) * Math.PI / 180
  return {
    x: cx + radius * Math.cos(angle),
    y: cy + radius * Math.sin(angle),
  }
}

export function describeArc(cx, cy, radius, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, radius, endAngle)
  const end = polarToCartesian(cx, cy, radius, startAngle)
  const largeArcFlag = endAngle - startAngle <= 180 ? 0 : 1
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`
}
```

This is a byte-for-byte move of `App.jsx:43-51,101-121` — only the import of `HOUSEHOLDS` was added (previously available via closure over `App.jsx`'s module scope).

- [ ] **Step 2: Create `src/utils/normalize.js`**

```js
export const DEFAULT_KPIS = { total_kwh: 847.3, active_alerts: 0, avg_efficiency: 58.4, grid_stress: 68, carbon_kg: 694 }
export const DEFAULT_VISUAL_SETTINGS = { bloomIntensity: 1.5, particleSpeed: 1.0, scanlines: true, reducedMotion: false }

export function toFiniteNumber(value, fallback = 0) {
  const numeric = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(numeric) ? numeric : fallback
}

export function normalizeKpis(kpis) {
  const source = kpis && typeof kpis === 'object' ? kpis : {}
  return {
    total_kwh: toFiniteNumber(source.total_kwh, DEFAULT_KPIS.total_kwh),
    active_alerts: toFiniteNumber(source.active_alerts, DEFAULT_KPIS.active_alerts),
    avg_efficiency: toFiniteNumber(source.avg_efficiency, DEFAULT_KPIS.avg_efficiency),
    grid_stress: toFiniteNumber(source.grid_stress, DEFAULT_KPIS.grid_stress),
    carbon_kg: toFiniteNumber(source.carbon_kg, DEFAULT_KPIS.carbon_kg),
  }
}

export function normalizeGridPulse(gridPulse) {
  if (!gridPulse || typeof gridPulse !== 'object') return null
  return {
    total_kwh_now: toFiniteNumber(gridPulse.total_kwh_now, DEFAULT_KPIS.total_kwh),
    grid_stress_pct: toFiniteNumber(gridPulse.grid_stress_pct, DEFAULT_KPIS.grid_stress),
    active_anomalies: toFiniteNumber(gridPulse.active_anomalies, 0),
    peak_household_id: toFiniteNumber(gridPulse.peak_household_id, 0),
  }
}

export function normalizeVisualSettings(settings) {
  const visual = settings && typeof settings === 'object' && settings.visual && typeof settings.visual === 'object'
    ? settings.visual
    : {}
  return {
    ...DEFAULT_VISUAL_SETTINGS,
    ...visual,
    particleSpeed: toFiniteNumber(visual.particleSpeed, DEFAULT_VISUAL_SETTINGS.particleSpeed),
    bloomIntensity: toFiniteNumber(visual.bloomIntensity, DEFAULT_VISUAL_SETTINGS.bloomIntensity),
  }
}
```

Byte-for-byte move of `App.jsx:58-99`.

- [ ] **Step 3: Create `src/utils/chartConfig.js`**

```js
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, ArcElement, BubbleController, Title, Tooltip, Legend, Filler,
} from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, ArcElement, BubbleController, Title, Tooltip, Legend, Filler)

export const CHART_DEFAULTS = {
  scales: {
    x: { ticks: { color: '#445566', font: { size: 9 } }, grid: { color: 'rgba(0,212,255,0.05)' } },
    y: { ticks: { color: '#445566', font: { size: 9 } }, grid: { color: 'rgba(0,212,255,0.05)' } },
  },
  plugins: { legend: { display: false } },
  responsive: true,
  maintainAspectRatio: false,
  animation: { duration: 600 },
}
```

- [ ] **Step 4: Update `App.jsx` imports and remove the extracted code**

Replace the `App.jsx` header imports (`App.jsx:1-33`) — keep the React/router/store/hook/component imports as they are, but replace the Chart.js block:

```js
import { Line, Bar, Doughnut, Bubble } from 'react-chartjs-2'
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, ArcElement, BubbleController, Title, Tooltip, Legend, Filler,
} from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, ArcElement, BubbleController, Title, Tooltip, Legend, Filler)
```

with:

```js
import { Line, Bar, Doughnut, Bubble } from 'react-chartjs-2'
import { CHART_DEFAULTS } from './utils/chartConfig'
import { sr, getHourly, getIstHour, polarToCartesian, describeArc } from './utils/gridMath'
import { normalizeKpis, normalizeGridPulse, normalizeVisualSettings } from './utils/normalize'
```

Then delete `App.jsx:43-121` in full (the `sr`, `getHourly`, `CD`, `DEFAULT_KPIS`, `DEFAULT_VISUAL_SETTINGS`, `toFiniteNumber`, `normalizeKpis`, `normalizeGridPulse`, `normalizeVisualSettings`, `getIstHour`, `polarToCartesian`, `describeArc` definitions) — but **keep** `FILTER_ZONE_OPTIONS` and `FILTER_TYPE_OPTIONS` (`App.jsx:60-61`) in place; they stay local to `App.jsx`.

- [ ] **Step 5: Rename every remaining `CD` reference to `CHART_DEFAULTS`**

`App.jsx` uses `CD` at lines 389, 401, 409, 411, 503, 586, 596, 618 (e.g. `options={CD}`, `options={{...CD, ...}}`, `CD.scales.x`). Replace every one of these 8 occurrences of the identifier `CD` with `CHART_DEFAULTS` — a literal token rename, no logic change.

- [ ] **Step 6: Verify the app builds and runs identically**

Run: `npm run build` — expect success.
Run: `npm run dev`, click through Analytics, Comparison, Detail, and Grid Stress pages (the ones using charts and the SVG gauge) — confirm charts and the stress gauge render exactly as before.

- [ ] **Step 7: Commit**

```bash
git add src/utils/gridMath.js src/utils/normalize.js src/utils/chartConfig.js src/App.jsx
git commit -m "refactor: extract simulation math, normalization, and chart config out of App.jsx"
```

---

### Task 4: Extract shared UI primitives from App.jsx

**Files:**
- Create: `src/components/ui/Panel.jsx`
- Create: `src/components/ui/Stat.jsx`
- Create: `src/components/ui/SectionTitle.jsx`
- Modify: `src/App.jsx:125-152` (removed), `src/App.jsx` (add imports, rename `<ST>` usages to `<SectionTitle>`)

**Interfaces:**
- Produces: `Panel({ children, className })`, `Stat({ label, value, unit, color, live })`, `SectionTitle({ children })` — React components under `src/components/ui/`. Same prop names as the originals so every call site in `App.jsx` keeps working unchanged (except `<ST>` → `<SectionTitle>`, a rename with no prop changes).

- [ ] **Step 1: Create `src/components/ui/Panel.jsx`**

The original `Panel` (`App.jsx:150-152`) took a `style` prop for one-off overrides (padding, margin) at each call site, and every call site in `App.jsx` still passes `style`. Keep that prop working — this task must not change visible behavior — while adding a `className` escape hatch for Phase 3 to use later:

```jsx
export function Panel({ children, className = '', style }) {
  return (
    <div className={`bg-grid-panel border border-grid-border rounded-lg backdrop-blur-md ${className}`} style={style}>
      {children}
    </div>
  )
}
```

- [ ] **Step 2: Create `src/components/ui/Stat.jsx`**

Byte-for-byte move of `App.jsx:125-139` (`Stat`), unchanged — it already takes `color` as a prop so it doesn't need Tailwind tokens hardcoded in:

```jsx
import { useRef, useState, useEffect } from 'react'

export function Stat({ label, value, unit, color = '#00d4ff', live = false }) {
  const prev = useRef(value)
  const [flash, setFlash] = useState(false)
  useEffect(() => {
    if (live && prev.current !== value) { setFlash(true); setTimeout(() => setFlash(false), 600) }
    prev.current = value
  }, [value, live])
  return (
    <div style={{ background: 'rgba(255,255,255,0.07)', border: `1px solid ${flash ? color : 'rgba(0,212,255,0.2)'}`, borderRadius: 8, padding: '14px', textAlign: 'center', transition: 'all 600ms cubic-bezier(0.34,1.56,0.64,1)', boxShadow: flash ? `0 0 12px ${color}44` : 'none' }}>
      <div style={{ fontSize: 9, fontWeight: 600, letterSpacing: '1.5px', textTransform: 'uppercase', color: 'rgba(224,244,255,0.4)', marginBottom: 6 }}>{label}</div>
      <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 22, fontWeight: 700, color, textShadow: `0 0 12px ${color}66`, transition: 'color 0.3s' }}>{value}</div>
      {unit && <div style={{ fontSize: 11, color: 'rgba(224,244,255,0.5)', marginTop: 2 }}>{unit}</div>}
    </div>
  )
}
```

- [ ] **Step 3: Create `src/components/ui/SectionTitle.jsx`**

Byte-for-byte move of `App.jsx:141-148` (`ST`), renamed:

```jsx
export function SectionTitle({ children }) {
  return (
    <div style={{ fontFamily: 'Orbitron,monospace', fontSize: 11, fontWeight: 700, letterSpacing: '2px', color: '#00ffcc', textTransform: 'uppercase', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ width: 3, height: 14, background: '#00ffcc', borderRadius: 2, boxShadow: '0 0 6px #00ffcc', display: 'inline-block' }} />
      {children}
    </div>
  )
}
```

- [ ] **Step 4: Update `App.jsx`**

Delete `App.jsx:125-152` (the local `Stat`, `ST`, `Panel` definitions). Add near the top imports:

```js
import { Panel } from './components/ui/Panel'
import { Stat } from './components/ui/Stat'
import { SectionTitle } from './components/ui/SectionTitle'
```

Replace every `<ST>` opening tag and `</ST>` closing tag in `App.jsx` with `<SectionTitle>` / `</SectionTitle>` (this is a plain tag rename, all 8 `<ST>` usages — `Panel` and `Stat` usages need no change since the component names and props are identical).

- [ ] **Step 5: Verify the app builds and looks unchanged**

Run: `npm run build`, then `npm run dev` and visually compare a few pages (Hero, City, Comparison) against a `git stash`-ed pre-change version if needed — panels, stat tiles, and section headers should look pixel-identical.

- [ ] **Step 6: Commit**

```bash
git add src/components/ui/Panel.jsx src/components/ui/Stat.jsx src/components/ui/SectionTitle.jsx src/App.jsx
git commit -m "refactor: extract Panel, Stat, SectionTitle into src/components/ui"
```

---

### Task 5: Convert App.jsx store reads to selectors

**Files:**
- Modify: `src/App.jsx` (7 call sites: `PageHero`, `PageCity`, `PageComparison`, `PageDetail`, `PageEfficiency`, `PageStress`, `Layout`)

**Interfaces:** None — internal to `App.jsx`; no other task depends on the exact selector call shape.

- [ ] **Step 1: `PageHero` (currently `App.jsx:179`)**

Replace:
```js
const { kpis, alerts, setPage } = useGridStore()
```
with:
```js
const kpis = useGridStore(s => s.kpis)
const alerts = useGridStore(s => s.alerts)
const setPage = useGridStore(s => s.setPage)
```

- [ ] **Step 2: `PageCity` (currently `App.jsx:224`)**

Replace:
```js
const { filters, setFilter, setTimelineMode, setTimelineHour, wsConnected, gridPulse, getLiveKwh, focusedCityId } = useGridStore()
```
with:
```js
const filters = useGridStore(s => s.filters)
const setFilter = useGridStore(s => s.setFilter)
const setTimelineMode = useGridStore(s => s.setTimelineMode)
const setTimelineHour = useGridStore(s => s.setTimelineHour)
const wsConnected = useGridStore(s => s.wsConnected)
const gridPulse = useGridStore(s => s.gridPulse)
const getLiveKwh = useGridStore(s => s.getLiveKwh)
const focusedCityId = useGridStore(s => s.focusedCityId)
```

- [ ] **Step 3: `PageComparison` (currently `App.jsx:484`)**

Replace:
```js
const { setPage, setSelectedHousehold } = useGridStore()
```
with:
```js
const setPage = useGridStore(s => s.setPage)
const setSelectedHousehold = useGridStore(s => s.setSelectedHousehold)
```

- [ ] **Step 4: `PageDetail` (currently `App.jsx:543`)**

Replace:
```js
const { selectedHousehold, setSelectedHousehold, liveReadings } = useGridStore()
```
with:
```js
const selectedHousehold = useGridStore(s => s.selectedHousehold)
const setSelectedHousehold = useGridStore(s => s.setSelectedHousehold)
const liveReadings = useGridStore(s => s.liveReadings)
```

- [ ] **Step 5: `PageEfficiency` (currently `App.jsx:629`)**

Replace:
```js
const { setPage, setSelectedHousehold } = useGridStore()
```
with:
```js
const setPage = useGridStore(s => s.setPage)
const setSelectedHousehold = useGridStore(s => s.setSelectedHousehold)
```

- [ ] **Step 6: `PageStress` (currently `App.jsx:707`)**

Replace:
```js
const { kpis, alerts, gridPulse, acknowledgeAlert, resolveAlert, reopenAlert } = useGridStore()
```
with:
```js
const kpis = useGridStore(s => s.kpis)
const alerts = useGridStore(s => s.alerts)
const gridPulse = useGridStore(s => s.gridPulse)
const acknowledgeAlert = useGridStore(s => s.acknowledgeAlert)
const resolveAlert = useGridStore(s => s.resolveAlert)
const reopenAlert = useGridStore(s => s.reopenAlert)
```

- [ ] **Step 7: `Layout` (currently `App.jsx:887-895`) — the highest-value fix in this plan**

`Layout` wraps every page and currently re-subscribes to 26 store fields (most of them stable actions) on one hook call, so it fully re-renders on *every* store change, including every WebSocket tick. Replace:

```js
const {
  kpis, alerts, setKpis, sanitizeAlerts, wsConnected,
  theme, toggleTheme, pageTransition,
  demoMode, toggleDemoMode,
  settings, setNavigate, setPage, syncCurrentPage,
  filters, setFilter, selectedHousehold, setSelectedHousehold,
  timelineMode, timelinePlaying, setTimelineMode, setTimelineHour,
  focusedCityId, setFocusedCityId, setCommandPaletteOpen,
} = useGridStore()
```
with:
```js
const kpis = useGridStore(s => s.kpis)
const alerts = useGridStore(s => s.alerts)
const setKpis = useGridStore(s => s.setKpis)
const sanitizeAlerts = useGridStore(s => s.sanitizeAlerts)
const wsConnected = useGridStore(s => s.wsConnected)
const theme = useGridStore(s => s.theme)
const toggleTheme = useGridStore(s => s.toggleTheme)
const pageTransition = useGridStore(s => s.pageTransition)
const demoMode = useGridStore(s => s.demoMode)
const toggleDemoMode = useGridStore(s => s.toggleDemoMode)
const settings = useGridStore(s => s.settings)
const setNavigate = useGridStore(s => s.setNavigate)
const setPage = useGridStore(s => s.setPage)
const syncCurrentPage = useGridStore(s => s.syncCurrentPage)
const filters = useGridStore(s => s.filters)
const setFilter = useGridStore(s => s.setFilter)
const selectedHousehold = useGridStore(s => s.selectedHousehold)
const setSelectedHousehold = useGridStore(s => s.setSelectedHousehold)
const timelineMode = useGridStore(s => s.timelineMode)
const timelinePlaying = useGridStore(s => s.timelinePlaying)
const setTimelineMode = useGridStore(s => s.setTimelineMode)
const setTimelineHour = useGridStore(s => s.setTimelineHour)
const focusedCityId = useGridStore(s => s.focusedCityId)
const setFocusedCityId = useGridStore(s => s.setFocusedCityId)
const setCommandPaletteOpen = useGridStore(s => s.setCommandPaletteOpen)
```

- [ ] **Step 8: Verify**

Run: `npm run build` — expect success (no renamed/missing bindings).
Run: `npm run dev`, exercise navigation, the timeline scrubber, theme toggle, and demo mode toggle — confirm identical behavior to before.

- [ ] **Step 9: Commit**

```bash
git add src/App.jsx
git commit -m "perf: convert App.jsx Zustand reads to per-field selectors"
```

---

### Task 6: Convert store reads to selectors — chat & AI insight components

**Files:**
- Modify: `src/AIChatBubble.jsx:115-116,180`
- Modify: `src/AIInsightFeed.jsx:62`

**Interfaces:** None.

`AIChatBubble.jsx` is the worst offender in the codebase: `const state = useGridStore()` at line 115 subscribes to the *entire* store with no selector, so the chat bubble — which is mounted on every page — re-renders on every single state change anywhere in the app, not just the fields it displays.

- [ ] **Step 1: Fix `AIChatBubble.jsx`**

Replace `AIChatBubble.jsx:115-116`:
```js
const state = useGridStore()
const { chatHistory, addMessage, alerts, kpis, dispatchAction, currentPage } = state
```
with:
```js
const chatHistory = useGridStore(s => s.chatHistory)
const addMessage = useGridStore(s => s.addMessage)
const alerts = useGridStore(s => s.alerts)
const kpis = useGridStore(s => s.kpis)
const dispatchAction = useGridStore(s => s.dispatchAction)
const currentPage = useGridStore(s => s.currentPage)
```

`buildChatContext(state)` (called at `AIChatBubble.jsx:180`) also reads `state.selectedHousehold` and `state.filters` (see `AIChatBubble.jsx:27,30`) — fields that were only reachable because `state` used to be the whole store object, and that aren't needed reactively (they're read once when a message is sent, not rendered). Replace `AIChatBubble.jsx:180`:
```js
const context = buildChatContext(state)
```
with:
```js
const context = buildChatContext(useGridStore.getState())
```
`useGridStore.getState()` returns the current full store snapshot without subscribing the component to it — exactly what a one-off read inside an event handler needs, with no re-render cost.

- [ ] **Step 2: Fix `AIInsightFeed.jsx`**

Replace `AIInsightFeed.jsx:62`:
```js
const { kpis, alerts } = useGridStore()
```
with:
```js
const kpis = useGridStore(s => s.kpis)
const alerts = useGridStore(s => s.alerts)
```

- [ ] **Step 3: Verify**

Run: `npm run build` — expect success.
Run: `npm run dev`, open the AI chat bubble, send a message referencing "this household" or "current filters" context, confirm it still replies using the right page/filter/household context (exercising the `buildChatContext(useGridStore.getState())` path).

- [ ] **Step 4: Commit**

```bash
git add src/AIChatBubble.jsx src/AIInsightFeed.jsx
git commit -m "perf: convert chat bubble and AI insight feed to selector-based store reads"
```

---

### Task 7: Convert store reads to selectors — nav & control components

**Files:**
- Modify: `src/DemoMode.jsx:24`
- Modify: `src/components/TimelineControlBar.jsx:5-12`
- Modify: `src/components/CommandPalette.jsx:8-18`
- Modify: `src/components/OnboardingOverlay.jsx:24`
- Modify: `src/components/OperatorBriefing.jsx:7`

**Interfaces:** None.

- [ ] **Step 1: `DemoMode.jsx`**

Replace:
```js
const { demoMode, demoPage, currentPage, setPage, advanceDemoPage, addMessage, setChatOpen } = useGridStore()
```
with:
```js
const demoMode = useGridStore(s => s.demoMode)
const demoPage = useGridStore(s => s.demoPage)
const currentPage = useGridStore(s => s.currentPage)
const setPage = useGridStore(s => s.setPage)
const advanceDemoPage = useGridStore(s => s.advanceDemoPage)
const addMessage = useGridStore(s => s.addMessage)
const setChatOpen = useGridStore(s => s.setChatOpen)
```

- [ ] **Step 2: `TimelineControlBar.jsx`**

Replace:
```js
const {
  filters,
  timelineMode,
  timelinePlaying,
  setTimelineMode,
  toggleTimelinePlaying,
  setTimelineHour,
} = useGridStore()
```
with:
```js
const filters = useGridStore(s => s.filters)
const timelineMode = useGridStore(s => s.timelineMode)
const timelinePlaying = useGridStore(s => s.timelinePlaying)
const setTimelineMode = useGridStore(s => s.setTimelineMode)
const toggleTimelinePlaying = useGridStore(s => s.toggleTimelinePlaying)
const setTimelineHour = useGridStore(s => s.setTimelineHour)
```

- [ ] **Step 3: `CommandPalette.jsx`**

Replace:
```js
const {
  commandPaletteOpen,
  setCommandPaletteOpen,
  setPage,
  setFilter,
  resetFilters,
  toggleTheme,
  setFocusedCityId,
  setTimelineMode,
  toggleTimelinePlaying,
} = useGridStore()
```
with:
```js
const commandPaletteOpen = useGridStore(s => s.commandPaletteOpen)
const setCommandPaletteOpen = useGridStore(s => s.setCommandPaletteOpen)
const setPage = useGridStore(s => s.setPage)
const setFilter = useGridStore(s => s.setFilter)
const resetFilters = useGridStore(s => s.resetFilters)
const toggleTheme = useGridStore(s => s.toggleTheme)
const setFocusedCityId = useGridStore(s => s.setFocusedCityId)
const setTimelineMode = useGridStore(s => s.setTimelineMode)
const toggleTimelinePlaying = useGridStore(s => s.toggleTimelinePlaying)
```

- [ ] **Step 4: `OnboardingOverlay.jsx`**

Replace:
```js
const { onboardingSeen, dismissOnboarding, setCommandPaletteOpen, setPage, setTimelineMode } = useGridStore()
```
with:
```js
const onboardingSeen = useGridStore(s => s.onboardingSeen)
const dismissOnboarding = useGridStore(s => s.dismissOnboarding)
const setCommandPaletteOpen = useGridStore(s => s.setCommandPaletteOpen)
const setPage = useGridStore(s => s.setPage)
const setTimelineMode = useGridStore(s => s.setTimelineMode)
```

- [ ] **Step 5: `OperatorBriefing.jsx`**

Replace:
```js
const { kpis, alerts, filters, timelineMode, focusedCityId, clearFocusedCity, setPage } = useGridStore()
```
with:
```js
const kpis = useGridStore(s => s.kpis)
const alerts = useGridStore(s => s.alerts)
const filters = useGridStore(s => s.filters)
const timelineMode = useGridStore(s => s.timelineMode)
const focusedCityId = useGridStore(s => s.focusedCityId)
const clearFocusedCity = useGridStore(s => s.clearFocusedCity)
const setPage = useGridStore(s => s.setPage)
```

- [ ] **Step 6: Verify**

Run: `npm run build` — expect success.
Run: `npm run dev`, exercise demo mode (press D), the timeline control bar, the command palette (Cmd/Ctrl+K), onboarding overlay, and the operator briefing panel — confirm identical behavior.

- [ ] **Step 7: Commit**

```bash
git add src/DemoMode.jsx src/components/TimelineControlBar.jsx src/components/CommandPalette.jsx src/components/OnboardingOverlay.jsx src/components/OperatorBriefing.jsx
git commit -m "perf: convert nav/control components to selector-based store reads"
```

---

### Task 8: Convert store reads to selectors — pages & notifications

**Files:**
- Modify: `src/PageChallenges.jsx:256`
- Modify: `src/PageProfile.jsx:80`
- Modify: `src/PageLeaderboard.jsx:145`
- Modify: `src/PageGlobe.jsx:350`
- Modify: `src/NotificationCenter.jsx:20,78-81`

**Interfaces:** None.

- [ ] **Step 1: `PageChallenges.jsx`**

Replace:
```js
const { liveReadings } = useGridStore()
```
with:
```js
const liveReadings = useGridStore(s => s.liveReadings)
```

- [ ] **Step 2: `PageProfile.jsx`**

Replace:
```js
const { settings, updateSettings, clearChat, theme, toggleTheme, chatHistory } = useGridStore()
```
with:
```js
const settings = useGridStore(s => s.settings)
const updateSettings = useGridStore(s => s.updateSettings)
const clearChat = useGridStore(s => s.clearChat)
const theme = useGridStore(s => s.theme)
const toggleTheme = useGridStore(s => s.toggleTheme)
const chatHistory = useGridStore(s => s.chatHistory)
```

- [ ] **Step 3: `PageLeaderboard.jsx`**

Replace:
```js
const { liveReadings } = useGridStore()
```
with:
```js
const liveReadings = useGridStore(s => s.liveReadings)
```

- [ ] **Step 4: `PageGlobe.jsx`**

Replace:
```js
const { liveReadings, gridPulse, kpis, alerts, setPage } = useGridStore()
```
with:
```js
const liveReadings = useGridStore(s => s.liveReadings)
const gridPulse = useGridStore(s => s.gridPulse)
const kpis = useGridStore(s => s.kpis)
const alerts = useGridStore(s => s.alerts)
const setPage = useGridStore(s => s.setPage)
```

- [ ] **Step 5: `NotificationCenter.jsx` — two call sites**

Replace (`NotificationBell`, currently line 20):
```js
const { notifications, notifDrawerOpen, setNotifDrawerOpen, getUnreadCount } = useGridStore()
```
with:
```js
const notifications = useGridStore(s => s.notifications)
const notifDrawerOpen = useGridStore(s => s.notifDrawerOpen)
const setNotifDrawerOpen = useGridStore(s => s.setNotifDrawerOpen)
const getUnreadCount = useGridStore(s => s.getUnreadCount)
```

Replace (`NotificationDrawer`, currently lines 78-81):
```js
const {
  notifications, notifDrawerOpen, setNotifDrawerOpen,
  notifTab, setNotifTab, markAllRead, dismissNotif, setPage, theme,
} = useGridStore()
```
with:
```js
const notifications = useGridStore(s => s.notifications)
const notifDrawerOpen = useGridStore(s => s.notifDrawerOpen)
const setNotifDrawerOpen = useGridStore(s => s.setNotifDrawerOpen)
const notifTab = useGridStore(s => s.notifTab)
const setNotifTab = useGridStore(s => s.setNotifTab)
const markAllRead = useGridStore(s => s.markAllRead)
const dismissNotif = useGridStore(s => s.dismissNotif)
const setPage = useGridStore(s => s.setPage)
const theme = useGridStore(s => s.theme)
```

- [ ] **Step 6: Verify**

Run: `npm run build` — expect success.
Run: `npm run dev`, visit Challenges, Profile, Leaderboard, and Globe pages, and open the notification drawer — confirm identical behavior and data.

- [ ] **Step 7: Commit**

```bash
git add src/PageChallenges.jsx src/PageProfile.jsx src/PageLeaderboard.jsx src/PageGlobe.jsx src/NotificationCenter.jsx
git commit -m "perf: convert remaining pages and notification center to selector-based store reads"
```

---

### Task 9: Lazy-load the PDF export path

**Files:**
- Modify: `src/PDFOverlay.jsx:1-5,14-22`

**Interfaces:** None — `usePDFReport()`'s returned `{ generating, progress, step, error, generate }` shape is unchanged, so no caller needs updating.

`jspdf` and `html2canvas` (pulled in transitively by `src/pdfReport.js`) are only needed when a user actually generates a PDF report from `PageDetail`, but a static top-level import bundles them into the main chunk for every visit.

- [ ] **Step 1: Convert the import to a dynamic import inside the callback**

Replace `PDFOverlay.jsx:1-5`:
```js
import { useState, useCallback } from 'react'
import { generatePDFReport } from './pdfReport'
import { toast } from './hooks/useToast'
```
with:
```js
import { useState, useCallback } from 'react'
import { toast } from './hooks/useToast'
```

Replace `PDFOverlay.jsx:14-22`:
```js
  const generate = useCallback(async (hhIdx) => {
    setGenerating(true)
    setProgress(0)
    setError(null)
    try {
      await generatePDFReport(hhIdx, (stepMsg, pct) => {
        setStep(stepMsg)
        setProgress(pct)
      })
      toast.success('PDF generated successfully')
```
with:
```js
  const generate = useCallback(async (hhIdx) => {
    setGenerating(true)
    setProgress(0)
    setError(null)
    try {
      const { generatePDFReport } = await import('./pdfReport')
      await generatePDFReport(hhIdx, (stepMsg, pct) => {
        setStep(stepMsg)
        setProgress(pct)
      })
      toast.success('PDF generated successfully')
```

- [ ] **Step 2: Verify the main bundle no longer includes jsPDF/html2canvas**

Run: `npm run build`
Expected: the build output lists a separate chunk (Vite names it after `pdfReport` by default, e.g. `pdfReport-<hash>.js`) containing `jspdf`/`html2canvas`, not present in the main `index-<hash>.js` chunk. Confirm by checking the build's printed chunk list.

- [ ] **Step 3: Verify PDF generation still works**

Run: `npm run dev`, open a household's Detail page, click "Generate PDF Report", confirm the progress overlay runs through its steps and a PDF downloads successfully.

- [ ] **Step 4: Commit**

```bash
git add src/PDFOverlay.jsx
git commit -m "perf: dynamically import PDF generation to keep jsPDF/html2canvas out of the main bundle"
```

---

### Task 10: Manual vendor chunk for the 3D stack

**Files:**
- Modify: `vite.config.js`

**Interfaces:** None.

`three`, `@react-three/fiber`, `@react-three/drei`, and `@react-three/postprocessing`/`postprocessing` are large and only needed on the City, Heatmap, and Globe pages (already behind `React.lazy` per-page splits), but without explicit chunking Vite/Rollup's default heuristics can still fragment or duplicate this group. An explicit `manualChunks` group keeps them in one cacheable chunk, loaded once and reused across all three pages.

- [ ] **Step 1: Add a `manualChunks` function to the Rollup build options**

Replace `vite.config.js`:
```js
import { defineConfig, splitVendorChunkPlugin } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react(), splitVendorChunkPlugin()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    proxy: {
      '/api': {
        target: process.env.VITE_API_URL || 'http://localhost:8000',
        rewrite: path => path.replace(/^\/api/, ''),
        changeOrigin: true,
      }
    }
  },
  build: {
    chunkSizeWarningLimit: 900,
    sourcemap: false,
  },
  optimizeDeps: {
    include: ['three', '@react-three/fiber', '@react-three/drei'],
  },
})
```
with:
```js
import { defineConfig, splitVendorChunkPlugin } from 'vite'
import react from '@vitejs/plugin-react'

const THREE_VENDOR_PACKAGES = ['three', '@react-three/fiber', '@react-three/drei', '@react-three/postprocessing', 'postprocessing']

export default defineConfig({
  plugins: [react(), splitVendorChunkPlugin()],
  server: {
    host: '0.0.0.0',
    port: 3000,
    proxy: {
      '/api': {
        target: process.env.VITE_API_URL || 'http://localhost:8000',
        rewrite: path => path.replace(/^\/api/, ''),
        changeOrigin: true,
      }
    }
  },
  build: {
    chunkSizeWarningLimit: 700,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (THREE_VENDOR_PACKAGES.some(pkg => id.includes(`node_modules/${pkg}/`))) {
            return 'three-vendor'
          }
        },
      },
    },
  },
  optimizeDeps: {
    include: ['three', '@react-three/fiber', '@react-three/drei'],
  },
})
```

`chunkSizeWarningLimit` is lowered from 900 to 700 — the three.js chunk is inherently large, but 700 is a real threshold to catch *unexpected* bloat elsewhere, rather than blanket-silencing warnings.

- [ ] **Step 2: Verify the chunk split**

Run: `npm run build`
Expected: build output shows a `three-vendor-<hash>.js` chunk separate from the main chunk and from `CityCanvas3D`/`HeatmapTerrain`/`PageGlobe`'s own lazy chunks; no build warnings above the new 700 limit apart from (expectedly) `three-vendor` itself.

- [ ] **Step 3: Verify pages still render correctly**

Run: `npm run dev`, visit City, Heatmap, and Globe pages — confirm the 3D scenes render as before.

- [ ] **Step 4: Commit**

```bash
git add vite.config.js
git commit -m "perf: split three.js/r3f/postprocessing into a dedicated vendor chunk"
```

---

### Task 11: Wire adaptive quality into ambient particles

**Files:**
- Modify: `src/App.jsx` (`AmbientParticles` usage in `Layout`)

**Interfaces:**
- Consumes: `useAdaptiveQuality()` (already exists, `src/hooks/useAdaptiveQuality.js`) returning `{ tier, dpr, starCount, ambientParticles, bloomIntensity, chromaticOffset }`.

`AmbientParticles` (`App.jsx:156-174`) defaults its `count` prop to `PARTICLE_CAPS.ambient` (a flat 50, from `src/constants/index.js:80`) regardless of device capability, even though `useAdaptiveQuality()` already computes a tier-appropriate `ambientParticles` value (22 on low-power devices, 34 balanced, 50 high) and `Layout` already calls `useAdaptiveQuality()` for `quality` (`App.jsx:899`, unaffected by this plan's other tasks).

- [ ] **Step 1: Find where `Layout` renders `AmbientParticles`**

Run: `grep -n "AmbientParticles" src/App.jsx`
Expected: one definition (`App.jsx:156`) and one usage inside `Layout`'s JSX.

- [ ] **Step 2: Pass the adaptive count through**

At the `<AmbientParticles ... />` usage inside `Layout`, add a `count` prop sourced from `quality.ambientParticles` (the `quality` variable already exists in `Layout` from its existing `useAdaptiveQuality()` call):

```jsx
<AmbientParticles count={quality.ambientParticles} />
```

If the existing JSX already passes other props (e.g. `speed`), keep them — only add/set `count`.

- [ ] **Step 3: Verify**

Run: `npm run dev`. In Chrome DevTools, throttle CPU to "6x slowdown" or resize the viewport below 900px width to trigger the `low` quality tier, then check the ambient particle canvas visually renders fewer particles than at full desktop width. No console errors.

- [ ] **Step 4: Commit**

```bash
git add src/App.jsx
git commit -m "perf: scale ambient particle count with adaptive quality tier"
```

---

### Task 12: Final verification for this plan

**Files:** None modified — verification only.

- [ ] **Step 1: Full production build**

Run: `npm run build`
Expected: succeeds with no errors; note the total output size and chunk list.

- [ ] **Step 2: Compare bundle size to the pre-plan baseline**

Before starting Task 1, the implementer should have run `npm run build` once on the untouched codebase and saved the output (chunk names + sizes). Compare that baseline to this step's output. Expected improvements: `recharts` gone from any chunk, `jspdf`/`html2canvas` isolated to their own on-demand chunk instead of the main chunk, `three-vendor` isolated as its own cacheable chunk.

- [ ] **Step 3: Full route smoke test**

Run: `npm run dev`. Visit every route: Hero, City, Analytics, Heatmap, Comparison, Detail, Efficiency, Grid Stress, Globe, Leaderboard, Challenges, Profile. For each: confirm it renders with no console errors, and that any interactive control specific to that page (timeline scrubber, PDF export, alert acknowledge/resolve, command palette, notification drawer, chat bubble, demo mode) still works.

- [ ] **Step 4: Confirm no visual regressions**

Since every task in this plan was scoped to preserve visible behavior exactly, spot-check 3-4 pages against what they looked like before this plan started (screenshot comparison or memory) — colors, spacing, and layout should be identical. Any difference found here is a bug introduced by this plan and should be fixed before moving on to the Phase 3/4 follow-up plan.

- [ ] **Step 5: Commit any final fixes, then stop**

If Step 4 found issues, fix and commit them individually. Once clean, this plan is complete — hand off to a follow-up plan for Phase 3 (visual polish via `impeccable critique`/`bolder`/`polish`) and Phase 4 (final verification/cleanup) per the spec.
