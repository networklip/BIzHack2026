# GridPulse

AI grid intelligence over a simulated fleet of 15 Indian smart meters. React 18 + Vite + Zustand + chart.js + react-three-fiber, frontend-only, with one Vercel function (`api/claude.js`) that proxies Claude for the assistant.

Everything you see is simulated on the device — it is a hackathon demo, not real customer data (see `PRODUCT.md`). Visual language: `DESIGN.md`.

## Run

Needs Node 22.12 or newer.

```bash
npm install
npm run dev            # http://localhost:3000 (this machine only; add `-- --host` to open it to your network)
```

| Command | What it does |
|---|---|
| `npm run lint` | ESLint (react, react-hooks, jsx-a11y) |
| `npm test` | Vitest unit tests in `tests/unit`: simulation, detection, models, budgets, store, assistant, API proxy, design tokens |
| `npm run build` | Production build into `dist/` |
| `npm run check` | lint + test + build |
| `npm run test:e2e` | Playwright. Every page at desktop, tablet and phone sizes (no console errors, no sideways scroll, axe WCAG 2.2 AA), old links, and the main flows. Uses the installed Edge on Windows (`PW_CHANNEL` to override). Starts the dev server unless `SMOKE_URL` is set. |
| `npx playwright test -c playwright.visual.config.js` | Renders the two WebGL scenes headless and saves screenshots (`SHOT_DIR`) |

## How it works

- **One simulated world** — `src/sim/`. Each meter's hourly kWh is a deterministic function of (household, IST calendar day, hour): `avgKwh × 24 × behaviour shape × weekday × slow trend × noise`, plus labelled injected faults. The typical day totals exactly `avgKwh × 24`, so every page shows the same kWh/day and the same bill (`bill()` in `selectors.js`, with time-of-day pricing). One clock (`clock.js`): live, or replay of the last 24 hours — nothing after "now" is ever shown as observed. Energy is integrated, so running totals only grow.
- **The live engine** — `src/sim/engine.js` samples all 15 meters every 2 s, runs a streaming anomaly detector per meter, and raises / auto-resolves / ages out alerts.
- **The five models** — `src/ai/`, all in the browser: Holt-Winters vs seasonal-naive forecasting picked by rolling backtest (MAPE), rolling z-score anomaly detection scored against injected faults (precision / recall / F1), k-means clustering on load shapes (silhouette), peak-hour prediction, and a bill-estimate backtest. Every scorecard figure comes from a tested function.
- **Demo events** — "Trigger event" in the status strip (heatwave, feeder fault, solar dip, meter tamper) perturbs the simulation; the detector raises alerts within a few seconds and resolves them when the event ends.
- **Bill targets and savings plans** — each household's Plan tab (`src/sim/budget.js`). Set a monthly target to see where the bill is heading, what is left per day and the running bill; choose recommendations to see their combined effect. Home shows the progress for "My home", and a notification appears once a month if the projection passes the target. Saved in the browser.
- **Assistant** — streams from Claude through `api/claude.js` when `CLAUDE_API_KEY` is set (tool calls drive the dashboard); otherwise an on-device assistant answers from the same data.

Pages: Home · Grid (City, Stress, Map) · Insights (Analytics, Households, Household detail) · Community · Profile. Old URLs (`/city`, `/globe`, `/heatmap`, `/comparison`, `/efficiency`, `/detail?household=N`, `/leaderboard`, `/challenges`) redirect.

## Environment

Copy `.env.example` to `.env.local`.

| Variable | Where | Purpose |
|---|---|---|
| `CLAUDE_API_KEY` | server only | Enables Claude answers. Never prefix with `VITE_`. |
| `ALLOWED_ORIGINS` | server only | Extra origins allowed to call `/api/claude` (own origin is always allowed) |
| `VITE_WS_URL` | build time | Opt-in live meter WebSocket. Unset = on-device simulation. |
| `VITE_API_URL` | dev only | Proxy `/api` to a backend instead of serving `api/claude.js` locally |

`api/claude.js` builds the system prompt server-side from a validated context, checks the request origin, rate-limits per IP (12/min per warm instance) and pins the model (`claude-opus-5-5`, low effort, server-side refusal fallback).

## Deploy

**Vercel:** set `CLAUDE_API_KEY` in Project → Settings → Environment Variables, deploy, then run the smoke test against the preview:

```bash
SMOKE_URL=https://<preview>.vercel.app npx playwright test
```

`vercel.json` and `nginx.conf` set the same security headers, including a content security policy that allows only this site's own scripts, fonts and connections (plus secure WebSockets). A new third-party script, font or API must be added to both.

**Docker / nginx:** `docker build -t gridpulse . && docker run -p 3000:3000 gridpulse`. The static image has no Claude proxy; nginx answers the health probe so the app uses its on-device assistant.
