import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AddressSearch from '../components/AddressSearch'
import LineDiagram from '../components/LineDiagram'
import StatusCard from '../components/StatusCard'
import { findServiceLines, type LookupResult, type ServiceLineRecord } from '../lib/serviceLines'
import { boroughFromBBL, materialInfo, titleCase } from '../lib/statusInfo'

type RequestState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'done'; result: LookupResult }
  | { kind: 'error'; message: string }

const EXAMPLES = ['175 W Broadway', '14 Ave A', '350 56th St', '313 Church St']

export default function Check() {
  const [params, setParams] = useSearchParams()
  const address = params.get('address') ?? ''
  const bbl = params.get('bbl') ?? undefined
  const [state, setState] = useState<RequestState>({ kind: 'idle' })
  const [attempt, setAttempt] = useState(0)

  // The search lives in the URL (?address=...&bbl=...), so results can be shared and the back button works.
  useEffect(() => {
    if (!address && !bbl) {
      setState({ kind: 'idle' })
      return
    }
    let cancelled = false
    setState({ kind: 'loading' })
    findServiceLines(address, bbl)
      .then((result) => !cancelled && setState({ kind: 'done', result }))
      .catch((err: unknown) => !cancelled && setState({ kind: 'error', message: err instanceof Error ? err.message : 'Unknown error' }))
    return () => {
      cancelled = true
    }
  }, [address, bbl, attempt])

  const search = (a: string, b?: string) => setParams(b ? { address: a, bbl: b } : { address: a })

  return (
    <div className="check wrap">
      <div className="check-search">
        <AddressSearch key={`${address}|${bbl ?? ''}`} initialValue={address} busy={state.kind === 'loading'} onSearch={search} autoFocus={!address} />
      </div>

      <div className="check-body" aria-live="polite">
        {state.kind === 'idle' && (
          <section className="check-intro">
            <h1 className="page-title">Check an address</h1>
            <p className="lede">
              Type a street address in any of the five boroughs. You&apos;ll get the city&apos;s record for that
              building&apos;s water service line, how the city knows, and what to do next.
            </p>
            <p className="chips">
              <span className="chips-label">Try</span>
              {EXAMPLES.map((a) => (
                <Link key={a} className="chip" to={`/check?address=${encodeURIComponent(a)}`}>
                  {a}
                </Link>
              ))}
            </p>
          </section>
        )}

        {state.kind === 'loading' && (
          <section className="check-loading">
            <LineDiagram tone="none" labels={false} />
            <p>Checking city records…</p>
          </section>
        )}

        {state.kind === 'error' && (
          <section className="notice notice-error">
            <p>
              <b>Couldn&apos;t reach NYC Open Data.</b> {state.message}. Your search is saved in the link, so you can try
              again.
            </p>
            <button type="button" className="btn btn-quiet" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </button>
          </section>
        )}

        {state.kind === 'done' && <Results result={state.result} onPick={(r) => search(titleCase(r.address), r.tbbl)} />}
      </div>
    </div>
  )
}

function Results({ result, onPick }: { result: LookupResult; onPick: (r: ServiceLineRecord) => void }) {
  const n = result.records.length

  // Nothing left after cleanup (e.g. someone typed only "Apt 4B").
  if (!result.query) {
    return (
      <section className="notice">
        <p><b>That doesn&apos;t look like a street address yet.</b></p>
        <p>Type a house number and street, like 175 W Broadway.</p>
      </section>
    )
  }

  if (n === 0) {
    return (
      <section className="notice">
        <p><b>No match for “{titleCase(result.query)}”.</b></p>
        <p>
          The city lists one main address per property. Try the building&apos;s main street address without an
          apartment number, and spell out the street type if it&apos;s unusual.
        </p>
      </section>
    )
  }

  if (n === 1 && result.exact) return <StatusCard record={result.records[0]} />

  return (
    <section className="matches">
      <h1 className="page-title page-title-sm">
        {result.exact ? `${n} properties match “${titleCase(result.query)}”` : `No exact match for “${titleCase(result.query)}”`}
      </h1>
      <p className="lede">{result.exact ? 'The same address exists in more than one borough. Pick yours.' : 'These are the closest addresses in the city’s records.'}</p>
      <ul className="match-list">
        {result.records.map((r) => {
          const status = materialInfo(r.material)
          return (
            <li key={`${r.tbbl}-${r.address}`}>
              <button type="button" className="match" onClick={() => onPick(r)}>
                <span className="match-address">{titleCase(r.address)}</span>
                <span className="match-boro">{boroughFromBBL(r.tbbl)}</span>
                <span className={`tag tag-${status.tone}`}>{status.short}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
