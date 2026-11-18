import './skeleton.css'

type Props = { kind?: 'feed' | 'detail' | 'dashboard'; label: string; rows?: number }
/** A bounded, structural placeholder. It never supplies fabricated business values. */
export function OfficeSkeleton({ kind = 'feed', label, rows = 3 }: Props) {
  return <div className={`office-skeleton office-skeleton-${kind}`} role="status" aria-label={label}>
    <span className="visually-hidden">{label}</span>
    <div aria-hidden="true">{Array.from({ length: rows }, (_, index) => <div className="office-skeleton-row" key={index}>
      <span className="office-skeleton-title" /><span className="office-skeleton-line" /><span className="office-skeleton-line office-skeleton-short" />
      {kind === 'detail' && <span className="office-skeleton-block" />}
    </div>)}</div>
  </div>
}
