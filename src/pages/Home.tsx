import { Link, useNavigate } from 'react-router-dom'
import AddressSearch from '../components/AddressSearch'
import { HowSureBar } from '../components/Charts'
import DotMap from '../components/DotMap'
import LineDiagram from '../components/LineDiagram'
import { MODEL, formatDate, roughly } from '../lib/model'
import { fmt } from '../lib/statusInfo'

const EXAMPLES = ['175 W Broadway', '14 Ave A', '350 56th St']

export default function Home() {
  const navigate = useNavigate()
  const go = (address: string, bbl?: string) =>
    navigate(`/check?address=${encodeURIComponent(address)}${bbl ? `&bbl=${bbl}` : ''}`)
  const { counts, unknown } = MODEL

  return (
    <>
      <section className="hero wrap">
        <div className="hero-copy">
          <h1 className="display">Is the pipe under your sidewalk lead?</h1>
          <p className="lede">
            Type a New York City address. You&apos;ll see the city&apos;s record for the water line into that building,
            how sure the city is, and what to do about it.
          </p>
          <AddressSearch size="large" onSearch={go} />
          <p className="chips">
            <span className="chips-label">Try</span>
            {EXAMPLES.map((a) => (
              <Link key={a} className="chip" to={`/check?address=${encodeURIComponent(a)}`}>
                {a}
              </Link>
            ))}
          </p>
        </div>
        <figure className="hero-figure">
          <LineDiagram tone="none" />
          <figcaption>
            Every building has a service line: the pipe from the water main under the street to the basement. About
            one in seven in New York is on record as lead.
          </figcaption>
        </figure>
      </section>

      <section className="band band-map">
        <div className="wrap home-map">
          <div className="home-map-copy">
            <h2>The whole city, two blocks at a time</h2>
            <p className="big-sentence">
              New York has <b className="text-lead">{fmt(counts.lead)}</b> lead service lines on record and{' '}
              <b className="text-unknown">{fmt(counts.unknown)}</b> that nobody has identified. Our model expects about{' '}
              <b className="text-markout">{roughly(unknown.expected_lead)}</b> of those unknown lines to be lead.
            </p>
            <Link className="btn btn-primary" to="/map">
              Explore the map
            </Link>
          </div>
          <DotMap controls={false} layer="lead" />
        </div>
      </section>

      <section className="wrap home-sure">
        <h2>Only one in four lines has been seen by a person</h2>
        <p className="lede">
          The rest of the record comes from old paperwork, a city model, or nothing at all. So every result here says
          how the city knows, not just what it says.
        </p>
        <HowSureBar />
      </section>

      <section className="wrap home-close">
        <h2>Check your building</h2>
        <AddressSearch onSearch={go} />
        <p className="fine">
          Based on the NYC DEP inventory of {fmt(counts.properties)} properties, updated {formatDate(MODEL.data_as_of)}.
        </p>
      </section>
    </>
  )
}
