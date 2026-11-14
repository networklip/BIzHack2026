# GridPulse overhaul — audit and implementation plan

Date: 2026-11-14 · Scope: whole repo (`src/`, `api/`, build and deploy config)

## How this was produced

- Read every source file (about 8,000 lines across 45 files).
- `npm run build` passes (14s). There is no lint, type-check or test command to run.
- Drove the dev server at 1440×900 and 375×812 through Home, City, Analytics, Household, Efficiency, Stress, Globe, Leaderboard and Challenges.
- **Not verified:** the three WebGL scenes (City, Heatmap terrain, Globe) and all animation. The browser pane I tested in was hidden, so `requestAnimationFrame` never fired and the canvases stayed blank. Findings about those three scenes come from reading the code only.

## The short version

The code is tidier than the product. Earlier passes fixed structure (lazy routes, store slices, a11y attributes), so there are few crashes. What makes the site feel broken is underneath and on top of that:

1. **The numbers contradict each other.** Two unrelated data models feed the UI, so the same household shows different consumption and bills on different panels.
2. **Most "AI" and "live" content is hardcoded.** Model scores, clusters, weekly changes, challenge progress and appliance breakdowns are literals. Many controls change nothing.
3. **The shell crowds out the content.** Nav, briefing and timeline take about 220px of every page, the timeline only affects 2 of 12 pages, and type is 8–11px almost everywhere.
4. **There is no "me".** The product is pitched at a household consumer, but nothing identifies which household the viewer is, so leaderboard, challenges and bills have no personal stake.
5. **No safety net.** No tests, lint, README or `.env.example`; local dev logs errors continuously.

---

## Part 1 — Findings

### A. Data and logic bugs (verified)

| # | Problem | Evidence |
|---|---------|----------|
| A1 | **Two sources of truth for consumption.** Bills, carbon, leaderboard and comparison use `avgKwh` from `households.js`. Every chart, the 3D city, stress and the simulator use `modelHourly()`, which ignores `avgKwh` and depends only on meter type. | `gridMath.js:8-16`. HH-09 City Mall: 269 kWh/day by `avgKwh`, 58 by the model. HH-02: 202 vs 71. All three industrial meters model to 240 regardless of size. HH-12 (score 91) models to more than HH-06 (score 55). |
| A2 | Same household, two bills on one page. Comparison table uses `monthlyBill()` (from `avgKwh`); the load-curve cards under it recompute from hourly data. Household "Monthly Bill" stat excludes the time-of-day surcharge; the simulator's "Current" beside it includes it. | `PageComparison.jsx:36,127`, `PageDetail.jsx:180`, `gridMath.js:187` |
| A3 | "Consumed today" goes down. The simulator multiplies a cumulative total by random 0.98–1.02 on each pulse. | `useLiveData.js:44`; watched it read 423 → 408 → 411 kWh within a minute |
| A4 | Future hours are shown as "Actual", and anomalies are flagged in the future. The forecast chart plots all 24 hours as actual; anomalies are hardcoded at 03:00 and 15:00, so at 08:00 the page reports an anomaly at 15:00 "today". | `gridMath.js:116-139`, `PageAnalytics.jsx:126` |
| A5 | Alerts only ever accumulate. The simulator adds a critical alert roughly every two minutes and nothing resolves them, so the briefing is permanently "N critical anomalies need triage" and its other states are never seen. The seed alerts carry fixed clock times ("14:32") that don't match their `createdAt`. | `useLiveData.js:59`, `alertSlice.js:37-43`, `OperatorBriefing.jsx:31` |
| A6 | Notification ID collisions after reload. `_notifId` restarts at 100 each load while persisted notifications keep their old IDs, so new ones can duplicate them (duplicate React keys; "mark read" and "dismiss" hit two items). | `alertSlice.js:3,112` |
| A7 | Four different efficiency colour scales and two stress scales. A score of 60 is amber on one page and cyan on another. | `gridMath.js:75`, `utils/index.js:36`, `PageLeaderboard.jsx:30,105`, `gridMath.js:83` vs `utils/index.js:44` |
| A8 | Challenge countdowns restart on every page load (`now` is captured at module load). Joining a challenge only toggles a label; progress, participants and the "live feed" are static or random strings. | `PageChallenges.jsx:9-97,115-120` |
| A9 | "Focused city" is a false affordance. Picking Mumbai on the Globe retitles the City page "MUMBAI DASHBOARD" but shows the same 15 meters from Delhi, Chennai, Pune and so on. The briefing says it's "the drilldown context across analytics and stress"; neither page reads it. `?city=` then sticks to every URL. | `PageCity.jsx:42`, `OperatorBriefing.jsx:34`, `App.jsx:117` |
| A10 | The global timeline and the zone/type filters appear on every page but only City and Stress respond (Comparison responds to filters only). Scrubbing on Analytics, Household, Heatmap, Efficiency, Leaderboard or Globe does nothing. | `filters.hour` is read only in `PageCity`, `PageStress` and the chrome |
| A11 | Local dev is noisy and the AI path can't run locally. The Vite proxy strips `/api` and forwards to `localhost:8000`, so `/api/claude` returns 500 and the WebSocket retries forever. | `vite.config.js:11-17`; console shows repeated `ws://localhost:8000/ws/live failed` and 500s |
| A12 | Dead code. `src/utils/index.js` has no importers at all. Also unused: `STALE_TIMES`, `PARTICLE_CAPS`, `ANIM`, `SPACE`, `FONT`, `PAGES`, `wsConnected`, `getLiveKwh`, `filters.date`, `ThreeDLoading`, a second `DEFAULT_KPIS` with different values, a duplicate `sr()` in `pdfReport.js`, and `html2canvas` (a 201 kB chunk nothing imports directly). | grep for importers |

### B. Hardcoded or fake content presented as computed

- **Model scorecard:** "F1 0.94", "Silhouette 0.71", "Recall 0.97", "MAE ₹38" are string literals (`PageAnalytics.jsx:26-32`).
- **Clustering:** segment is a field typed into `households.js`; no clustering runs.
- **Forecast:** the model plus seeded noise, so forecast and "actual" are nearly the same line.
- **Leaderboard:** weekly change and "improved" are a hardcoded table; "kWh saved" is `(score − 50) / 20` (`PageLeaderboard.jsx:12-28,44`).
- **Household page:** appliance split is fixed per meter type; "vs yesterday", segment confidence and billing history are seeded random numbers (`PageDetail.jsx:19-23,261-264,290`).
- **Globe:** 25 world cities with invented loads, unrelated to the 15-meter Indian fleet; load includes a `liveSignal * 0.004` fudge term (`PageGlobe.jsx:394-418`).
- **PDF report:** progress steps are `setTimeout` delays (`pdfReport.js:67-78`).

PRODUCT.md accepts simulated data, so the fix isn't "get real meters". It's to make the simulation one coherent world and to compute what the UI claims to compute.

### C. UX and interaction problems (verified in the browser)

| # | Problem |
|---|---------|
| C1 | **Chrome eats the page.** Nav (52px) + briefing (~70px) + timeline (~60px) sit above every page; content starts around 220px down on a 900px screen. |
| C2 | **Type is too small.** On the Stress page at phone width, 107 of 110 text elements are under 12px and 35 are under 10px. DESIGN.md specifies 9px labels, so this is the design system itself, not drift. |
| C3 | **Tap targets are too small.** On the same page all 44 visible controls are under 32px in one dimension. |
| C4 | **Three overlapping onboarding systems:** a blocking 4-step modal on first visit, a guided tour, and a "How does GridPulse work?" link that reopens the modal. A judge's first view of the product is a dialog. |
| C5 | **Eleven flat nav items** plus five icon buttons in one row, labelled with a faint digit prefix. No grouping, and "HOUSEHOLD" silently opens HH-01. |
| C6 | **Home is still mostly empty space** (the wordmark block is 360px of rings), which DESIGN.md itself names as the anti-pattern. |
| C7 | **The chat bubble covers content** in the bottom-right corner of every page (it sits on the Zone Breakdown panel on City and on table rows elsewhere). |
| C8 | **Inconsistent page structure.** Some pages open with an 11px `SectionTitle`, others with an 18px Orbitron heading, others a plain `div`. Most pages have no `h1`. |
| C9 | **Emoji as the icon set.** They render differently per OS, ignore the colour system, and several sit in status roles. |
| C10 | **Dialogs don't trap focus.** Command palette, onboarding, notifications drawer and chat declare `aria-modal` but Tab walks out of them. Two separate toast implementations exist (`useToast` and a private one in Leaderboard). |
| C11 | **Chat is plain text.** No streaming, no markdown, and dashboard control relies on the model replying with raw JSON that the client regex-parses. |
| C12 | **Globe on a phone** is a tall empty frame with the legend overlapping the scene. Tables force 720–900px horizontal scroll. |

### D. Engineering gaps

- No ESLint, no tests, no type checking, no CI, no README, no `.env.example`.
- About 95% of styling is inline `style={{}}` with raw hex values; Tailwind is installed and used by one component. Any design change means editing hundreds of literals.
- `api/claude.js` is an open relay: the client supplies the system prompt, and there is no rate limit or origin check, so anyone with the URL can spend the key. I could not exercise this endpoint locally; its request parameters (`output_config`, `betas`, `fallbacks`) should be confirmed with one real call before the demo.
- Four files have uncommitted work (the Smart Scheduler feature). Commit it before starting.

---

## Part 2 — Decisions I've made as defaults (change any of these)

1. **Stay frontend-only.** Keep the on-device simulator as the product's data engine; make the WebSocket strictly opt-in via `VITE_WS_URL`. Building a backend adds risk without adding demo value.
2. **Add a "My home" identity.** The viewer picks one household (default HH-06, the one with the most to gain). Home, leaderboard, challenges and chat become personal; the ops views stay fleet-wide. This is what makes the consumer half of PRODUCT.md real.
3. **Consolidate 12 pages to 8** under four groups (see Phase 3). Fewer, fuller pages serve the "deck density" principle better than many thin ones.
4. **Move styling to tokens + Tailwind classes behind shared primitives,** migrating page by page as each is rebuilt, not as a big-bang rewrite.
5. **Raise the type floor to 12px (11px for uppercase labels)** and update DESIGN.md to match. Density comes from layout, not from shrinking text.
6. **Make the AI claims true with small in-browser models** rather than removing them (Phase 5).
7. **Re-scope the Globe to the fleet's own cities** (an India-centred view of Delhi, Mumbai, Chennai, Bangalore, Hyderabad, Pune, Kolkata) so it connects to the rest of the data. If you'd rather keep the world view for spectacle, it stays but gets labelled as an illustrative scale-up.

---

## Part 3 — Implementation plan

Each phase leaves the app shippable. Sizes: S ≈ under half a day, M ≈ a day, L ≈ two to three days.

### Phase 0 — Safety net (S)

- Commit the pending Smart Scheduler work.
- Add ESLint (react, react-hooks, jsx-a11y) and Vitest; add `lint` and `test` scripts.
- Add one Playwright smoke test that loads every route and fails on console errors.
- Fix the dev proxy: stop rewriting `/api`; skip the WebSocket unless `VITE_WS_URL` is set (fixes A11).
- Add `README.md` (run, build, deploy, env vars) and `.env.example`.
- Delete the dead code in A12; drop `html2canvas` and the unused `@types/*` packages.

Done when: `npm run lint && npm test && npm run build` pass and the dev console is clean on every route.

### Phase 1 — One coherent simulated world (L)

Fixes A1–A10. This goes first because every page rebuild depends on trustworthy numbers.

- **New `src/sim/` engine** replacing the split between `households.js` literals and `gridMath.modelHourly`:
  - `profiles.js`: per-type hourly load shapes, normalised to sum to 1.
  - `fleet.js`: each household's hourly kWh = `avgKwh × 24 × shape[h] × householdVariation`, so the daily total equals `avgKwh × 24` by construction. Seven days of history plus today, generated once from a seed.
  - `clock.js`: one "now" (live IST or the replay hour) that everything reads.
  - `selectors.js`: `kwhAt(hh, t)`, `dailyKwh`, `bill(hh, opts)`, `carbon`, `stress(t)`, `actualsUpTo(now)`, `forecastFrom(now)`.
- **One bill function** with an explicit `{ timeOfDay: true }` option, used everywhere (A2).
- **Monotonic cumulative total:** integrate readings; never jitter a running sum (A3).
- **Past versus future:** actuals stop at "now"; forecast continues from it; anomalies are only detected in observed data (A4).
- **Alert lifecycle:** dedupe per household and type, auto-resolve when readings return to band, age out after a window, derive the displayed time from `createdAt`, cap criticals so the briefing can reach its calm state (A5).
- **Stable IDs:** generate notification IDs with `crypto.randomUUID()` (A6).
- **One `status.js`** exporting `efficiencyBand(score)` and `stressBand(pct)` with colour, label and icon; delete the other scales (A7).
- **Challenges as state:** start/end timestamps persisted in the store; progress computed from the simulated history (A8).
- **Timeline scope:** every page either reads the shared clock or doesn't show the control (A10).
- Unit tests for the engine: totals match `avgKwh`, bills agree across call sites, cumulative total never decreases, no anomalies after "now".

Done when: any household shows the same kWh/day and the same bill on every page, and the tests above pass.

### Phase 2 — Design system foundation (M)

Fixes C2, C3, C8, C9, C10 at the root.

- **Tokens** as CSS variables in `index.css`, mapped into `tailwind.config.js`: colour roles (surface, border, text ×3, the five status colours, gold), a type scale (12 / 13 / 14 / 16 / 20 / 28, labels 11 uppercase), spacing, radii, glow levels.
- **Contrast pass:** raise muted text from 45% to about 65% alpha and dim from 25% to about 50% so body text meets 4.5:1 on `#050a14`.
- **Primitives in `src/components/ui/`:** `Button` (primary, ghost, danger; 36px min height, 44px on touch), `IconButton`, `Chip`, `Tabs`, `Panel`, `Stat`, `PageHeader` (real `h1`, description, actions slot), `DataTable` (sortable, sticky header, card layout under 720px), `Dialog` and `Drawer` (focus trap, Esc, focus restore, scroll lock), `Tooltip`, `EmptyState`, `Skeleton`, `Toast` (single implementation).
- **Icons:** replace emoji with `lucide-react`, coloured by token.
- **A `/styleguide` dev-only route** showing every primitive and state.
- Update DESIGN.md with the new type floor and component specs.

Done when: the styleguide renders every primitive in all states, keyboard-only use works for Dialog, Drawer and Tabs, and axe reports no contrast or target-size failures there.

### Phase 3 — Shell and navigation (M)

Fixes C1, C4, C5, C7.

- **Grouped navigation** (left rail on desktop, bottom bar + sheet on phones):
  - **Home** — personal + fleet overview
  - **Grid** — City, Stress, Map (the re-scoped Globe)
  - **Insights** — Analytics (with the heatmap as a tab), Households (comparison table + efficiency gauges as two views of one list), Household detail
  - **Community** — Leaderboard and Challenges as tabs of one page
  - Profile stays in the top-right menu.
- **Replace briefing + timeline with one 44px status strip:** data-source badge, stress, open alerts, the clock (live/replay with a compact scrubber that expands on click). The briefing sentence becomes a dismissible banner shown only when something needs attention.
- **First run:** drop the blocking modal. Land on Home with a small "Take the 60-second tour" card; keep the guided tour as the single onboarding path.
- **Chat:** dock as a right-side panel that pushes content on desktop, full-screen sheet on phones; the launcher moves into the status strip so nothing floats over data.
- Route redirects from the old URLs; update the command palette, shortcuts and tour steps.

Done when: content starts within 110px of the top on every page at 1440×900, nothing overlaps content at 375px, and all old URLs redirect.

### Phase 4 — Page rebuilds (L, one page at a time)

Each page is rebuilt on the Phase 1 selectors and Phase 2 primitives, in demo-priority order. Every page gets loading, empty and error states, and a phone layout.

1. **Home.** Left: "My home" card (today's use vs my usual, bill so far this month, rank, one recommended action). Right: live fleet strip with a small embedded city view. Below: the five model readouts, each showing a real computed value. Removes the empty hero block (C6).
2. **City.** Taller canvas, building height and colour legend, hover tooltips, a list view alternative for keyboard and no-WebGL users, selected-meter side panel with a sparkline.
3. **Household detail.** Proper `/household/:id` route. Header with identity and key stats; tabs for Usage (today vs typical, live feed), Bill (simulator + scheduler together), Insights (model outputs with explanations), Report.
4. **Stress.** Gauge, trend and shedding planner stay; alert rows open a detail drawer showing the reading that triggered the alert against its expected band, with acknowledge/resolve and undo.
5. **Analytics.** Forecast with a visible "now" divider, anomaly chart built from observed data, cluster scatter from real clustering, scorecard from backtests (Phase 5). Heatmap becomes a tab with a 2D grid as the default and the 3D terrain as an option.
6. **Households.** Merge Comparison and Efficiency: one filterable list with table and gauge views, multi-select to compare curves.
7. **Map.** India-centred fleet map per decision 7.
8. **Community.** Leaderboard and Challenges with "my household" highlighted, real progress, join/leave that changes state, and badges earned from simulated history.
9. **Profile.** Keep; add "My household" selector and restyle with primitives.

Done when, for each page: it uses no inline hex values, passes the smoke test at 1440 and 375, and every control visibly changes something.

### Phase 5 — Make the AI real, and add the missing features (L)

- **Forecasting:** seasonal-naive plus Holt-Winters over the 7-day history, backtested to produce a real MAPE.
- **Anomaly detection:** rolling z-score on the live stream per household; precision and recall measured against the faults the simulator injects.
- **Clustering:** k-means (k = 5) on normalised 24h load shapes, with a computed silhouette score; clusters named from their centroid's peak hours.
- **Scenario injector for demos:** a "Trigger event" menu (heatwave, feeder fault, solar dip, meter tamper) that perturbs the simulation so judges can watch detection, alerting, the briefing and the shedding planner respond. This is the single highest-impact feature for the hackathon audience.
- **Chat:** streaming responses, markdown rendering, and tool use for dashboard actions instead of JSON-in-text; server holds the system prompt.
- **Personal recommendations feed** on Home, generated from the selected household's data (tariff switch, load shift, solar).
- **Shareable household report link** alongside the PDF.

Done when: every figure on the Analytics scorecard traces to a function with a unit test, and triggering a scenario produces an alert within a few seconds.

### Phase 6 — Hardening and ship (M)

- **API proxy:** build the system prompt server-side from a `purpose` + context payload, add per-IP rate limiting and an origin check, make one real call to confirm the request parameters.
- **Accessibility:** full keyboard walk-through, screen-reader pass on Home, Household and Stress, axe clean on every route, reduced-motion respected by all three scenes.
- **Performance:** confirm three.js loads only on scene routes, pause render loops when a canvas is off-screen or the tab is hidden, check the Home route's JS stays under about 150 kB gzipped.
- **Cross-browser and device check**, including a real phone and a machine without WebGL.
- **Verify the 3D scenes visually** — the part this audit could not cover.
- Deploy to Vercel, set `CLAUDE_API_KEY`, run the smoke test against the preview URL.

---

## Suggested order and checkpoints

| Order | Phase | Size | What you can demo after it |
|-------|-------|------|----------------------------|
| 1 | 0 Safety net | S | Clean console, tests exist |
| 2 | 1 Coherent data | L | Numbers agree everywhere |
| 3 | 2 Design system | M | Styleguide page |
| 4 | 3 Shell | M | New navigation, content above the fold |
| 5 | 4 Pages (Home → Profile) | L | One finished page at a time |
| 6 | 5 Real AI + features | L | Scenario injector, live detection |
| 7 | 6 Hardening | M | Deployed, accessible build |

If time is short before a demo, the highest-value subset is Phase 0, Phase 1, the status-strip and first-run parts of Phase 3, the Home and Household rebuilds, and the scenario injector.
