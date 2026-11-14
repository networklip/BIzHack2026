# GridPulse

AI grid-intelligence demo over a simulated fleet of 15 Indian smart meters (React 18 + Vite + Zustand + chart.js + react-three-fiber). Frontend-only; the on-device simulator is the data engine. One Vercel function (`api/claude.js`) proxies Claude.

## Run

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint
npm test           # Vitest unit tests
npm run build
npm run test:e2e   # Playwright smoke test (uses installed Edge on Windows; PW_CHANNEL to override)
```

## Environment

Copy `.env.example` to `.env.local`. `CLAUDE_API_KEY` is server-side only. Without it the assistant answers on-device. `VITE_WS_URL` opts in to a live WebSocket feed; without it no socket is opened.

## Deploy

Vercel: set `CLAUDE_API_KEY` in project settings and deploy. `SMOKE_URL=<preview url> npm run test:e2e` runs the smoke test against a deployment.

See `PRODUCT.md`, `DESIGN.md` and `docs/plans/2026-11-14-gridpulse-overhaul-plan.md`.
