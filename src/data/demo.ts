import type { Activity, ActivityType, Implementation, Store, Visit } from '../types/domain'

export const demoDate = '2026-10-23T12:00:00Z'
export const fieldUserId = 'campo-demo-quito'
export const stores: Store[] = [
  { id: 'pdv-01', name: 'Local de prueba 01', city: 'Quito', zone: 'Zona norte demo', address: 'Dirección ficticia A · sin ubicación real' },
  { id: 'pdv-02', name: 'Local de prueba 02', city: 'Quito', zone: 'Zona centro demo', address: 'Dirección ficticia B · sin ubicación real' },
  { id: 'pdv-03', name: 'Local de prueba 03', city: 'Guayaquil', zone: 'Zona sur demo', address: 'Dirección ficticia C · sin ubicación real' },
]
export const visits: Visit[] = [
  { id: 'VIS-001', storeId: 'pdv-01', fieldUserId, windowStart: '2026-10-23T13:00:00Z', windowEnd: '2026-10-23T15:00:00Z', status: 'finished' },
  { id: 'VIS-002', storeId: 'pdv-02', fieldUserId, windowStart: '2026-10-23T15:30:00Z', windowEnd: '2026-10-23T17:30:00Z', status: 'planned' },
  { id: 'VIS-003', storeId: 'pdv-03', fieldUserId: 'campo-demo-guayaquil', windowStart: '2026-10-23T18:00:00Z', windowEnd: '2026-10-23T20:00:00Z', status: 'checked_in' },
]
export const activityLabels: Record<ActivityType, string> = {
  implementation: 'Implementación', restocking: 'Reposición', audit: 'Auditoría de PDV', promotion: 'Impulsación', supervision: 'Supervisión',
}
export const activities: Activity[] = [
  { id: 'ACT-001', visitId: 'VIS-001', implementationId: 'IMP-001', type: 'implementation', status: 'submitted', plannedQuantity: 10, actualQuantity: 6, notes: 'Ejemplo parcial: faltan 4 unidades del material de prueba. Pendiente de revisión.' },
  { id: 'ACT-002', visitId: 'VIS-002', type: 'audit', status: 'draft', plannedQuantity: 0, actualQuantity: 0, notes: 'Auditoría planificada; todavía no hay resultados declarados.' },
  { id: 'ACT-003', visitId: 'VIS-003', type: 'restocking', status: 'draft', plannedQuantity: 8, actualQuantity: 0, notes: 'Reposición de ejemplo en visita activa simulada.' },
]
export const implementations: Implementation[] = [
  { id: 'IMP-001', storeId: 'pdv-01', status: 'partial', name: 'Exhibidor de prueba A' },
  { id: 'IMP-002', storeId: 'pdv-02', status: 'pending', name: 'Exhibidor de prueba B' },
]
export const incidents = [{ id: 'INC-001', storeId: 'pdv-01', title: 'Material de prueba incompleto', status: 'Abierta', description: 'Faltan 4 unidades. La acción correctiva deberá decidirla supervisión.' }]
export function storeById(id: string) { return stores.find((store) => store.id === id) }
export function metrics(rows: Visit[]) {
  const reports = activities.filter((activity) => rows.some((visit) => visit.id === activity.visitId))
  return {
    scheduled: rows.length,
    finished: rows.filter((visit) => visit.status === 'finished').length,
    submitted: reports.filter((activity) => activity.status === 'submitted' || activity.status === 'approved' || activity.status === 'observed').length,
    approved: reports.filter((activity) => activity.status === 'approved').length,
    pending: reports.filter((activity) => activity.status === 'submitted').length,
  }
}
