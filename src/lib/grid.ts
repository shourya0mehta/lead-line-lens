// The citywide dot map: one cell per 200 m square, built by scripts/model/pipeline.py into public/data/grid.json.
import type { Geometry } from './serviceLines'

export interface Grid {
  cell: number
  cols: number
  rows: number
  projection: { lon0: number; lat0: number; kx: number; ky: number }
  fields: string[]
  // [col, row, total, lead, grr, unknown, nonlead, na, est10, zip, boro]
  cells: number[][]
}

export const F = { c: 0, r: 1, total: 2, lead: 3, grr: 4, unknown: 5, nonlead: 6, na: 7, est10: 8, zip: 9, boro: 10 } as const

let pending: Promise<Grid> | null = null

export function loadGrid(): Promise<Grid> {
  pending ??= fetch('/data/grid.json').then((res) => {
    if (!res.ok) throw new Error(`Map data returned ${res.status}`)
    return res.json() as Promise<Grid>
  })
  pending.catch(() => {
    pending = null // let a later visit retry
  })
  return pending
}

// Same projection as the pipeline, so a looked-up address lands in the right square.
export function toCell(lon: number, lat: number, grid: Grid): { c: number; r: number } {
  const { lon0, lat0, kx, ky } = grid.projection
  return { c: Math.floor(((lon - lon0) * kx) / grid.cell), r: Math.floor(((lat0 - lat) * ky) / grid.cell) }
}

// Rough centre of a tax lot: the mean of its outline's corners. Good enough to find a 200 m square.
export function centroid(geom?: Geometry): { lon: number; lat: number } | null {
  if (!geom) return null
  const polygons =
    geom.type === 'MultiPolygon' ? (geom.coordinates as number[][][][]) : geom.type === 'Polygon' ? [geom.coordinates as number[][][]] : []
  let ring: number[][] | undefined
  for (const p of polygons) if (p[0] && (!ring || p[0].length > ring.length)) ring = p[0]
  if (!ring || ring.length === 0) return null
  let lon = 0
  let lat = 0
  for (const [x, y] of ring) {
    lon += x
    lat += y
  }
  return { lon: lon / ring.length, lat: lat / ring.length }
}
