// Plain-language labels for the city's codes. Copy rule: never tell anyone their water is "safe".

export type Tone = 'lead' | 'grr' | 'unknown' | 'nonlead' | 'na'
export type Confidence = 1 | 2 | 3

export interface MaterialInfo {
  label: string
  short: string
  tone: Tone
  meaning: string
  actNow: boolean // show the "what to do now" steps
}

export const MATERIAL_KEYS = {
  lead: 'Lead',
  grr: 'Galvanized Service Line Requiring Replacement',
  unknown: 'Unknown - Lead Status Unknown',
  nonlead: 'Non-Lead',
  na: 'Non-Applicable',
} as const

const MATERIALS: Record<string, MaterialInfo> = {
  [MATERIAL_KEYS.lead]: {
    label: 'Lead',
    short: 'Lead',
    tone: 'lead',
    meaning: 'The city lists a lead service line for this property.',
    actNow: true,
  },
  [MATERIAL_KEYS.grr]: {
    label: 'Galvanized, needs replacement',
    short: 'Galvanized',
    tone: 'grr',
    meaning: 'A galvanized steel pipe that is or was connected to lead, so it can carry lead. It is slated for replacement.',
    actNow: true,
  },
  [MATERIAL_KEYS.unknown]: {
    label: 'Unknown',
    short: 'Unknown',
    tone: 'unknown',
    meaning: "Nobody has recorded what this pipe is made of. Treat it as possibly lead until it's checked.",
    actNow: true,
  },
  [MATERIAL_KEYS.nonlead]: {
    label: 'Not lead',
    short: 'Not lead',
    tone: 'nonlead',
    meaning: 'The city lists this service line as not lead. Plumbing inside the building can still contain lead.',
    actNow: false,
  },
  [MATERIAL_KEYS.na]: {
    label: 'Not applicable',
    short: 'No line',
    tone: 'na',
    meaning: 'The city marks this property as not applicable, usually because there is no water service line to classify.',
    actNow: false,
  },
}

export function materialInfo(material: string): MaterialInfo {
  return (
    MATERIALS[material] ?? {
      label: material || 'No status',
      short: 'Other',
      tone: 'na',
      meaning: 'This is a status we don’t recognize yet.',
      actNow: true,
    }
  )
}

export interface RecordInfo {
  label: string
  how: string
  confidence: Confidence
}

// Counts from the January 30, 2026 inventory (856,912 properties).
export const RECORD_TYPES: Array<RecordInfo & { key: string; count: number }> = [
  { key: 'Excavation', label: 'Excavation', how: 'Crews dug down and saw the pipe.', confidence: 3, count: 74722 },
  { key: 'Field Inspection', label: 'Field inspection', how: 'Someone inspected the pipe in person.', confidence: 3, count: 139102 },
  { key: 'Customer Identification', label: 'Owner report', how: 'The owner or a resident checked the pipe and reported it.', confidence: 2, count: 178 },
  { key: 'Records', label: 'City records', how: 'Based on old paperwork, not a recent look at the pipe.', confidence: 2, count: 500822 },
  { key: 'Statistical Analysis/Predictive Model', label: 'City model', how: 'Estimated by the city’s statistical model. Nobody has looked at this pipe.', confidence: 1, count: 39818 },
  { key: 'Other', label: 'Other', how: 'Classified by another method.', confidence: 1, count: 35188 },
  { key: 'Not Verified', label: 'Not verified', how: 'The city has not verified this pipe yet.', confidence: 1, count: 67082 },
]

// The same records grouped by how much they're worth, for the "how sure" bar.
export const RECORD_GROUPS = [
  { key: 'seen', label: 'Seen by a person', detail: 'Excavation, inspection or owner report', count: 74722 + 139102 + 178 },
  { key: 'paper', label: 'Old paperwork', detail: 'City records', count: 500822 },
  { key: 'model', label: 'City model', detail: 'A statistical guess', count: 39818 },
  { key: 'none', label: 'Not checked', detail: 'Not verified or other', count: 35188 + 67082 },
] as const

export function recordInfo(recordType: string): RecordInfo {
  return (
    RECORD_TYPES.find((r) => r.key === recordType) ?? {
      label: recordType || 'Not stated',
      how: 'The city did not say how it knows.',
      confidence: 1,
    }
  )
}

export const CONFIDENCE_LABEL: Record<Confidence, string> = { 1: 'Low', 2: 'Medium', 3: 'High' }

const BOROUGHS: Record<string, string> = { '1': 'Manhattan', '2': 'Bronx', '3': 'Brooklyn', '4': 'Queens', '5': 'Staten Island' }

export function boroughFromBBL(bbl: string): string {
  return BOROUGHS[bbl?.charAt(0)] ?? 'NYC'
}

export function blockLot(bbl: string): { block: number; lot: number } {
  return { block: Number(bbl.slice(1, 6)), lot: Number(bbl.slice(6, 10)) }
}

export function titleCase(address: string): string {
  return address.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase())
}

export const fmt = (n: number) => n.toLocaleString('en-US')
