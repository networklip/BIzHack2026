# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary audience is a blend of two: (1) an individual household consumer checking their own electricity usage, efficiency score, bill estimate, and how they rank against other households (gamified — leaderboard, badges, challenges), and (2) a hackathon judge/demo viewer evaluating the project's technical and AI ambition. Per the user, the hackathon-audience framing takes precedence over the consumer framing when the two pull in different directions (e.g. favor legible, impressive demonstration of capability over strict production-consumer workflow correctness).

## Product Purpose

GridPulse exists to demonstrate AI-powered grid intelligence: five distinct AI/ML capabilities (demand forecasting, anomaly detection, usage-pattern clustering, peak-load prediction, and bill estimation) running live against a simulated smart-meter network of Indian households. Its purpose is to be a compelling technical demo/prototype built for a hackathon ("blzhack2026"), not a shipped production SaaS. Success means the demo reads as ambitious, coherent, and technically impressive — not that it satisfies real-world utility operations requirements.

## Positioning

The distinguishing mechanism is showing insight a household's physical electricity meter never surfaces: per-appliance breakdowns, 24h-ahead demand forecasts, automatic anomaly/fault detection, behavioral segmentation, peak-overload warnings, and tariff-optimized bill prediction — all visualized through a live 3D city, a global grid view, heatmap terrain, and a gamified efficiency leaderboard. The claim is AI capability made visible and explorable, not a production-grade utility platform.

## Operating Context

- 11 pages/routes: Hero, City Dashboard, Analytics, Heatmap Explorer, Comparison, Household Detail, Efficiency Scorecard, Grid Stress Monitor, Global Grid Globe, Leaderboard, Challenges (plus Profile).
- India-specific grid constants: ₹/kWh tariff tiers (Standard/Commercial/Industrial/Green/Agricultural), 0.82 kg CO₂/kWh emission factor, IST peak hours 17:00–22:00.
- Household fleet is a fixed synthetic dataset (`src/data/households.js`) with zones (North/South/East/West), types (Residential/Commercial/Industrial), solar flag, tariff, efficiency score, and behavioral segment.
- Live data path: `useLiveData` hook connects to a WebSocket (`/ws/live`) and the app proxies `/api` to `VITE_API_URL` (default `http://localhost:8000`) via `vite.config.js`. PDF report generation (`pdfReport.js` + `PDFOverlay.jsx`) and a command palette, onboarding overlay, demo-mode tour, and AI chat bubble are also part of the experience.

## Capabilities and Constraints

- Confirmed: frontend is fully self-contained React/Vite; household data, AI accuracy percentages, anomaly counts, and forecast values are simulated/generated (deterministic pseudo-random via seeded functions), not measurements from real meters.
- Undecided / not confirmed: whether a real backend (FastAPI or otherwise) exists and actually serves `/api` and `/ws/live` in any deployment of this project, or whether the WebSocket/proxy config is currently a placeholder integration point with no live server behind it. Do not assume or claim a working real-time backend exists; treat this as open until confirmed.
- Terminology: "kWh" for consumption, "effScore"/efficiency score (0–100, green ≥71, amber 40–70, critical <40), "grid stress %" for load, "gridPulse" for the live aggregate snapshot object.

## Evidence on Hand

No real customer data, testimonials, case studies, or press exist — all figures (AI accuracy %, anomaly counts, household stats) are illustrative/simulated for the demo and must not be presented as real-world results in future work.

## Product Principles

- Favor demo impact and legibility for an audience over strict production-operations correctness, since the hackathon-judge audience takes precedence.
- Keep the "AI made visible" framing central — every page should make some AI/ML capability tangible, not just display raw charts.
- Preserve the gamified, consumer-facing layer (leaderboard, badges, challenges, profile) alongside the fleet/ops-style monitoring views (City, Stress, Analytics, Globe) — the product is deliberately dual-natured.
- Do not imply a production backend, real utility integration, or real customer outcomes beyond what's explicitly confirmed.
- India-specific grid/tariff/carbon constants are factual product context, not arbitrary styling — preserve them in any rework.
