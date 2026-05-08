# GridPulse Frontend (BIzHack2026)

GridPulse is a Vite + React frontend for visualizing live energy grid activity, household insights, alerts, and challenge/leaderboard views.

## Highlights

- Live and mock-mode WebSocket data feed
- Multi-page dashboard (city, analytics, heatmap, globe, leaderboard, challenges)
- 3D visualizations with `three` + `@react-three/fiber`
- PDF report generation support

## Tech Stack

- React 18
- Vite 5
- Zustand
- React Query
- Three.js / React Three Fiber
- Chart.js / Recharts

## Prerequisites

- Node.js `>=20.0.0`
- npm

## Local Development

```bash
npm ci
npm run dev
```

The Vite dev server runs on `http://localhost:3000`.

## Build

```bash
npm run build
```

## Available Scripts

- `npm run dev` — start development server
- `npm run build` — create production build in `dist/`
- `npm run preview` — preview production build locally

## Environment Variables

- `VITE_API_URL` (default: `http://localhost:8000`)
  - Base URL used for API proxying and HTTP requests.
- `VITE_WS_URL` (optional)
  - Explicit WebSocket URL. If omitted, it is derived from `VITE_API_URL` as `ws(s)://.../ws/live`.

## Docker

Build and run:

```bash
docker build -t gridpulse-frontend .
docker run --rm -p 3000:3000 gridpulse-frontend
```

The container serves the built frontend with Nginx on port `3000`.
