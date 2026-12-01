import { useId } from 'react'
import type { Confidence, Tone } from '../lib/statusInfo'

// The signature drawing: a cut through the sidewalk showing the service line, from the water main under the
// street to the meter in the basement. It takes the colour of the pipe material, and its pattern says how sure
// the city is: solid if someone saw it, dashed if it comes from paperwork, dotted if nobody checked.
// Before a search it is drawn like a utility mark-out: blue dashes, the way crews mark a line before digging.

interface Props {
  tone?: Tone | 'none'
  confidence?: Confidence
  labels?: boolean
}

const LINE = 'M506 286 H156 A30 30 0 0 1 126 256 V198'
const DASH: Record<Confidence, string | undefined> = { 3: undefined, 2: '22 9', 1: '5 9' }

export default function LineDiagram({ tone = 'none', confidence = 3, labels = true }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const hatch = `hatch-${uid}`
  const reveal = `reveal-${uid}`
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  const stroke = tone === 'none' ? 'var(--markout)' : tone === 'unknown' ? `url(#${hatch})` : `var(--${tone})`
  const dash = tone === 'none' ? '16 10' : tone === 'unknown' ? undefined : DASH[confidence]

  return (
    <svg className={`diagram tone-${tone}`} viewBox="0 0 600 360" role="img" aria-label={describe(tone, confidence)}>
      <defs>
        <pattern id={hatch} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="9" height="9" fill="var(--unknown-tint)" />
          <rect width="4.5" height="9" fill="var(--unknown)" />
        </pattern>
        <clipPath id={reveal}>
          <rect x={reduced ? 0 : 600} y="0" width={reduced ? 600 : 0} height="360">
            {!reduced && (
              <>
                <animate attributeName="x" from="600" to="0" dur="1.2s" begin="0.15s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.16 1 0.3 1" />
                <animate attributeName="width" from="0" to="600" dur="1.2s" begin="0.15s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines="0.16 1 0.3 1" />
              </>
            )}
          </rect>
        </clipPath>
      </defs>

      {/* Building above ground */}
      <rect x="0" y="34" width="234" height="142" className="d-building" />
      <rect x="34" y="64" width="44" height="58" className="d-window" />
      <rect x="112" y="64" width="44" height="58" className="d-window" />
      <rect x="182" y="98" width="30" height="78" className="d-door" />

      {/* Ground, street and sidewalk */}
      <rect x="0" y="176" width="600" height="184" className="d-soil" />
      <rect x="0" y="176" width="222" height="150" className="d-basement" />
      <rect x="222" y="176" width="12" height="150" className="d-wall" />
      <rect x="0" y="326" width="234" height="6" className="d-wall" />
      <rect x="234" y="168" width="196" height="12" className="d-sidewalk" />
      <path d="M299 168 V180 M364 168 V180" className="d-joint" />
      <rect x="430" y="166" width="10" height="20" className="d-curb" />
      <rect x="440" y="174" width="160" height="12" className="d-street" />
      <path d="M470 180 H500 M530 180 H560" className="d-lane" />

      {/* Curb valve, meter and water main */}
      <path d="M402 286 V180" className="d-valve" />
      <rect x="393" y="163" width="18" height="6" className="d-valve-cap" />
      <circle cx="530" cy="286" r="24" className="d-main" />
      <circle cx="530" cy="286" r="13" className="d-main-bore" />

      {/* The service line */}
      <path d={LINE} className="d-line-track" />
      <g clipPath={`url(#${reveal})`}>
        <path d={LINE} className="d-line" stroke={stroke} strokeDasharray={dash} />
      </g>
      <rect x="108" y="176" width="36" height="24" rx="3" className="d-meter" />

      {tone === 'none' && (
        <g className="d-question" transform="translate(300 252)">
          <circle r="17" />
          <text y="7" textAnchor="middle">?</text>
        </g>
      )}

      {labels && (
        <g className="d-labels">
          <text x="18" y="24">Your building</text>
          <text x="160" y="214">Meter</text>
          <text x="244" y="158">Sidewalk</text>
          <text x="412" y="232">Curb valve</text>
          <text x="530" y="336" textAnchor="middle">Water main</text>
          <text x="252" y="314">Service line</text>
        </g>
      )}
    </svg>
  )
}

function describe(tone: Tone | 'none', confidence: Confidence): string {
  if (tone === 'none') return 'Diagram of a water service line running from the water main under the street to a building’s basement.'
  const what = { lead: 'lead', grr: 'galvanized', unknown: 'of unknown material', nonlead: 'not lead', na: 'not applicable' }[tone]
  const how = confidence === 3 ? 'someone has seen it' : confidence === 2 ? 'the city knows from records' : 'nobody has checked it'
  return `Diagram of this property’s service line: ${what}; ${how}.`
}
