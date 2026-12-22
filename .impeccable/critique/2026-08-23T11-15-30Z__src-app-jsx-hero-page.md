---
target: Hero page (src/App.jsx PageHero)
total_score: 27
max_score: 40
na_heuristics: 
p0_count: 1
p1_count: 2
timestamp: 2026-08-23T11-15-30Z
slug: src-app-jsx-hero-page
---
Method: dual-agent (A: a3f89e7091c61bcc5 · B: adf1b14080ae0eca8)

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 3/4 | Nav LIVE ticker/WS dot and OperatorBriefing's live figures are strong; Hero's own top-row numbers carry no `live` treatment unlike the Stat row below — inconsistent liveness within one screen |
| 2 | Match System / Real World | 3/4 | Strong grid-operator idiom, but zero India-specific context (₹, tariff, IST) on Hero despite that being confirmed product truth |
| 3 | User Control and Freedom | 3/4 | ⌘K palette + numbered shortcuts work; no visible way to re-open the onboarding tour from Hero once dismissed |
| 4 | Consistency and Standards | 2/4 | Hero's own block skips `Panel`/`SectionTitle` entirely — the one surface not built from the shared kit; `OperatorBriefing`/`TimelineControlBar` chrome also uses 999px pill radii, violating DESIGN.md's own Shapes rule |
| 5 | Error Prevention | 4/4 | No destructive actions on this page |
| 6 | Recognition Rather Than Recall | 3/4 | Labels present under every number, but "Anomaly Rate" and "AI/ML Models: 5" have no inline definition |
| 7 | Flexibility and Efficiency | 3/4 | `[1]`–`[9]`/`[0]`/`[-]` shortcuts and ⌘K genuinely work here |
| 8 | Aesthetic and Minimalist Design | 2/4 | Under-filled relative to the product's own stated density rule, and internally inconsistent (bare block above a fully-systemized Stat row below) |
| 9 | Error Recovery | 2/4 | No visible error state on Hero; failures presumably fall back silently |
| 10 | Help and Documentation | 2/4 | Onboarding tour is the only explanatory layer and is transient; no inline "what is this" for jargon-heavy numbers |
| **Total** | | **27/40** | **Acceptable — real gaps, none blocking** |

## Design Specificity Verdict

**LLM assessment:** This Hero could belong to almost any smart-meter dashboard, not specifically an AI-grid-intelligence one. The only AI-specific signal on the whole page is a static "5 · AI/ML Models" sitting inline with three generic utility metrics. None of the five capabilities PRODUCT.md centers the product on (forecasting, anomaly detection, clustering, peak-load prediction, bill estimation) are named or shown. Strip the wordmark and the block is interchangeable with any utility dashboard landing page — more severe than "sparse," it's sparse *and* generic at once.

**Deterministic scan:** The CLI detector (`detect.mjs` over `src/`) found 79 findings project-wide (15 warning, 64 advisory): 49 undocumented color literals, 8 font-size deviations, 7 radius deviations, 7 layout-thrashing transitions, 4 bounce-easing hits, 2 overused-font hits, 1 side-tab border. Of these, ~32 reach the Hero route once shared chrome (`AIChatBubble`, `NotificationCenter`, `OnboardingOverlay`, `OperatorBriefing`, `TimelineControlBar`, `ErrorBoundary`, global CSS) is accounted for — the remaining 47 live on other pages and never execute on `/hero`. The live browser overlay (`window.impeccableScan()` against the rendered DOM) found 89 findings across 70 elements on the actual `/hero` page: 45 undersized-UI-text instances (functional text under the 11px legibility floor — nav labels at 9px, hotkey badges at 7px), 17 "ai-color-palette" hits and 13 "dark-glow" hits, 5 bounce-easing, 3 tiny-text, 2 wide-tracking, 1 low-contrast (3.4:1, below WCAG AA's 4.5:1), 1 overused-font (Inter at 88% of rendered text), plus 2 decorative-gradient hits.

**False positives / brand-aware corrections:** The 17 `ai-color-palette` and 13 `dark-glow` hits are the detector flagging exactly the aesthetic DESIGN.md just confirmed as this product's deliberate, documented identity ("The Night Ops Deck" — neon cyan-on-black with glow-as-elevation is the brief, not slop). Treat these as false positives against this specific product's confirmed brief. The `bounce-easing` and `undersized-ui-text`/`low-contrast` findings are genuine, independent of brand — they're legibility/motion-craft issues, not stylistic disagreements, and both assessments converged on them independently.

**Visual overlays:** No user-visible browser overlay is currently active (the injected `detect.js` overlay ran ephemerally during Assessment B and its live-server was stopped afterward); findings above are summarized from its console output, not a live highlight in your browser right now.

## Overall Impression

The wordmark moment is genuinely well-executed and on-brand — everything after it undersells the product. Two structural problems compound each other: the page shows generic utility numbers instead of the AI capabilities that are the entire point of GridPulse, and it's the one page in the app that doesn't use the `Panel`/`SectionTitle`/`Stat` components the rest of the product already proved out. The single biggest opportunity: replace the four generic framing stats with five small live readouts, one per AI capability — this fixes the emptiness, the genericness, and the design-system inconsistency in one move.

## What's Working

1. **The wordmark treatment** — Orbitron 900-weight, wide tracking, dual-layer cyan glow, slow rotating rings. The one element executing DESIGN.md's spec precisely; distinctive, not generic.
2. **`Stat`'s live-flash mechanic** (color-matched border + glow pulse on value change) is a well-built, on-brand micro-interaction that proves "this number is real and moving" — exactly what the rest of Hero needs and currently lacks.
3. **`OperatorBriefing`'s dynamic recommendation text**, conditionally generated from live alert/stress state, gives the surrounding chrome a genuine flicker of apparent intelligence that Hero's own content doesn't borrow from.

## Priority Issues

**[P0] Hero names zero AI capabilities**
- **Why it matters:** For a hackathon-judge audience whose evaluation criterion is explicitly "does this read as AI made visible" (PRODUCT.md), showing four generic utility metrics instead of any of the five stated AI capabilities is the single highest-leverage gap on the page.
- **Fix:** Replace or extend the framing-stat row with 5 small live readouts, one per capability (e.g. `FORECAST · next-24h conf. 94%`, `ANOMALY · 3 flagged live`, `CLUSTER · 4 behavior segments`, `PEAK · predicted 18:40`, `BILL · est. ₹2,140`), each deep-linking to its page.
- **Suggested command:** `/impeccable bolder`

**[P1] "Hourly Readings" is arithmetically mislabeled**
- **Why it matters:** `hourlyReadings = householdCount * 24 * 60` (App.jsx:76) is a minute-cadence total, not hourly (true hourly would be `×24`). It's the most prominent number on the page — a technically literate judge doing five seconds of mental math catches the mismatch, undermining the "technically coherent" bar the product sets for itself.
- **Fix:** Correct the multiplier, or relabel to match what's computed ("Minute-Level Samples/Day").
- **Suggested command:** `/impeccable clarify`

**[P1] "Anomaly Rate" reads as a system-health warning, not a flex**
- **Why it matters:** `anomalyRate = activeAlerts / householdCount * 100` routinely lands at 40-60%+ at typical demo alert counts (observed live: 47%, 53%, 60% across reloads). To an ops-literate judge, "half the fleet is anomalous" reads as a noisy, miscalibrated system — the opposite of the intended impression.
- **Fix:** Rename to what it actually measures ("Active Alert Rate"), or replace with a metric honestly framed as a capability (e.g. detection precision/count).
- **Suggested command:** `/impeccable clarify`

**[P2] Undersized UI text throughout the rendered Hero route**
- **Why it matters:** 45 live-DOM instances of functional text under the 11px legibility floor (nav labels at 9px, hotkey badges at 7px, button labels at 10px, KPI captions at 9px) plus 2 wide-tracking instances that compound the legibility cost. Independent of brand aesthetic — this is a readability floor issue, not a style disagreement, and it affects every page since most of it is shared nav/chrome.
- **Fix:** Establish a minimum functional-text floor (≥11px) distinct from decorative micro-labels; audit nav, hotkey badges, and KPI captions against it.
- **Suggested command:** `/impeccable typeset`

**[P2] Hero is the one page skipping the shared design-system components**
- **Why it matters:** `PageHero()`'s top block hand-rolls its own container instead of using `Panel`, and hand-rolls its eyebrow label instead of `SectionTitle` — the one structural surface in the product without the glass/border treatment every other panel gets, and without the signature cyan tick mark. This is a self-inflicted inconsistency, not a constraint: `Stat` is already proven correctly one row below it.
- **Fix:** Wrap the top block in `Panel`, swap the eyebrow `div` for `SectionTitle`, migrate the 4 framing numbers into `Stat` tiles with `live` set where genuinely live.
- **Suggested command:** `/impeccable bolder`

## Persona Red Flags

**Sam (accessibility-dependent user):** `ice-white-muted` (`rgba(224,244,255,0.45)`) on `#050a14` computes to ~4.1:1 — under WCAG AA's 4.5:1 minimum — and is used for nearly every label/unit caption on Hero. The live browser scan independently found a second, worse instance: 3.4:1 white-on-`#ff4444` text on a status badge. Neither `App.jsx` nor its component tree defines any custom `:focus-visible` styling (confirmed via grep) — keyboard users tabbing to "LAUNCH DASHBOARD" get a bare default outline while mouse users get the full glow treatment.

**Casey (distracted mobile user):** At 375px, the nav is `flexWrap:'nowrap', overflowX:'auto'` — 11 items become a horizontally-scrolling strip with no fade/arrow affordance. Measured live: mobile requires scrolling ~35% of total page height (1243px content in an 812px viewport) and desktop requires ~37% (1137px in 720px) — global chrome alone (nav + OperatorBriefing + TimelineControlBar) occupies the top 268px before Hero's own content starts, at real risk of pushing the primary CTA below the fold.

**Jordan (confused first-timer):** The onboarding tour is the only explanatory layer and is transient — once dismissed, "Grid Stress," "Anomaly Rate," and "AI/ML Models: 5" have no inline tooltip or definition anywhere on Hero.

## Minor Observations

- CTA styling is asymmetric: "⚡ LAUNCH DASHBOARD" carries an emoji prefix, "VIEW ANALYTICS" doesn't.
- The onboarding overlay's own CTAs are rounded-full pill buttons — another instance of the 999px-radius pattern DESIGN.md's Shapes section explicitly forbids for buttons.
- Decorative rotating rings and the `AmbientParticles` canvas carry no `aria-hidden`, adding minor screen-reader noise.
- "AI/ML Models: 5" (static) and "Anomaly Rate: 47%" (live-derived) render with identical visual treatment — no way to tell a static capability count from a live rate at a glance.
- Positive: `AmbientParticles` is gated behind `!visualSettings.reducedMotion` at the app level, not just a CSS media query — a genuinely deliberate accessibility touch.
- Bounce/elastic easing (`cubic-bezier(0.34,1.56,0.64,1)`) is already flagged in this session's `.impeccable/design.json` as a dated pattern worth replacing on the next motion pass; both assessments independently re-confirmed it live on the 4 Stat cards.

## Questions to Consider

- If a judge gives this page eight seconds, why does it currently show zero named AI models, zero forecasts, zero anomaly examples — the exact things PRODUCT.md says are the whole point?
- DESIGN.md already names Hero as the confirmed anti-pattern and writes its own fix ("add real panels, not a bigger centered idea") — what actually blocked `PageHero()` from reusing `Panel`/`SectionTitle`/`Stat` the way every other page does?
- Is "47% Anomaly Rate" really the number you want as a stranger's first data point about your AI system?
