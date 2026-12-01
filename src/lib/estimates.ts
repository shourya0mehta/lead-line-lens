// Model estimates for lines the city lists as unknown. They live in the Supabase table `lead_estimates`
// (see supabase/seed.sql), which anyone can read with the publishable key and nobody can write to.
// If Supabase is unreachable (free projects pause after a quiet week), the same numbers are read from a static
// copy in public/data/estimates/, so the feature never disappears.
import { supabase } from './supabase'

export interface Estimate {
  bbl: string
  p_lead: number // percent, 1 to 99
  year_built: number | null
  near_lead: number // how many of the 10 nearest checked lines were lead
}

export type EstimateResult = { status: 'ok'; estimate: Estimate } | { status: 'none' } | { status: 'unavailable' }

async function fromSupabase(bbl: string): Promise<EstimateResult | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('lead_estimates')
    .select('bbl,p_lead,year_built,near_lead')
    .eq('bbl', bbl)
    .abortSignal(AbortSignal.timeout(3500)) // don't keep people waiting on a sleeping database
    .maybeSingle()
  if (error) return null
  return data ? { status: 'ok', estimate: data as Estimate } : { status: 'none' }
}

async function fromStaticCopy(bbl: string): Promise<EstimateResult> {
  try {
    const res = await fetch(`/data/estimates/${bbl.slice(0, 3)}.json`)
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) return { status: 'none' }
    const shard = (await res.json()) as Record<string, [number, number | null, number]>
    const row = shard[bbl]
    return row ? { status: 'ok', estimate: { bbl, p_lead: row[0], year_built: row[1], near_lead: row[2] } } : { status: 'none' }
  } catch {
    return { status: 'unavailable' }
  }
}

export async function getEstimate(bbl: string): Promise<EstimateResult> {
  try {
    const live = await fromSupabase(bbl)
    if (live) return live
  } catch {
    /* fall through to the static copy */
  }
  return fromStaticCopy(bbl)
}
