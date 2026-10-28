import { activities, activityLabels, storeById } from '../data/demo'
import { localTime } from '../lib/format'
import { href } from '../lib/navigation'
import type { Role, Visit } from '../types/domain'
import { StatusBadge } from './StatusBadge'

// Shared by the daily schedule, directory details, history and operations overview.
export function VisitRows({ rows, role }: { rows: Visit[]; role: Role }) {
  if (!rows.length) return <p className="empty" role="status">No hay visitas de ejemplo en esta selección.</p>
  return <div className="visit-list">{rows.map((visit) => {
    const store = storeById(visit.storeId)!
    const reports = activities.filter((activity) => activity.visitId === visit.id)
    return <article className="visit-row" key={visit.id}>
      <div className="time-window"><strong>{localTime(visit.windowStart)}</strong><span>hasta {localTime(visit.windowEnd)}</span></div>
      <div className="visit-identity">
        <a className="object-link" href={href(role, role === 'field' ? 'punto-de-venta' : 'locales', store.id)}>{store.name}</a>
        <span>{store.city} · {store.zone}</span>
        <small>{reports.map((report) => activityLabels[report.type]).join(' · ')} · {visit.id}</small>
      </div>
      <div className="row-states"><StatusBadge kind="visit" status={visit.status} />{reports.map((report) => <span key={report.id} className="report-state">Reporte: <StatusBadge kind="activity" status={report.status} /></span>)}</div>
    </article>
  })}</div>
}
