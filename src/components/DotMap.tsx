import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { F, loadGrid, toCell, type Grid } from '../lib/grid'
import { fmt } from '../lib/statusInfo'

export type Layer = 'lead' | 'unknown' | 'estimate'

interface LayerSpec {
  label: string
  title: string
  ramp: string[]
  breaks: number[]
  legend: string[]
  value: (cell: number[]) => number | null
}

const NO_DATA = '#D6D6D0'
const BORO_NAMES = ['', 'Manhattan', 'Bronx', 'Brooklyn', 'Queens', 'Staten Island']

function share(n: number, cell: number[]): number | null {
  const denom = cell[F.total] - cell[F.na]
  return denom > 0 ? n / denom : null
}

// Sequential, one hue each, light to dark. Lead uses the red-lead colour, unknown uses graphite,
// and the model uses mark-out blue so an estimate never looks like a city record.
const LAYERS: Record<Layer, LayerSpec> = {
  lead: {
    label: 'Lead',
    title: 'Share of lines the city lists as lead or galvanized',
    ramp: ['#E6DCD7', '#E3A792', '#D46D52', '#C8361A', '#8A200E'],
    breaks: [0.02, 0.1, 0.25, 0.5],
    legend: ['under 2%', '2 to 10%', '10 to 25%', '25 to 50%', '50% +'],
    value: (c) => share(c[F.lead] + c[F.grr], c),
  },
  unknown: {
    label: 'Unknown',
    title: 'Share of lines nobody has identified',
    ramp: ['#E2E2DD', '#BDC0BC', '#8F9599', '#5A6167', '#2B3034'],
    breaks: [0.02, 0.1, 0.25, 0.5],
    legend: ['under 2%', '2 to 10%', '10 to 25%', '25 to 50%', '50% +'],
    value: (c) => share(c[F.unknown], c),
  },
  estimate: {
    label: 'Model estimate',
    title: 'Average model estimate for the unknown lines in each square',
    ramp: ['#DCE3F3', '#AFC1EE', '#7394E3', '#1655D8', '#0C3592'],
    breaks: [0.08, 0.12, 0.16, 0.22],
    legend: ['under 8%', '8 to 12%', '12 to 16%', '16 to 22%', '22% +'],
    value: (c) => (c[F.unknown] > 0 ? c[F.est10] / 10 / c[F.unknown] : null),
  },
}

function colorFor(spec: LayerSpec, v: number | null): string {
  if (v === null) return NO_DATA
  let i = 0
  while (i < spec.breaks.length && v >= spec.breaks[i]) i++
  return spec.ramp[i]
}

interface Props {
  layer?: Layer
  onLayerChange?: (layer: Layer) => void
  highlight?: { lon: number; lat: number; label?: string }
  controls?: boolean
  caption?: string
}

export default function DotMap({ layer: controlled, onLayerChange, highlight, controls = true, caption }: Props) {
  const [grid, setGrid] = useState<Grid | null>(null)
  const [failed, setFailed] = useState(false)
  const [own, setOwn] = useState<Layer>('lead')
  const layer = controlled ?? own
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [width, setWidth] = useState(0)
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null)

  useEffect(() => {
    let live = true
    loadGrid()
      .then((g) => live && setGrid(g))
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [])

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const geo = useMemo(() => {
    if (!grid) return null
    let minC = Infinity
    let maxC = -Infinity
    let minR = Infinity
    let maxR = -Infinity
    const index = new Map<number, number>()
    const sums = new Map<number, { c: number; r: number; w: number }>()
    grid.cells.forEach((cell, i) => {
      const [c, r] = cell
      minC = Math.min(minC, c)
      maxC = Math.max(maxC, c)
      minR = Math.min(minR, r)
      maxR = Math.max(maxR, r)
      index.set(c * 10000 + r, i)
      const b = cell[F.boro]
      if (b) {
        const s = sums.get(b) ?? { c: 0, r: 0, w: 0 }
        s.c += c * cell[F.total]
        s.r += r * cell[F.total]
        s.w += cell[F.total]
        sums.set(b, s)
      }
    })
    const labels = [...sums.entries()].map(([b, s]) => ({ name: BORO_NAMES[b], c: s.c / s.w, r: s.r / s.w }))
    return { minC, minR, cols: maxC - minC + 1, rows: maxR - minR + 1, index, labels }
  }, [grid])

  const px = geo && width ? width / geo.cols : 0
  const height = geo ? Math.round(geo.rows * px) : 0
  const marker = useMemo(() => {
    if (!grid || !geo || !highlight) return null
    const { c, r } = toCell(highlight.lon, highlight.lat, grid)
    return { x: (c - geo.minC + 0.5) * px, y: (r - geo.minR + 0.5) * px }
  }, [grid, geo, highlight, px])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !grid || !geo || !px) return
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)
    const spec = LAYERS[layer]
    const gap = px > 3 ? 0.7 : px * 0.18
    const size = px - gap
    for (const cell of grid.cells) {
      ctx.fillStyle = colorFor(spec, spec.value(cell))
      ctx.fillRect((cell[0] - geo.minC) * px, (cell[1] - geo.minR) * px, size, size)
    }
    if (marker) {
      const radius = Math.max(10, px * 2.8)
      ctx.lineWidth = 3
      ctx.strokeStyle = '#F8F8F5'
      ctx.beginPath()
      ctx.arc(marker.x, marker.y, radius + 2, 0, Math.PI * 2)
      ctx.stroke()
      ctx.lineWidth = 2.5
      ctx.strokeStyle = '#14191D'
      ctx.beginPath()
      ctx.arc(marker.x, marker.y, radius, 0, Math.PI * 2)
      ctx.stroke()
    }
  }, [grid, geo, px, width, height, layer, marker])

  function handleMove(e: MouseEvent<HTMLCanvasElement>) {
    if (!geo || !px) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const i = geo.index.get((Math.floor(x / px) + geo.minC) * 10000 + Math.floor(y / px) + geo.minR)
    setHover(i === undefined ? null : { i, x, y })
  }

  const spec = LAYERS[layer]
  const cell = hover && grid ? grid.cells[hover.i] : null

  return (
    <figure className="dotmap">
      {controls && (
        <div className="dotmap-controls">
          <div className="segmented" role="radiogroup" aria-label="What the map shows">
            {(Object.keys(LAYERS) as Layer[]).map((key) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={layer === key}
                className={layer === key ? 'is-on' : undefined}
                onClick={() => {
                  onLayerChange?.(key)
                  if (!controlled) setOwn(key)
                }}
              >
                {LAYERS[key].label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="dotmap-stage" ref={wrapRef} style={{ height: height || undefined }}>
        {failed && <p className="dotmap-status">The map data didn&apos;t load. Refresh to try again.</p>}
        {!grid && !failed && <p className="dotmap-status">Drawing 856,912 properties…</p>}
        <canvas
          ref={canvasRef}
          style={{ width, height }}
          role="img"
          aria-label={`Map of New York City in 200 meter squares. Colour shows: ${spec.title.toLowerCase()}.`}
          onMouseMove={handleMove}
          onMouseLeave={() => setHover(null)}
          onClick={handleMove}
        />
        {geo &&
          px > 0 &&
          geo.labels.map((l) => (
            <span key={l.name} className="dotmap-boro" style={{ left: (l.c - geo.minC) * px, top: (l.r - geo.minR) * px }}>
              {l.name}
            </span>
          ))}
        {marker && highlight?.label && (
          <span className="dotmap-pin" style={{ left: marker.x, top: marker.y }}>
            {highlight.label}
          </span>
        )}
        {cell && hover && (
          <div
            className="dotmap-tip"
            style={{
              left: Math.min(hover.x + 16, width - 236),
              top: hover.y > height - 150 ? hover.y - 140 : hover.y + 16,
            }}
          >
            <p className="dotmap-tip-place">
              {cell[F.zip] ? `ZIP ${cell[F.zip]}` : 'This square'}
              {cell[F.boro] ? `, ${BORO_NAMES[cell[F.boro]]}` : ''}
            </p>
            <p>
              <b>{fmt(cell[F.total])}</b> {cell[F.total] === 1 ? 'property' : 'properties'}
            </p>
            <ul>
              <li><i className="key key-lead" /> {fmt(cell[F.lead])} lead{cell[F.grr] ? `, ${fmt(cell[F.grr])} galvanized` : ''}</li>
              <li><i className="key key-unknown" /> {fmt(cell[F.unknown])} unknown</li>
              <li><i className="key key-nonlead" /> {fmt(cell[F.nonlead])} not lead</li>
            </ul>
            {cell[F.unknown] > 0 && (
              <p className="dotmap-tip-est">
                Model: about {fmt(Math.round(cell[F.est10] / 10))} of the unknown lines are lead
              </p>
            )}
          </div>
        )}
      </div>

      <figcaption className="dotmap-legend">
        <span className="dotmap-legend-title">{spec.title}</span>
        <span className="dotmap-legend-steps">
          {spec.ramp.map((color, i) => (
            <span key={color} className="dotmap-legend-step">
              <i style={{ background: color }} />
              {spec.legend[i]}
            </span>
          ))}
          <span className="dotmap-legend-step">
            <i style={{ background: NO_DATA }} />
            {layer === 'estimate' ? 'no unknown lines' : 'no lines'}
          </span>
        </span>
        {caption && <span className="dotmap-caption">{caption}</span>}
      </figcaption>
    </figure>
  )
}
