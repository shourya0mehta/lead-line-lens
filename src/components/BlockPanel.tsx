import { useEffect, useState } from 'react'
import { blockStats, type BlockStats } from '../lib/serviceLines'
import { MATERIAL_KEYS, blockLot, boroughFromBBL, fmt } from '../lib/statusInfo'

const PARTS = [
  { key: MATERIAL_KEYS.lead, tone: 'lead', label: 'Lead' },
  { key: MATERIAL_KEYS.grr, tone: 'grr', label: 'Galvanized' },
  { key: MATERIAL_KEYS.unknown, tone: 'unknown', label: 'Unknown' },
  { key: MATERIAL_KEYS.nonlead, tone: 'nonlead', label: 'Not lead' },
] as const

// The rest of the tax block, live from the city's data. Neighbors' pipes say a lot about yours.
export default function BlockPanel({ bbl }: { bbl: string }) {
  const [stats, setStats] = useState<BlockStats | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let live = true
    setStats(null)
    setFailed(false)
    blockStats(bbl)
      .then((s) => live && setStats(s))
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [bbl])

  const { block } = blockLot(bbl)
  const shown = stats ? PARTS.map((p) => ({ ...p, n: stats.counts[p.key] ?? 0 })).filter((p) => p.n > 0) : []
  const sum = shown.reduce((s, p) => s + p.n, 0)

  return (
    <section className="panel block">
      <h2 className="panel-title">On this block</h2>
      {failed && <p className="muted">The block summary didn&apos;t load.</p>}
      {!stats && !failed && <p className="muted">Counting the neighbors…</p>}
      {stats && (
        <>
          <p className="block-lede">
            Block {block} in {boroughFromBBL(bbl)} has <b>{fmt(stats.total)}</b> {stats.total === 1 ? 'property' : 'properties'}.
          </p>
          {sum > 0 && (
            <>
              <div className="block-bar" role="img" aria-label={shown.map((p) => `${p.n} ${p.label.toLowerCase()}`).join(', ')}>
                {shown.map((p) => (
                  <span key={p.key} className={`block-seg fill-${p.tone}`} style={{ flexGrow: p.n }} title={`${p.label}: ${p.n}`} />
                ))}
              </div>
              <ul className="block-keys">
                {shown.map((p) => (
                  <li key={p.key}>
                    <i className={`key key-${p.tone}`} /> {p.label} <b>{fmt(p.n)}</b>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  )
}
