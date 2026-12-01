// Numbers produced by scripts/model/pipeline.py. Re-run the pipeline to refresh them.
import raw from '../data/model.json'

export interface BoroughSummary {
  boro: number
  name: string
  total: number
  lead: number
  grr: number
  unknown: number
  nonlead: number
  na: number
  expected: number // lead lines the model expects among this borough's unknown lines
}

export interface ModelSummary {
  version: string
  data_as_of: string
  counts: { properties: number; lead: number; grr: number; unknown: number; nonlead: number; na: number; training: number; training_lead: number }
  unknown: { scored: number; expected_lead: number; likely_lead: number; histogram: number[]; percentiles: number[] }
  cv: { folds: number; block_km: number; auc: number; auc_year_built: number; brier: number; base_rate: number; calibrated: boolean }
  calibration: Array<{ from: number; to: number; n: number; predicted: number; observed: number }>
  hit_rate: Array<{ digs: number; model: number; year_built: number; random: number }>
  importance: Array<{ feature: string; key: string; value: number }>
  boroughs: BoroughSummary[]
}

export const MODEL = raw as ModelSummary

// Share of the city's unknown lines with a lower estimate than this one (0 to 100).
export function percentileOf(pLead: number): number {
  const below = MODEL.unknown.percentiles.filter((v) => v < pLead).length
  return Math.max(1, Math.min(99, below))
}

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
}

// Rounded for prose: 13,768 -> "about 13,800".
export function roughly(n: number): string {
  const step = n >= 10000 ? 100 : 10
  return (Math.round(n / step) * step).toLocaleString('en-US')
}
