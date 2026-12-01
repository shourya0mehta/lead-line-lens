import { Link } from 'react-router-dom'
import { centroid } from '../lib/grid'
import type { ServiceLineRecord } from '../lib/serviceLines'
import { blockLot, boroughFromBBL, materialInfo, recordInfo, titleCase } from '../lib/statusInfo'
import BlockPanel from './BlockPanel'
import ConfidenceMeter from './ConfidenceMeter'
import EstimatePanel from './EstimatePanel'
import LineDiagram from './LineDiagram'
import NextSteps from './NextSteps'
import ShareButton from './ShareButton'

// The full result for one property: the city's record, how sure it is, the drawing, context and next steps.
export default function StatusCard({ record }: { record: ServiceLineRecord }) {
  const status = materialInfo(record.material)
  const how = recordInfo(record.record_ty)
  const sure = status.tone === 'unknown' ? 1 : how.confidence
  const { block, lot } = blockLot(record.tbbl)
  const address = titleCase(record.address)
  const place = centroid(record.the_geom)
  const mapHref = place
    ? `/map?lat=${place.lat.toFixed(6)}&lon=${place.lon.toFixed(6)}&label=${encodeURIComponent(address)}`
    : '/map'

  return (
    <article className={`result tone-${status.tone}`}>
      <header className="result-head">
        <p className="result-place">
          {boroughFromBBL(record.tbbl)}
          <span className="mono"> · Block {block} · Lot {lot}</span>
          {record.city_owned === 'Yes' ? ' · City-owned' : ''}
        </p>
        <h1 className="result-address">{address}</h1>
        <div className="result-actions">
          <ShareButton title={`${address}: water service line record`} />
          <Link className="btn btn-quiet" to={mapHref}>
            See it on the map
          </Link>
        </div>
      </header>

      <div className="result-grid">
        <section className="panel verdict" aria-labelledby="verdict-status">
          <p className="verdict-lead">The city lists this line as</p>
          <p id="verdict-status" className={`verdict-status text-${status.tone}`}>
            <i className={`swatch fill-${status.tone}`} aria-hidden="true" />
            {status.label}
          </p>
          <p className="verdict-meaning">{status.meaning}</p>
          <dl className="verdict-how">
            <div>
              <dt>How the city knows</dt>
              <dd>
                <b>{how.label}.</b> {how.how}
              </dd>
            </div>
            <div className="verdict-sure">
              <dt>How sure</dt>
              <dd>
                <ConfidenceMeter level={sure} />
              </dd>
            </div>
          </dl>
          <LineDiagram tone={status.tone} confidence={how.confidence} />
          <DiagramKey unknown={status.tone === 'unknown'} />
        </section>

        <div className="result-side">
          {status.tone === 'unknown' && <EstimatePanel bbl={record.tbbl} />}
          <BlockPanel bbl={record.tbbl} />
        </div>
      </div>

      <NextSteps urgent={status.actNow || sure === 1} />
    </article>
  )
}

function DiagramKey({ unknown }: { unknown: boolean }) {
  const sample = (dash?: string) => (
    <svg width="34" height="10" aria-hidden="true">
      <line x1="0" y1="5" x2="34" y2="5" stroke="currentColor" strokeWidth="4" strokeDasharray={dash} />
    </svg>
  )
  return (
    <p className="diagram-key">
      <span>{sample()} seen by a person</span>
      <span>{sample('9 4')} from records</span>
      <span>{sample('2 4')} not checked</span>
      {unknown && (
        <span>
          <i className="key key-unknown" /> unknown material
        </span>
      )}
    </p>
  )
}
