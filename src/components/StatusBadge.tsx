import type { ActivityStatus, ImplementationStatus, VisitStatus } from '../types/domain'

const visitLabels: Record<VisitStatus, string> = { planned: 'Programada', checked_in: 'Check-in registrado', checkout_pending: 'Salida pendiente', finished: 'Finalizada', exception_pending: 'Excepción pendiente', cancelled: 'Cancelada' }
const reportLabels: Record<ActivityStatus, string> = { draft: 'Borrador', submitted: 'En revisión', observed: 'Observada', approved: 'Aprobada' }
const implementationLabels: Record<ImplementationStatus, string> = { pending: 'Pendiente', in_progress: 'En ejecución', partial: 'Parcial', installed: 'Instalada', maintenance: 'En mantenimiento', removed: 'Retirada' }
type Props = { kind: 'visit'; status: VisitStatus } | { kind: 'activity'; status: ActivityStatus } | { kind: 'implementation'; status: ImplementationStatus }
export function StatusBadge(props: Props) {
  const label = props.kind === 'visit' ? visitLabels[props.status] : props.kind === 'activity' ? reportLabels[props.status] : implementationLabels[props.status]
  const tone = ['partial', 'submitted', 'exception_pending', 'observed'].includes(props.status) ? 'attention' : props.status === 'approved' ? 'positive' : 'neutral'
  return <span className={`badge ${tone}`}>{label}</span>
}
