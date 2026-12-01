# Lead Line Lens: instructions for AI coding tools

Read this before every task. If something here is out of date, say so instead of guessing.

## What we're building
Lead Line Lens is a web app for New York City residents. You type an address and see the city's official record
for the building's water service line (lead, galvanized needing replacement, unknown, not lead), how the city knows
(excavation, inspection, old records, a model), a model estimate when the line is unknown, the rest of the tax block,
and what to do next. There is also a citywide dot map and a How it works page with the model's test results.

Built by Shourya Mehta (Cornell, Information Science, Data Science concentration) for the Sustainabytes WebDev
group, fall 2026. I'm comfortable with Python and data work and newer to React, so explain React-specific choices.

## Stack (don't add anything else without asking)
- React 19 + TypeScript + Vite, React Router v7 (routes live in `src/main.tsx`)
- Supabase client in `src/lib/supabase.ts`; table `lead_estimates` (see `supabase/seed.sql`), RLS on, public read only
- Vercel for deploys; `vercel.json` rewrites every route to `index.html`
- Data: NYC Open Data `jqfp-uff7` (live lookups, SoQL) and PLUTO `64uk-42ks` (model features)
- Model: `scripts/model/pipeline.py` writes `data/estimates.csv`, `public/data/grid.json`, `src/data/model.json`

## Where things go
- NYC Open Data calls go through `src/lib/serviceLines.ts`; Supabase calls through `src/lib/estimates.ts`.
  Components never call `fetch` directly (the map's static `grid.json` loads through `src/lib/grid.ts`).
- Labels, record types and confidence levels come from `src/lib/statusInfo.ts`; model numbers from `src/lib/model.ts`.
- Pages in `src/pages/`, reusable pieces in `src/components/`, styles in `src/index.css` (tokens at the top).
- Design rules live in `DESIGN.md`. The model card is `docs/model.md`.

## Rules
- Ask before adding a dependency, and explain why you're suggesting any change.
- Never write copy that tells a user their water is "safe". Show the city's official status first and point to
  free 311 test kits.
- Model numbers are always shown as estimates, in mark-out blue, never as a city record.
- Dataset addresses are uppercase, with ordinals removed and words spelled out ("175 WEST BROADWAY",
  "350 56 STREET", "5 AVENUE"). Normalize user input with `normalizeAddress` before querying.
- Keep the visual identity in `DESIGN.md`: concrete ground, mark-out blue, material status colors, Archivo
  condensed caps for display, Atkinson Hyperlegible for text. No dark, neon "AI app" look.
- Typed props, small components, no `any`. Run `npm run build` before saying something works.

## Commands
- `npm run dev`: local dev server
- `npm run build`: type-check and build
- `npm run preview`: serve the production build
- `python3 scripts/model/pipeline.py`: retrain the model and rebuild the map data
