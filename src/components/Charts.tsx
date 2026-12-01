import { MODEL } from '../lib/model'
import { RECORD_GROUPS, fmt } from '../lib/statusInfo'

const pct = (v: number) => `${Math.round(v * 100)}%`

// How the city knows, for all 856,912 properties. Ordered from most to least reliable.
export function HowSureBar() {
  const total = RECORD_GROUPS.reduce((s, g) => s + g.count, 0)
  return (
    <figure className="howsure">
      <div className="howsure-bar" role="img" aria-label="How the city knows what each service line is made of">
        {RECORD_GROUPS.map((g) => (
          <span
            key={g.key}
            className={`howsure-seg seg-${g.key}`}
            style={{ flexGrow: g.count }}
            title={`${g.label}: ${fmt(g.count)} properties (${pct(g.count / total)})`}
          />
        ))}
      </div>
      <figcaption className="howsure-keys">
        {RECORD_GROUPS.map((g) => (
          <span key={g.key} className="howsure-key">
            <i className={`key seg-${g.key}`} />
            <span>
              <b>{g.label}</b>
              <span className="howsure-num">
                {fmt(g.count)} · {pct(g.count / total)}
              </span>
            </span>
          </span>
        ))}
      </figcaption>
    </figure>
  )
}

// Flint's measure: if crews dig in the order a method suggests, how often do they find lead?
export function HitRateChart() {
  const rows = MODEL.hit_rate.filter((h) => [1000, 10000, 50000].includes(h.digs))
  const max = 0.4
  const random = MODEL.cv.base_rate
  return (
    <figure className="chart">
      <figcaption className="chart-title">Out of every 100 digs, how many hit a lead line?</figcaption>
      <div className="chart-legend">
        <span><i className="key key-model" /> Our model&apos;s order</span>
        <span><i className="key key-age" /> Oldest buildings first</span>
        <span><i className="key key-ref" /> Digging at random ({Math.round(random * 100)})</span>
      </div>
      <div className="hits">
        {rows.map((h) => (
          <div className="hits-group" key={h.digs}>
            <p className="hits-label">First {fmt(h.digs)} digs</p>
            <div className="hits-bars">
              {[
                { cls: 'model', v: h.model, name: 'Our model' },
                { cls: 'age', v: h.year_built, name: 'Oldest buildings first' },
              ].map((b) => (
                <div className="hits-row" key={b.cls} title={`${b.name}: ${Math.round(b.v * 100)} of every 100 digs find lead`}>
                  <span className={`hits-bar bar-${b.cls}`} style={{ width: `${(b.v / max) * 100}%` }} />
                  <span className="hits-value">{Math.round(b.v * 100)}</span>
                </div>
              ))}
              <span className="hits-ref" style={{ left: `${(random / max) * 100}%` }} aria-hidden="true" />
            </div>
          </div>
        ))}
      </div>
    </figure>
  )
}

// Reliability: when the model says 25%, are about 25% of those lines lead?
export function CalibrationChart() {
  const W = 320
  const H = 240
  const pad = { l: 44, r: 12, t: 12, b: 38 }
  const max = 0.4
  const x = (v: number) => pad.l + (v / max) * (W - pad.l - pad.r)
  const y = (v: number) => H - pad.b - (v / max) * (H - pad.t - pad.b)
  const ticks = [0, 0.1, 0.2, 0.3, 0.4]
  return (
    <figure className="chart chart-calib">
      <figcaption className="chart-title">When the model says a number, is it right?</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Predicted chance of lead compared with how often lines were actually lead, in held-out neighborhoods">
        {ticks.map((t) => (
          <g key={t} className="calib-grid">
            <line x1={x(0)} x2={x(max)} y1={y(t)} y2={y(t)} />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end">{pct(t)}</text>
            <text x={x(t)} y={H - pad.b + 18} textAnchor="middle">{pct(t)}</text>
          </g>
        ))}
        <line className="calib-diag" x1={x(0)} y1={y(0)} x2={x(max)} y2={y(max)} />
        {MODEL.calibration.map((b) => (
          <g key={b.from} className="calib-dot">
            <circle cx={x(b.predicted)} cy={y(b.observed)} r={Math.max(5, Math.min(11, Math.sqrt(b.n) / 30))} />
            <title>{`Model said about ${pct(b.predicted)}; ${pct(b.observed)} were lead (${fmt(b.n)} lines)`}</title>
          </g>
        ))}
        <text className="calib-axis" x={x(max / 2)} y={H - 4} textAnchor="middle">What the model said</text>
        <text className="calib-axis" transform={`translate(12 ${y(max / 2)}) rotate(-90)`} textAnchor="middle">How many were lead</text>
      </svg>
    </figure>
  )
}

export function ImportanceBars() {
  const top = MODEL.importance.slice(0, 5)
  const max = top[0]?.value || 1
  return (
    <figure className="chart">
      <figcaption className="chart-title">What the model leans on most</figcaption>
      <ul className="imp">
        {top.map((f) => (
          <li key={f.key} title={`Without this, the model's ranking score (AUC) drops by ${f.value.toFixed(3)}`}>
            <span className="imp-name">{f.feature}</span>
            <span className="imp-track">
              <span className="imp-bar" style={{ width: `${(f.value / max) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </figure>
  )
}
