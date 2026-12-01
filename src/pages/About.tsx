import { Link } from 'react-router-dom'
import { CalibrationChart, HitRateChart, ImportanceBars } from '../components/Charts'
import ConfidenceMeter from '../components/ConfidenceMeter'
import { MODEL, formatDate, roughly } from '../lib/model'
import { RECORD_TYPES, fmt } from '../lib/statusInfo'

export default function About() {
  const { counts, cv, unknown } = MODEL
  const top = MODEL.hit_rate.find((h) => h.digs === 10000)

  return (
    <article className="read wrap">
      <header className="read-head">
        <h1 className="page-title">How Lead Line Lens works</h1>
        <p className="lede">
          It reads the city&apos;s own inventory of water service lines, says plainly how sure the city is, and adds a
          tested estimate for the lines nobody has identified.
        </p>
      </header>

      <section>
        <h2>Why it exists</h2>
        <p>
          In 2017, a model built by university researchers told Flint which homes most likely had lead pipes. Crews
          following it found lead at about 70% of the homes they dug up. In 2018 the city&apos;s contractor stopped using
          the model and dug every house on the block instead. The hit rate fell to 15%.
        </p>
        <p>
          New York has the same question at a bigger scale. Of {fmt(counts.properties)} properties in the city&apos;s
          inventory, {fmt(counts.unknown)} are still marked unknown. Residents with an unknown line get a letter that
          can&apos;t tell them much more. Lead Line Lens starts by making the city&apos;s own records easy to read.
        </p>
      </section>

      <section>
        <h2>How the city knows</h2>
        <p>Every record says how the city decided what the pipe is made of. Some ways are much more reliable than others.</p>
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Method</th>
                <th scope="col">What it means</th>
                <th scope="col">How sure</th>
                <th scope="col" className="num">Properties</th>
              </tr>
            </thead>
            <tbody>
              {RECORD_TYPES.map((r) => (
                <tr key={r.key}>
                  <th scope="row">{r.label}</th>
                  <td>{r.how}</td>
                  <td><ConfidenceMeter level={r.confidence} /></td>
                  <td className="num">{fmt(r.count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="model">
        <h2>The model</h2>
        <p>
          For the {fmt(unknown.scored)} unknown lines, Lead Line Lens estimates the chance that each one is lead. The
          model learned from the {fmt(counts.training)} lines that a crew, an inspector or an owner actually saw (
          {fmt(counts.training_lead)} of them lead). It looks at the building&apos;s age, size and type from the
          city&apos;s PLUTO data, and at what was found in the checked lines nearby.
        </p>
        <p>
          Added up, it expects about <b>{roughly(unknown.expected_lead)}</b> of the unknown lines to be lead. That is an
          estimate for the city as a whole. It doesn&apos;t replace looking at a pipe.
        </p>

        <h3>Tested on neighborhoods it never saw</h3>
        <p>
          A model can look good just by memorizing streets it trained on. So the city was cut into {cv.block_km} km
          squares and the model was tested {cv.folds} times, each time on squares it had never seen. Its ranking score
          (AUC) was <b>{cv.auc.toFixed(2)}</b>, against {cv.auc_year_built.toFixed(2)} for building age alone.
          {top && (
            <>
              {' '}
              The number that matters most comes from Flint: if crews dug the model&apos;s top {fmt(top.digs)} picks, about{' '}
              <b>{Math.round(top.model * 100)} in 100</b> would hit lead, against {Math.round(top.random * 100)} in 100 digging
              at random.
            </>
          )}
        </p>
        <div className="chart-pair">
          <HitRateChart />
          <CalibrationChart />
        </div>
        <p className="fine">
          Right: each dot is a group of lines the model gave a similar estimate. Dots near the diagonal mean the
          numbers can be taken at face value.
        </p>
        <ImportanceBars />
      </section>

      <section>
        <h2>What it can&apos;t do</h2>
        <ul className="plain-list">
          <li>It isn&apos;t a water test. Only a test shows what comes out of your tap. Call 311 for a free kit.</li>
          <li>
            The lines crews checked aren&apos;t a random sample, so the estimates lean on the places crews already went.
            Treat a number as a ranking aid, not a verdict.
          </li>
          <li>
            The city&apos;s records can be wrong, especially the ones based on old paperwork. Lead Line Lens shows them
            as they are and says how they were made.
          </li>
          <li>It never tells anyone their water is safe.</li>
        </ul>
      </section>

      <section>
        <h2>Data and code</h2>
        <ul className="plain-list">
          <li>
            <a href="https://data.cityofnewyork.us/d/jqfp-uff7" target="_blank" rel="noreferrer">NYC DEP service line inventory</a>{' '}
            on NYC Open Data, updated {formatDate(MODEL.data_as_of)}. Looked up live for every search.
          </li>
          <li>
            <a href="https://data.cityofnewyork.us/d/64uk-42ks" target="_blank" rel="noreferrer">PLUTO</a> for building age,
            size, type and location.
          </li>
          <li>
            Model estimates are stored in Supabase and read with a public, read-only key. The training script, the model
            card and every number on this page are in the{' '}
            <a href="https://github.com/shourya0mehta/lead-line-lens" target="_blank" rel="noreferrer">GitHub repo</a>.
          </li>
        </ul>
        <p>
          <Link className="btn btn-primary" to="/check">Check an address</Link>
        </p>
      </section>
    </article>
  )
}
