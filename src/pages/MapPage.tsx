import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import DotMap, { type Layer } from '../components/DotMap'
import { MODEL } from '../lib/model'
import { fmt } from '../lib/statusInfo'

const INTRO: Record<Layer, string> = {
  lead: 'Where the city’s records list lead (or galvanized pipe that needs replacing).',
  unknown: 'Where nobody has recorded what the pipe is made of.',
  estimate: 'Where our model thinks the unknown lines are most likely to be lead.',
}

export default function MapPage() {
  const [params] = useSearchParams()
  const [layer, setLayer] = useState<Layer>('lead')
  const lat = Number(params.get('lat'))
  const lon = Number(params.get('lon'))
  const highlight = lat && lon ? { lat, lon, label: params.get('label') ?? 'This address' } : undefined
  const city = MODEL.boroughs.reduce(
    (s, b) => ({ total: s.total + b.total, lead: s.lead + b.lead + b.grr, unknown: s.unknown + b.unknown, expected: s.expected + b.expected }),
    { total: 0, lead: 0, unknown: 0, expected: 0 },
  )

  return (
    <div className="map-page wrap">
      <header className="page-head">
        <h1 className="page-title">The citywide picture</h1>
        <p className="lede">
          {INTRO[layer]} Each square is 200 meters across, about two short blocks. Point at a square for its numbers.
          {highlight && (
            <>
              {' '}
              The circle marks <b>{highlight.label}</b>.
            </>
          )}
        </p>
      </header>

      <DotMap layer={layer} onLayerChange={setLayer} highlight={highlight} />

      <section className="map-table">
        <h2>By borough</h2>
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Borough</th>
                <th scope="col" className="num">Properties</th>
                <th scope="col" className="num">Lead on record</th>
                <th scope="col" className="num">Unknown</th>
                <th scope="col" className="num">Model expects lead among unknown</th>
              </tr>
            </thead>
            <tbody>
              {MODEL.boroughs.map((b) => (
                <tr key={b.boro}>
                  <th scope="row">{b.name}</th>
                  <td className="num">{fmt(b.total)}</td>
                  <td className="num">{fmt(b.lead + b.grr)}</td>
                  <td className="num">{fmt(b.unknown)}</td>
                  <td className="num">{fmt(b.expected)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">New York City</th>
                <td className="num">{fmt(city.total)}</td>
                <td className="num">{fmt(city.lead)}</td>
                <td className="num">{fmt(city.unknown)}</td>
                <td className="num">{fmt(city.expected)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="fine">
          “Lead on record” includes galvanized lines that need replacing. Model numbers are estimates;{' '}
          <Link to="/how-it-works#model">see how they were tested</Link>.
        </p>
      </section>
    </div>
  )
}
