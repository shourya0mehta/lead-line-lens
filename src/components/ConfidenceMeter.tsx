import { CONFIDENCE_LABEL, type Confidence } from '../lib/statusInfo'

export default function ConfidenceMeter({ level }: { level: Confidence }) {
  return (
    <span className="confidence" aria-label={`How sure the city is: ${CONFIDENCE_LABEL[level]}`}>
      <span className="confidence-bars" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <span key={n} className={n <= level ? 'on' : undefined} />
        ))}
      </span>
      <span className="confidence-label">{CONFIDENCE_LABEL[level]}</span>
    </span>
  )
}
