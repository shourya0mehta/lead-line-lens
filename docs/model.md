# Model card: lead likelihood for unknown service lines

**What it does.** For each of the 114,374 New York City properties whose water service line the city lists as
"Unknown", it estimates the chance that the line is lead. The site shows the estimate next to the city's record
(never instead of it), with the two strongest reasons: the building's age and how many of the 10 nearest checked
lines were lead.

**Code.** `scripts/model/pipeline.py` (Python, pandas, scikit-learn, SciPy). Run `python3 scripts/model/pipeline.py`
from the repo root; downloads are cached in `.cache/`. It writes `data/estimates.csv` (seeded into Supabase by
`supabase/seed.sql`), `public/data/grid.json` (the dot map) and `src/data/model.json` (every number on the site).

## Data
- **Labels:** the NYC DEP service line inventory on NYC Open Data (`jqfp-uff7`, updated January 30, 2026). Training
  uses only lines that a person actually saw: excavation, field inspection or an owner report, with a material of
  Lead or Non-Lead. That is 207,385 lines, 18,197 of them lead (8.8%). Galvanized lines are left out of training.
- **Features:** PLUTO (`64uk-42ks`), joined on BBL (99.9% matched): year built, building class, residential units,
  floors, lot and building area, land use, borough and location. Plus neighborhood features: lead share among the
  10 and 50 nearest checked lines, distance to the nearest checked lead line, and lead share among the 25 nearest
  properties classified from city records.

## Method
- Gradient-boosted trees (`HistGradientBoostingClassifier`, 350 rounds, learning rate 0.06).
- **Spatial cross-validation:** the city is cut into 2 km squares and split into 5 folds by square, so every test
  line sits in a square the model never trained on. Neighbor features for the test fold are built only from the
  training folds, and a training line never counts itself as a neighbor.
- **Calibration:** isotonic regression, fitted across folds. It lowered the Brier score from 0.0745 to 0.0738, so the
  site uses calibrated numbers.

## Results (spatial cross-validation)
| Measure | Model | Building age alone | Random |
|---|---|---|---|
| AUC | 0.780 | 0.684 | 0.5 |
| Lead found in the first 1,000 digs | 32% | 6% | 9% |
| Lead found in the first 10,000 digs | 31% | 8% | 9% |
| Lead found in the first 50,000 digs | 20% | 12% | 9% |

Calibration is close in the ranges where almost all lines fall (predicted 2.7% vs. observed 2.8%, 13.9% vs. 14.1%,
24% vs. 25%), and runs a little high above 30% (32% vs. 28%).

Summed over all unknown lines, the model expects about 13,800 to be lead. Half of the unknown lines score 13% or
lower; only 30 score 50% or higher.

**What it leans on (permutation importance, drop in AUC):** year built (0.142), building size (0.021), lead share
among the 50 nearest checked lines (0.010), distance to the nearest checked lead line (0.009), lead share in nearby
city records (0.005).

## Limits
- Checked lines are not a random sample: crews go where they expect problems or where work was already planned.
  The estimates inherit that bias, so treat them as a ranking aid, not a verdict.
- Building age in PLUTO is rough for old buildings (many are recorded as 1899 or 1900), which is part of why
  "oldest first" does badly at the very top of the list.
- It is not a water test and never says water is safe. Every result points to a free 311 test kit.
