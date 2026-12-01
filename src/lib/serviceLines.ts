// Talks to NYC Open Data (Socrata). Dataset jqfp-uff7: "Lead Service Line Location Coordinates".
// One row per property (BBL). Addresses are stored uppercase, ordinals stripped, words spelled out:
//   "175 WEST BROADWAY", "350 56 STREET", "14 AVENUE A".

const ENDPOINT = 'https://data.cityofnewyork.us/resource/jqfp-uff7.json'
const FIELDS = 'address,tbbl,material,record_ty,city_owned,the_geom'
const TIMEOUT_MS = 12000

export interface Geometry {
  type: string
  coordinates: unknown
}

export interface ServiceLineRecord {
  address: string
  tbbl: string // borough-block-lot; first digit is the borough
  material: string
  record_ty: string // how the city knows
  city_owned?: string
  the_geom?: Geometry // the tax lot outline, used to place the property on the map
}

export interface LookupResult {
  query: string // the normalized address we searched for
  records: ServiceLineRecord[]
  exact: boolean
}

export interface Suggestion {
  address: string
  tbbl: string
}

export interface BlockStats {
  block: string
  total: number
  counts: Record<string, number>
}

const SUFFIXES: Record<string, string> = {
  ST: 'STREET', STR: 'STREET', AVE: 'AVENUE', AV: 'AVENUE', RD: 'ROAD', BLVD: 'BOULEVARD',
  PL: 'PLACE', DR: 'DRIVE', LN: 'LANE', CT: 'COURT', PKWY: 'PARKWAY', HWY: 'HIGHWAY',
  SQ: 'SQUARE', TER: 'TERRACE', TERR: 'TERRACE', EXPY: 'EXPRESSWAY', TPKE: 'TURNPIKE', CIR: 'CIRCLE',
}

const DIRECTIONS: Record<string, string> = { E: 'EAST', W: 'WEST', N: 'NORTH', S: 'SOUTH' }

// Safe to expand anywhere after the house number, so lettered avenues work ("14 Ave A" -> "14 AVENUE A").
// ST is NOT here: in the middle of a name it usually means Saint ("92 ST MARKS PLACE").
const EXPAND_ANYWHERE: Record<string, string> = { AVE: 'AVENUE', AV: 'AVENUE' }

// The city writes numbered streets as digits ("5 AVENUE"), so "Fifth Ave" has to become "5 AVENUE".
const ORDINALS: Record<string, string> = {
  FIRST: '1', SECOND: '2', THIRD: '3', FOURTH: '4', FIFTH: '5', SIXTH: '6', SEVENTH: '7',
  EIGHTH: '8', NINTH: '9', TENTH: '10', ELEVENTH: '11', TWELFTH: '12',
}

// "175 W Broadway, Apt 4B, New York, NY" -> "175 WEST BROADWAY"
// "175 W Broadway #4B"                  -> "175 WEST BROADWAY"
// "350 56th St"                         -> "350 56 STREET"
// "1 Fifth Ave"                         -> "1 5 AVENUE"
export function normalizeAddress(raw: string): string {
  const street = raw.split(',')[0] ?? ''
  const cleaned = street
    .toUpperCase()
    .replace(/(?:\b(?:APT|APARTMENT|UNIT|STE|SUITE|FL|FLOOR)\b|#).*$/, '') // drop apartment/unit info
    .replace(/\./g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  const tokens = cleaned.split(' ').filter(Boolean)
  return tokens
    .map((token, i) => {
      let t = token.replace(/^(\d+)(ST|ND|RD|TH)$/, '$1')
      if (i > 0 && ORDINALS[t]) return ORDINALS[t]
      if (i === 1 && DIRECTIONS[t]) t = DIRECTIONS[t]
      if (i > 0 && EXPAND_ANYWHERE[t]) t = EXPAND_ANYWHERE[t]
      else if (i > 0 && i === tokens.length - 1 && SUFFIXES[t]) t = SUFFIXES[t]
      return t
    })
    .join(' ')
}

const quote = (s: string) => s.replace(/'/g, "''") // SoQL escapes quotes by doubling them

// Every request gives up after 12 seconds, so a slow city server can't leave the page spinning forever.
async function query<T>(params: Record<string, string>, signal?: AbortSignal): Promise<T[]> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  const forward = () => ctrl.abort()
  signal?.addEventListener('abort', forward)
  try {
    const res = await fetch(`${ENDPOINT}?${new URLSearchParams(params).toString()}`, { signal: ctrl.signal })
    if (!res.ok) throw new Error(`NYC Open Data returned ${res.status}`)
    return (await res.json()) as T[]
  } catch (err) {
    if (ctrl.signal.aborted && !signal?.aborted) throw new Error('NYC Open Data took too long to answer')
    throw err
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', forward)
  }
}

export async function findServiceLines(input: string, bbl?: string): Promise<LookupResult> {
  // A picked suggestion carries its BBL, which names exactly one property.
  if (bbl && /^\d{10}$/.test(bbl)) {
    const byLot = await query<ServiceLineRecord>({ $select: FIELDS, $where: `tbbl = '${bbl}'`, $limit: '1' })
    if (byLot.length > 0) return { query: byLot[0].address, records: byLot, exact: true }
  }

  const normalized = normalizeAddress(input)
  if (!normalized) return { query: normalized, records: [], exact: true }

  const safe = quote(normalized)
  const exact = await query<ServiceLineRecord>({ $select: FIELDS, $where: `address = '${safe}'`, $order: 'tbbl', $limit: '10' })
  if (exact.length > 0) return { query: normalized, records: exact, exact: true }

  const close = await query<ServiceLineRecord>({ $select: FIELDS, $where: `starts_with(address, '${safe}')`, $order: 'address', $limit: '8' })
  return { query: normalized, records: close, exact: false }
}

// Type-ahead: addresses that start with what someone has typed so far.
export async function suggestAddresses(input: string, signal?: AbortSignal): Promise<Suggestion[]> {
  const normalized = normalizeAddress(input)
  if (normalized.length < 3 || !/\d/.test(normalized)) return []
  return query<Suggestion>(
    { $select: 'address,tbbl', $where: `starts_with(address, '${quote(normalized)}')`, $order: 'address', $limit: '7' },
    signal,
  )
}

// Everything on the same tax block (the first six digits of the BBL), counted by material.
export async function blockStats(tbbl: string): Promise<BlockStats> {
  const block = tbbl.slice(0, 6)
  const rows = await query<{ material: string; n: string }>({
    $select: 'material,count(*) AS n',
    $where: `starts_with(tbbl, '${quote(block)}')`,
    $group: 'material',
  })
  const counts: Record<string, number> = {}
  let total = 0
  for (const r of rows) {
    const n = Number(r.n) || 0
    counts[r.material] = n
    total += n
  }
  return { block, total, counts }
}
