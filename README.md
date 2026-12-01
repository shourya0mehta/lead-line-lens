# Lead Line Lens

**Is the pipe under your sidewalk lead?** Type any New York City address to see the city's record for that
building's water service line, how sure the city is, a tested model estimate when the line is unknown, and what
to do next.

Live: https://lead-line-lens.vercel.app

Built by Shourya Mehta for the Sustainabytes WebDev group, fall 2026.

## What it does
- **Check an address:** type-ahead search over the city's own address list, then the official record, how the city
  knows (dug up, inspected, old paperwork, a city model), a "how sure" meter, a drawing of the line, the rest of
  the tax block, and next steps (cold water, filters, free 311 test kit, free replacement eligibility). Results are
  shareable links.
- **Model estimate:** for the 114,374 lines marked unknown, the chance the line is lead, with its two strongest
  reasons. Tested on neighborhoods it never saw: its top 10,000 picks hit lead 31% of the time, against 9% at random.
- **Map:** all 856,912 properties as a dot map in 200 m squares, with layers for lead, unknown and the model.
- **How it works:** where the data comes from, how the model was tested, and what it can't do.

## Stack
- React 19, TypeScript, Vite, React Router
- NYC Open Data (Socrata SoQL) for live lookups
- Supabase for the model estimates (table `lead_estimates`, row level security, read-only for the public key)
- Vercel for hosting; every push to `main` deploys
- Python (pandas, scikit-learn) for the model in `scripts/model/`

## Run it
```bash
npm install
cp .env.example .env.local   # add your Supabase URL and publishable key
npm run dev
```
Rebuild the model and map data (a few minutes):
```bash
pip install -r scripts/model/requirements.txt
python3 scripts/model/pipeline.py
```
Then run `supabase/seed.sql` in the Supabase SQL editor to load the new estimates.

## Docs
- `DESIGN.md`: colors, type, logo and components
- `docs/model.md`: model card with data, method, results and limits
- `docs/code-review-week4.md`, `docs/prompt-log.md`: course write-ups
- `CLAUDE.md`: instructions for AI coding tools

Lead Line Lens shows the city's records and a model estimate. It is not a water test and never says water is safe.
