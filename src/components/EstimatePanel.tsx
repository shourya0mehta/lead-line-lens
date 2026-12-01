import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getEstimate, type EstimateResult } from '../lib/estimates'
import { MODEL, percentileOf } from '../lib/model'
import { fmt } from '../lib/statusInfo'

const SCALE_MAX = 50 // percent; almost every estimate falls below this

export default function EstimatePanel({ bbl }: { bbl: string }) {
  const [state, setState] = useState<EstimateResult | null>(null)

  useEffect(() => {
    let live = true
    setState(null)
    getEstimate(bbl)
      .then((r) => live && setState(r))
      .catch(() => live && setState({ status: 'unavailable' }))
    return () => {
      live = false
    }
  }, [bbl])

  if (!state) {
    return (
      <section className="panel estimate" aria-busy="true">
        <h2 className="panel-title">Our model&apos;s estimate</h2>
        <p className="muted">Looking up the estimate…</p>
      </section>
    )
  }

  if (state.status !== 'ok') {
    return (
      <section className="panel estimate">
        <h2 className="panel-title">Our model&apos;s estimate</h2>
        <p className="muted">
          {state.status === 'none'
            ? 'There isn’t enough building data to estimate this line.'
            : 'The estimate didn’t load just now. The city record above is unaffected.'}
        </p>
      </section>
    )
  }

  const e = state.estimate
  const median = MODEL.unknown.percentiles[50]
  const higher = percentileOf(e.p_lead)

  return (
    <section className="panel estimate">
      <h2 className="panel-title">Our model&apos;s estimate</h2>
      <p className="estimate-figure">
        <span className="estimate-num">{e.p_lead}%</span>
        <span className="estimate-unit">chance this line is lead</span>
      </p>
      <div className="estimate-scale" aria-hidden="true">
        <span className="estimate-track" />
        <span className="estimate-median" style={{ left: `${(median / SCALE_MAX) * 100}%` }}>
          <span>typical {median}%</span>
        </span>
        <span className="estimate-dot" style={{ left: `${(Math.min(e.p_lead, SCALE_MAX) / SCALE_MAX) * 100}%` }} />
      </div>
      <p className="estimate-context">
        Higher than {higher}% of the {fmt(MODEL.unknown.scored)} lines the city lists as unknown.
      </p>
      <ul className="estimate-reasons">
        {e.year_built ? (
          <li>
            <b>Built in {e.year_built}.</b> Building age is the strongest signal the model found.
          </li>
        ) : null}
        <li>
          <b>
            {e.near_lead} of the 10 nearest checked lines {e.near_lead === 1 ? 'was' : 'were'} lead.
          </b>
        </li>
      </ul>
      <p className="fine">
        An estimate from patterns in {fmt(MODEL.counts.training)} lines that someone has actually seen, not an
        inspection. <Link to="/how-it-works#model">How the model works</Link>
      </p>
    </section>
  )
}
