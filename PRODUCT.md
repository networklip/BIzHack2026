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

- 8 pages in four groups: Home; Grid (City, Stress, Map); Insights (Analytics with a Heatmap tab, Households, Household detail at `/household/:id`); Community (Leaderboard and Challenges tabs); plus Profile. Old routes redirect.
- The viewer has a "My home" household (default HH-06); Home, Community and the assistant personalise to it.
- India-specific grid constants: ₹/kWh tariff tiers (Standard/Commercial/Industrial/Green/Agricultural), 0.82 kg CO₂/kWh emission factor, IST peak hours 17:00–22:00.
- Household fleet is a fixed synthetic dataset (`src/data/households.js`) with zones (North/South/East/West), types (Residential/Commercial/Industrial), solar flag, tariff, efficiency score, and the behaviour the simulation gives each meter. `src/sim/` turns it into one deterministic hourly world (history, today, live readings, scenarios); `src/ai/` runs the five models on it in the browser.
- Live data path: the on-device engine is the data source. A WebSocket is strictly opt-in via `VITE_WS_URL`. The only server code is `api/claude.js` (Vercel function) for the assistant; without `CLAUDE_API_KEY` the assistant answers on-device. PDF reports, shareable report links, monthly bill targets with a savings plan, CSV export of the household table, a command palette, a guided tour, demo scenario triggers and a docked assistant are part of the experience.

## Capabilities and Constraints

- Confirmed: frontend is fully self-contained React/Vite; household readings are simulated (deterministic, seeded per household and calendar day), not measurements from real meters. Model metrics (MAPE, F1, silhouette, bill MAE) are real computations, but they are backtests on that simulated history and must be described that way, never as real-world accuracy.
- Decided: stay frontend-only. No real-time backend exists; the WebSocket path is an opt-in integration point only. Do not claim a working backend.
- Terminology: "kWh" for consumption, "effScore"/efficiency score (0–100, green ≥71, amber 40–70, critical <40), "grid stress %" for load, "gridPulse" for the live aggregate snapshot object.

## Evidence on Hand

No real customer data, testimonials, case studies, or press exist — all figures (AI accuracy %, anomaly counts, household stats) are illustrative/simulated for the demo and must not be presented as real-world results in future work.

## Product Principles

- Favor demo impact and legibility for an audience over strict production-operations correctness, since the hackathon-judge audience takes precedence.
- Keep the "AI made visible" framing central — every page should make some AI/ML capability tangible, not just display raw charts.
- Preserve the gamified, consumer-facing layer (leaderboard, badges, challenges, profile) alongside the fleet/ops-style monitoring views (City, Stress, Analytics, Globe) — the product is deliberately dual-natured.
- Do not imply a production backend, real utility integration, or real customer outcomes beyond what's explicitly confirmed.
- India-specific grid/tariff/carbon constants are factual product context, not arbitrary styling — preserve them in any rework.
