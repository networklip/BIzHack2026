---
name: GridPulse
description: A nocturnal command-center for AI-powered grid intelligence
colors:
  void: "#050a14"
  surface: "#0b1524"
  signal-cyan: "#00d4ff"
  pulse-teal: "#00ffcc"
  alert-amber: "#ffaa00"
  fault-red: "#ff4d4d"
  high-orange: "#ff8800"
  clear-green: "#00ff88"
  reward-gold: "#ffd700"
  anomaly-violet: "#9b70ff"
  border-cyan: "rgba(0,212,255,0.16)"
  border-cyan-dim: "rgba(0,212,255,0.1)"
  ice-white: "#e0f4ff"
  ice-white-muted: "rgba(224,244,255,0.72)"
  ice-white-dim: "rgba(224,244,255,0.56)"
typography:
  display:
    fontFamily: "Orbitron, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "0.04em"
  label:
    fontFamily: "Inter, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "normal"
  body:
    fontFamily: "Inter, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
rounded:
  sm: "3px"
  md: "6px"
  lg: "8px"
  pill: "50%"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  base: "16px"
  lg: "24px"
  xl: "32px"
  xxl: "48px"
  xxxl: "64px"
components:
  button-primary:
    backgroundColor: "rgba(0,212,255,0.12)"
    textColor: "{colors.signal-cyan}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "0 14px"
  button-primary-hover:
    backgroundColor: "rgba(0,212,255,0.2)"
  panel-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ice-white}"
    rounded: "{rounded.lg}"
    padding: "14px"
---

# Design System: GridPulse

## Overview

**Creative North Star: "The Night Ops Deck"**

GridPulse reads as a live command deck watching a national power grid after dark — the interface itself is the night sky the grid pulses through. The canvas is near-black (`#050a14`), and everything that matters announces itself with colored light rather than ink: cyan for the neutral signal, amber for rising stress, red for fault, green for clear, violet for anomaly. Nothing sits on a white card. Depth comes from one solid step up from the void with a thin cyan border.

The deck is dense on purpose. This is a monitoring surface for an operator (and, in this product's dual life, a scoreboard for a household competing on efficiency) — screens should read as "there is a lot happening here and it's all live," not as a poster with one big idea. Whitespace is used to group related readouts, never to fill a screen with a single centered thought. Where a surface feels sparse, the fix is to add more live, purposeful signal — more readouts, more of the grid visibly alive — not to blow up type size and call it done. (The old Hero, a centred wordmark in empty rings, was the cautionary example; Home now opens straight into "My home" and the live fleet.)

Orbitron gives the product its voice in two places only: the wordmark and each page title. Everything people read or compare (labels, numbers, buttons, tables) is Inter, in sentence case, with tabular figures so changing values don't shift.

**Key Characteristics:**
- Near-black void canvas; color is light, not decoration
- Flat surfaces: no blur, no halos. Only layers that float over the page (dialogs, drawers, tooltips, toasts) cast a shadow
- Orbitron for the wordmark and page titles; Inter for everything else
- Density over emptiness: every surface should feel instrumented and alive
- Status color is semantic and consistent: cyan=neutral/live, amber=warning, red=critical, green=good, violet=anomaly/AI

**Confirmed anti-reference:** generic light-mode SaaS dashboard aesthetic (white cards, gray shadows, Inter-only type, single flat accent color). GridPulse is explicitly not that.

## Colors

Every color is a status or a signal, not a decoration — the palette exists so an operator can read the state of the grid from color alone before reading a single number.

### Primary
- **Signal Cyan** (`#00d4ff`): the default "everything is live" color. Primary buttons, active nav state, live badges, the neutral/default data series in every chart.

### Secondary
- **Pulse Teal** (`#00ffcc`): the AI/insight accent — section title ticks, AI-generated content, secondary data series. Reads as "the system telling you something," distinct from cyan's "this is just live."

### Tertiary
- **Anomaly Violet** (`#9b70ff`): reserved for AI-detected anomalies and behavioral clustering — used sparingly so it stays a strong tell when it appears.

### Status Ramp (functions as a fourth palette group)
- **Alert Amber** (`#ffaa00`): elevated/warning state — grid stress, pending items, caution.
- **Fault Red** (`#ff4d4d`): critical state — active faults, critical alerts, the hottest/worst-performing entity in any ranked list.
- **Clear Green** (`#00ff88`): good/efficient state — carbon figures, high efficiency scores, resolved items.
- **Reward Gold** (`#ffd700`): gamification-only — leaderboard #1, badges, achievements. Never used for operational status.

### Neutral
- **Void** (`#050a14`): the base canvas. Everything sits on this.
- **Surface** (`#0b1524`): every panel, opaque, with a 16% cyan border. A panel inside a panel is a quiet inset (4% ice white, no border), never a second card.
- **Ice White** (`#e0f4ff`) / **Ice White Muted** (`rgba(224,244,255,0.72)`) / **Ice White Dim** (`rgba(224,244,255,0.56)`): the text ramp, from primary reading text down to the faintest captions.

### Named Rules
**The Colour-Means-Status Rule.** A figure is ice white unless its colour says something: good, warning, high, critical, or gold for a reward. A coloured number that carries no status is a bug.

### Charts
Series use `SERIES` in `src/theme/tokens.js` (`#199ecf #d55181 #9085e9 #199e70 #c98500`), in order. The set was checked for colour-vision deficiency on the panel surface and is kept apart from the status colours. Scatter points also differ in shape. Observed data is blue and solid; forecasts are violet or dashed. Heatmaps use one blue ramp, so brighter always means more kWh. Charts are not animated: they redraw as the clock moves.

**The Gold-Is-Gamification Rule.** Reward gold never appears on an operational/monitoring surface (City, Stress, Analytics, Globe) — it is reserved entirely for the consumer-facing leaderboard/badges/challenges layer, so its appearance always signals "you earned this," never "the grid is fine."

## Typography

**Title Font:** Orbitron
**Interface Font:** Inter

Both are self-hosted variable fonts in `src/assets/fonts/`, subset to the characters the interface uses. A new symbol outside that set falls back to Arial, so check it renders.

### Type scale and floor

Sizes come only from the scale **12 / 13 / 14 / 16 / 20 / 28 px**, with **11px reserved for count badges**. Nothing renders below 12px otherwise. Tailwind's `text-*` sizes are replaced by this scale (`text-label`, `text-xs` … `text-xl`), so smaller sizes can't be written. Density comes from layout (more panels, tighter grids), never from shrinking type.

**Contrast.** Muted text is ice-white at 72% (≈9:1 on void) and dim text at 56% (≈6:1); every status colour clears 4.5:1 as text. `tests/unit/design.test.js` checks these ratios.

### Hierarchy
- **Wordmark** (Orbitron, in the navigation rail): the app uses no type above 28px.
- **Page title** (700, 20px, Orbitron): the `h1` in every `PageHeader`, with nothing above it. Identity details go in the `meta` line below.
- **Section title** (600, 15px, ice white, with a teal tick): `PanelHeader` / `h2`.
- **Numeric readout** (600, 16–28px, tabular figures): the live values in `Stat` tiles.
- **Label** (500, 12px, sentence case): stat labels, field labels, table headers.
- **Body** (400, 14px, Inter; 13px in tables; 12px captions): descriptions, table cells, chat messages, settings copy.

### Named Rules
**The One Wordmark Rule.** Anything that looks "big" should be a numeric readout paired with a small label, not a second headline.

## Layout

The grid is dense-panel, not centred-content. The shell is fixed: a **navigation rail** on the left (208px with labels at ≥1280px, 64px icons-only from 720px), a **44px status strip** across the top of the content column, and on phones a **56px bottom bar** instead of the rail. Pages start directly under the strip — the first heading sits within 110px of the top at 1440×900 (a Playwright test checks this) — and are built from `Panel` cards in CSS grid: commonly a wide primary column plus a 320–380px secondary column on desktop, collapsing to one column below 1280px. Page padding is 12/16/24px (phone/tablet/desktop), panel padding 16px (12px on phones). The assistant docks as a 380px column beside the page from 1440px, and opens as a sheet over it on narrower screens (420px wide, full width on phones).

**The Deck-Density Rule.** A finished page should feel instrumented: multiple live panels visible without scrolling, not one centered idea with room around it. When a surface feels empty, the fix is more real panels/readouts/motion at the deck's existing density — not larger single elements.

## Elevation & Depth

Structure comes from tone: void, then surface, then a faint inset. Panels cast no shadow and use no blur. Hover and focus change the border and tint, not the position.

### Shadow Vocabulary
- **Floating layers** (dialog, drawer, toast, tooltip, menu): a black shadow, because they sit over the page.
- **Live change**: a `Stat` tile's border takes its status colour for 0.6 s when the value changes.

### Named Rules
**The Flat-Deck Rule.** No `backdrop-filter`, `text-shadow` or coloured halo. They cost paint time on every update and make text harder to read.

## Shapes

Radii are small and consistent with an instrument-panel feel, not a soft consumer-app feel: buttons and badges sit at 3–4px, panels and cards at 6–8px, and true circles (`50%`) are reserved for status dots, avatar chips, and gauge rings. Borders are always 1px, always cyan-tinted at low opacity (`rgba(0,212,255,0.1–0.2)`) at rest, and jump to full-opacity status color on active/focus/hover — the border is a live indicator, not a static outline.

## Components

### Buttons
- **Shape:** 3–4px radius, 13px/600 Inter in sentence case.
- **Primary:** 12% tint of the action's tone, 1px border and text in that tone.
- **Hover:** border and tint intensify over 150 ms; nothing moves.
- **Ghost:** transparent with a hairline border, muted text; takes the tone colour on hover.
- **Size:** 36px minimum height, 44px on touch (`pointer: coarse`). Icon-only buttons are square and always carry an accessible label.
- **Chips (filters):** 32px pill (44px on touch), 12px Inter; `aria-pressed` drives the active state (tone border, tinted fill).

### Cards / Panels
- **Corner Style:** 8px (`rounded-lg`).
- **Background:** `surface`, opaque.
- **Border:** 1px, `border-cyan` (16% opacity).
- **Shadow Strategy:** none.
- **Internal Padding:** 12–14px standard, 20px for a hero-weight panel.

### Stat Tile (signature component)
The most-repeated component in the product — a live numeric readout with label above and unit below, whose border flashes when its value changes (`live` prop). This is the primary way GridPulse expresses "this number is real and moving," and it is the first component to reach for on a sparse surface.

### Section Title (signature component)
A 3×14px teal tick beside a 15px title opens every panel section.

### Navigation
Four groups, eight pages: **Home** · **Grid** (City, Stress, Map) · **Insights** (Analytics, Households, My home) · **Community**; Profile lives in the status strip's profile menu. Rail items are 40px rows with a lucide icon, a 14px label and the keyboard shortcut (1–8); the active item gets a cyan tint. On phones, Home and Community are direct tabs; Grid, Insights and More open a bottom sheet listing their pages with one-line descriptions.

### Status strip
The 44px strip replaces the old briefing and timeline: data-source badge (Simulated / Live feed), grid stress (value + band, links to Stress), open alerts (links to triage), the **shared clock** (Live, or Replay with a scrubber that expands on click and covers the last 24 hours), Trigger event, Search (⌘K), the assistant, notifications and the profile menu (with the My home selector). A one-line **attention banner** appears under it only when stress ≥90% or critical alerts are open, and can be dismissed per condition.

### Implementation

Tokens are CSS variables in `src/index.css` (`--gp-*`, with `-rgb` triples so alpha works), mapped into Tailwind in `tailwind.config.js`. Canvas and chart code reads the same values from `src/theme/tokens.js`. Components take a **tone** (`cyan · teal · violet · good · warn · high · critical · gold · muted`), never a hex value; rebuilt pages contain no inline hex colours.

Primitives live in `src/components/ui/` and are catalogued at `/styleguide` (dev builds only):

| Primitive | Notes |
|---|---|
| `Button`, `IconButton` | primary / ghost / danger, `tone`, `icon`; icon buttons require `label` |
| `Chip`, `ChipGroup` | toggle filters (`aria-pressed`) |
| `Badge` | status label with optional live dot |
| `Panel`, `PanelHeader`, `PageHeader` | solid panel; ticked h2; every page opens with `PageHeader` (real `h1`) |
| `Stat`, `ProgressBar` | live readout whose border flashes on change |
| `Tabs`, `TabPanel` | roving focus, arrow keys, Home/End |
| `DataTable` | sortable, sticky header, becomes cards under 720px |
| `Dialog`, `Drawer` | focus trap, Esc, focus restore, scroll lock (`useFocusTrap`) |
| `Tooltip` | on hover and keyboard focus, `aria-describedby` |
| `EmptyState`, `Skeleton` | every data panel has loading and empty states |
| `Switch`, `Field`, `Select` | form controls at the 36/44px control height |
| `toast()` | the single toast implementation, with an optional action (Undo) |

**Icons** are `lucide-react`, coloured by tone. Emoji are not used as icons or status markers.

## Do's and Don'ts

### Do:
- **Do** colour a number only when it reports a status; leave the rest ice white.
- **Do** take efficiency and stress colours only from `efficiencyBand()` / `stressBand()` in `src/sim/status.js` — there is one scale for each.
- **Don't** set type below 12px (11px count badges excepted) or use emoji as icons.
- **Do** default new panels to the deck's existing density (multiple live readouts per screen) rather than a single centered focal element.
- **Do** wrap every chart.js chart in `.gp-chart` with a height, so it can shrink with its panel.
- **Do** keep Orbitron to the wordmark and page titles.

### Don't:
- **Don't** center a page around one large empty hero block — that's the confirmed anti-pattern (the old Hero page), not the standard.
- **Don't** use Reward Gold outside the gamification surfaces (Leaderboard, Challenges, Profile, badges).
- **Don't** introduce display-scale headlines — page titles are 20px; scale up via numeric readouts instead.
- **Don't** float anything over page content (chat bubbles, FABs); dock it or put it in the status strip.
- **Don't** add rounded-full "soft SaaS" shapes to panels or buttons; the instrument-panel radius scale (3–8px) is deliberate.
