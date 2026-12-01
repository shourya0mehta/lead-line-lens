// Model estimates for lines the city lists as unknown. They live in the Supabase table `lead_estimates`
// (see supabase/seed.sql), which anyone can read with the publishable key and nobody can write to.
import { supabase } from './supabase'

export interface Estimate {
  bbl: string
  p_lead: number // percent, 1 to 99
  year_built: number | null
  near_lead: number // how many of the 10 nearest checked lines were lead
}

export type EstimateResult = { status: 'ok'; estimate: Estimate } | { status: 'none' } | { status: 'unavailable' }

export async function getEstimate(bbl: string): Promise<EstimateResult> {
  if (!supabase) return { status: 'unavailable' }
  const { data, error } = await supabase
    .from('lead_estimates')
    .select('bbl,p_lead,year_built,near_lead')
    .eq('bbl', bbl)
    .maybeSingle()
  if (error) return { status: 'unavailable' }
  if (!data) return { status: 'none' }
  return { status: 'ok', estimate: data as Estimate }
}
