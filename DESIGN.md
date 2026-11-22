---
name: GridPulse
description: A nocturnal command-center for AI-powered grid intelligence
colors:
  void: "#050a14"
  panel-glass: "rgba(255,255,255,0.07)"
  signal-cyan: "#00d4ff"
  pulse-teal: "#00ffcc"
  alert-amber: "#ffaa00"
  fault-red: "#ff4d4d"
  high-orange: "#ff8800"
  clear-green: "#00ff88"
  reward-gold: "#ffd700"
  anomaly-violet: "#9b70ff"
  border-cyan: "rgba(0,212,255,0.2)"
  border-cyan-dim: "rgba(0,212,255,0.1)"
  ice-white: "#e0f4ff"
  ice-white-muted: "rgba(224,244,255,0.72)"
  ice-white-dim: "rgba(224,244,255,0.56)"
typography:
  display:
    fontFamily: "Orbitron, monospace"
    fontSize: "clamp(1.75rem, 4vw, 2.375rem)"
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: "0.25em"
  label:
    fontFamily: "Orbitron, monospace"
    fontSize: "11px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.15em"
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
    backgroundColor: "linear-gradient(135deg, {colors.signal-cyan}22, {colors.signal-cyan}0d)"
    textColor: "{colors.signal-cyan}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "11px 28px"
  button-primary-hover:
    backgroundColor: "linear-gradient(135deg, {colors.signal-cyan}33, {colors.signal-cyan}14)"
  panel-card:
    backgroundColor: "{colors.panel-glass}"
    textColor: "{colors.ice-white}"
    rounded: "{rounded.lg}"
    padding: "14px"
---

# Design System: GridPulse

## Overview

**Creative North Star: "The Night Ops Deck"**

GridPulse reads as a live command deck watching a national power grid after dark — the interface itself is the night sky the grid pulses through. The canvas is near-black (`#050a14`), and everything that matters announces itself with colored light rather than ink: cyan for the neutral signal, amber for rising stress, red for fault, green for clear, violet for anomaly. Nothing sits on a white card. Depth comes from translucent glass panels stacked on darkness and from glow radiating outward from live values, not from gray drop shadows.

The deck is dense on purpose. This is a monitoring surface for an operator (and, in this product's dual life, a scoreboard for a household competing on efficiency) — screens should read as "there is a lot happening here and it's all live," not as a poster with one big idea. Whitespace is used to group related readouts, never to fill a screen with a single centered thought. Where a surface feels sparse, the fix is to add more live, purposeful signal — more readouts, more of the grid visibly alive — not to blow up type size and call it done. (The old Hero, a centred wordmark in empty rings, was the cautionary example; Home now opens straight into "My home" and the live fleet.)

Typography carries the "control terminal" identity: Orbitron, uppercase, wide-tracked, for anything that is a label, a number, or a title — it is what makes this feel like instrument panel type instead of a marketing page. Inter is reserved for actual reading text (descriptions, table cells, longer copy) and stays a supporting voice, never the lead.

**Key Characteristics:**
- Near-black void canvas; color is light, not decoration
- Glow (colored blur) is the elevation system — there are no gray shadows anywhere
- Orbitron for anything numeric/label/title; Inter only for prose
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
- **Anomaly Violet** (`#8855ff`): reserved for AI-detected anomalies and behavioral clustering — used sparingly so it stays a strong tell when it appears.

### Status Ramp (functions as a fourth palette group)
- **Alert Amber** (`#ffaa00`): elevated/warning state — grid stress, pending items, caution.
- **Fault Red** (`#ff4444`): critical state — active faults, critical alerts, the hottest/worst-performing entity in any ranked list.
- **Clear Green** (`#00ff88`): good/efficient state — carbon figures, high efficiency scores, resolved items.
- **Reward Gold** (`#ffd700`): gamification-only — leaderboard #1, badges, achievements. Never used for operational status.

### Neutral
- **Void** (`#050a14`): the base canvas. Everything sits on this.
- **Panel Glass** (`rgba(255,255,255,0.07)`): the only "surface" color — a translucent lift off the void, always paired with a cyan-tinted border and backdrop blur.
- **Ice White** (`#e0f4ff`) / **Ice White Muted** (`rgba(224,244,255,0.45)`) / **Ice White Dim** (`rgba(224,244,255,0.25)`): the text ramp, from primary reading text down to the faintest captions.

### Named Rules
**The Light-Not-Ink Rule.** Meaning is carried by colored glow and color-coded status, never by dark text on a light card. If a value matters, it gets a status color; if it doesn't, it's ice-white-muted.

**The Gold-Is-Gamification Rule.** Reward gold never appears on an operational/monitoring surface (City, Stress, Analytics, Globe) — it is reserved entirely for the consumer-facing leaderboard/badges/challenges layer, so its appearance always signals "you earned this," never "the grid is fine."

## Typography

**Display/Label Font:** Orbitron (with monospace fallback)
**Body Font:** Inter (with sans-serif fallback)

**Character:** Orbitron is the instrument-panel voice — every number, label, title, and button reads like it's printed on a control terminal, uppercase and wide-tracked. Inter is the only place the interface sounds like a person rather than a machine, and it is deliberately kept small and secondary.

### Type scale and floor

Sizes come only from the scale **12 / 13 / 14 / 16 / 20 / 28 px**, with **11px reserved for uppercase Orbitron labels**. Nothing renders below 12px otherwise. Tailwind's `text-*` sizes are replaced by this scale (`text-label`, `text-xs` … `text-xl`), so smaller sizes can't be written. Density comes from layout (more panels, tighter grids), never from shrinking type.

**Contrast.** Muted text is ice-white at 72% (≈9:1 on void) and dim text at 56% (≈6:1); every status colour clears 4.5:1 as text. `src/theme/tokens.test.js` checks these ratios.

### Hierarchy
- **Display** (900, `clamp(1.75rem, 4vw, 2.375rem)`, 1.1 line-height, 0.25em tracking): reserved for brand moments; the app itself uses no type above 28px. The GRIDPULSE wordmark lives in the navigation rail at 13px, wide-tracked.
- **Page title** (700, 20px, 0.08em tracking, uppercase, Orbitron): the `h1` in every `PageHeader`.
- **Section title** (700, 13px, 0.12em tracking, uppercase, teal, with the glowing tick): `PanelHeader` / `h2`.
- **Numeric readout** (700, 16–26px, Orbitron): the actual live values in `Stat` tiles and KPI displays — this is the most-repeated type role in the product and should feel like the thing you came to look at.
- **Label** (700, 11px, 0.14em tracking, uppercase, Orbitron): field labels, badges, nav items, table headers — the connective tissue between readouts. 11px is the floor for uppercase labels only.
- **Body** (400, 14px, Inter; 13px in tables; 12px captions): descriptions, table cells, chat messages, settings copy.

### Named Rules
**The One Wordmark Rule.** True Display-scale type (26px+) is reserved for the GRIDPULSE wordmark itself. Everything else that looks "big" should be a numeric readout (Orbitron, but sized 16–26px, always paired with a small label), not a second display headline — this keeps the instrument-panel character instead of drifting toward a marketing headline.

## Layout

The grid is dense-panel, not centred-content. The shell is fixed: a **navigation rail** on the left (208px with labels at ≥1280px, 64px icons-only from 720px), a **44px status strip** across the top of the content column, and on phones a **56px bottom bar** instead of the rail. Pages start directly under the strip — the first heading sits within 110px of the top at 1440×900 (a Playwright test checks this) — and are built from `Panel` cards in CSS grid: commonly a wide primary column plus a 320–380px secondary column on desktop, collapsing to one column below 1280px. Page padding is 12/16/24px (phone/tablet/desktop), panel padding 16px (12px on phones). The assistant docks as a 380px right panel that pushes content at ≥1024px and becomes a full-screen sheet below that, so nothing ever floats over data.

**The Deck-Density Rule.** A finished page should feel instrumented: multiple live panels visible without scrolling, not one centered idea with room around it. When a surface feels empty, the fix is more real panels/readouts/motion at the deck's existing density — not larger single elements.

## Elevation & Depth

GridPulse has no gray drop shadows anywhere. Depth is conveyed two ways: **tonal layering** (translucent white-on-black panels at 4–7% opacity, lifted off the void with a cyan-tinted 1px border and `backdrop-blur`) for structural surfaces, and **glow** (a colored, blurred halo matching the element's own status color) for anything live or interactive. Glow intensifies on state change or hover — it is a response to liveness, not a static decoration.

### Shadow Vocabulary
- **Live-flash glow** (`box-shadow: 0 0 12px {statusColor}44`): fired on a `Stat` tile when its live value changes — the glow color is always the value's own status color.
- **Hover-lift glow** (`box-shadow: 0 0 20px {accentColor}44`, paired with `translateY(-2px)`): primary buttons on hover.
- **Readout glow** (`text-shadow: 0 0 12px {statusColor}73`): on `Stat` values and the stress gauge figure — the value glows in its own status colour.
- **Ambient tick glow** (`box-shadow: 0 0 6px {accentColor}`): small accent marks (the `SectionTitle` tick, live-status dots).

### Named Rules
**The Glow-Not-Shadow Rule.** Nothing in this system ever gets a neutral gray `box-shadow`. If an element needs to lift, it either gets tonal glass layering (structural) or a status-colored glow (live/interactive). A gray shadow appearing anywhere is a bug, not a style choice.

## Shapes

Radii are small and consistent with an instrument-panel feel, not a soft consumer-app feel: buttons and badges sit at 3–4px, panels and cards at 6–8px, and true circles (`50%`) are reserved for status dots, avatar chips, and gauge rings. Borders are always 1px, always cyan-tinted at low opacity (`rgba(0,212,255,0.1–0.2)`) at rest, and jump to full-opacity status color on active/focus/hover — the border is a live indicator, not a static outline.

## Components

### Buttons
- **Shape:** 3–4px radius, uppercase Orbitron label, 0.15–0.2em letter-spacing.
- **Primary:** transparent-to-tinted gradient background in the action's status color (`linear-gradient(135deg, {color}22, {color}0d)`), 1px solid border in the same full-opacity color, text in that color.
- **Hover:** border/background intensify, glow appears (`0 0 20px {color}44`), lifts 2px via `translateY`.
- **Ghost:** transparent with a hairline border, muted text; takes the tone colour on hover.
- **Size:** 36px minimum height, 44px on touch (`pointer: coarse`). Icon-only buttons are square and always carry an accessible label.
- **Chips (filters):** 32px pill (44px on touch), 12px Inter; `aria-pressed` drives the active state (tone border, tinted fill, soft glow).

### Cards / Panels
- **Corner Style:** 8px (`rounded-lg`).
- **Background:** `panel-glass` (7% white) over void, with `backdrop-blur`.
- **Border:** 1px, `border-cyan` (20% opacity) at rest.
- **Shadow Strategy:** none at rest — glass layering only; glow only appears on child elements (Stat flashes, live dots), not the panel shell itself.
- **Internal Padding:** 12–14px standard, 20px for a hero-weight panel.

### Stat Tile (signature component)
The most-repeated component in the product — a live numeric readout with label above and unit below, that flashes a status-colored glow and border when its value changes (`live` prop). This is the primary way GridPulse expresses "this number is real and moving," and it is the first component to reach for on a sparse surface.

### Section Title (signature component)
A small cyan-ticked uppercase label (3×14px glowing tick + Orbitron text) that opens every panel section — the deck's recurring "this is a labeled instrument" signature.

### Navigation
Four groups, eight pages: **Home** · **Grid** (City, Stress, Map) · **Insights** (Analytics, Households, My home) · **Community**; Profile lives in the status strip's profile menu. Rail items are 40px rows with a lucide icon, a 14px label and the keyboard shortcut (1–8) in dim Orbitron; the active item gets a cyan tint and a 2px cyan inner edge. On phones, Home and Community are direct tabs; Grid, Insights and More open a bottom sheet listing their pages with one-line descriptions.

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
| `Panel`, `PanelHeader`, `PageHeader` | glass panel; ticked h2; every page opens with `PageHeader` (real `h1`) |
| `Stat`, `ProgressBar` | live readout with flash-on-change glow |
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
- **Do** use a status color (cyan/amber/red/green/violet) for every number that represents live grid state; use `ice-white-muted` only for non-live captions.
- **Do** take efficiency and stress colours only from `efficiencyBand()` / `stressBand()` in `src/sim/status.js` — there is one scale for each.
- **Don't** set type below 12px (11px uppercase labels excepted) or use emoji as icons.
- **Do** default new panels to the deck's existing density (multiple live readouts per screen) rather than a single centered focal element.
- **Do** use glow (colored blur) for every elevation/emphasis need; never introduce a gray `box-shadow`.
- **Do** keep Orbitron for anything numeric, labeled, or titled; keep Inter confined to prose.

### Don't:
- **Don't** center a page around one large empty hero block — that's the confirmed anti-pattern (the old Hero page), not the standard.
- **Don't** use Reward Gold outside the gamification surfaces (Leaderboard, Challenges, Profile, badges).
- **Don't** introduce display-scale headlines — page titles are 20px; scale up via numeric readouts instead.
- **Don't** float anything over page content (chat bubbles, FABs); dock it or put it in the status strip.
- **Don't** add rounded-full "soft SaaS" shapes to panels or buttons; the instrument-panel radius scale (3–8px) is deliberate.
