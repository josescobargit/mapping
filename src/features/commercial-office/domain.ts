import type { Bounds, Filters, OfficeStatus } from './types'
export const labels: Record<OfficeStatus, string> = { general: 'Farmacia registrada', disponible: 'Disponible', agotado: 'Agotado', no_comercializa: 'No comercializa', sin_informacion: 'Sin información' }
export const stateOrder = ['disponible', 'agotado', 'no_comercializa', 'sin_informacion'] as const
export const number = (value: number) => new Intl.NumberFormat('es-EC').format(value)
export const dateTime = (value: string | null) => value ? new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Guayaquil' }).format(new Date(value)) : 'Sin verificación'
export const mainland: Bounds = { west: -81.3, east: -75, south: -5.15, north: 1.7 }
export const galapagos: Bounds = { west: -92.1, east: -89.1, south: -1.65, north: 0.9 }
export const ecuador: Bounds = { ...mainland, west: galapagos.west }
export function cleanFilters(value: Filters): Filters {
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, v?.trim()]).filter(([, v]) => v)) as Filters
}
export function filterProblem(value: Filters): string | null {
  const f = cleanFilters(value)
  if (f.visibility && !['all', 'activity'].includes(f.visibility)) return 'Selecciona una visibilidad válida.'
  if (Object.values(f).some(v => v!.length > 200)) return 'Acorta los filtros a 200 caracteres.'
  if(f.product_id&&!/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(f.product_id))return 'Selecciona una presentación válida.'
  for (const key of ['from', 'to'] as const) if (f[key] && (!/^\d{4}-\d{2}-\d{2}$/.test(f[key]!) || Number.isNaN(Date.parse(f[key]! + 'T12:00:00Z')) || new Date(f[key]! + 'T12:00:00Z').toISOString().slice(0, 10) !== f[key])) return 'Revisa las fechas del período.'
  if (f.from && f.to && f.from > f.to) return 'La fecha inicial debe ser anterior o igual a la final.'
  if (f.availability && !f.product && !f.variant && !f.product_id) return 'Selecciona un producto o sabor para filtrar su disponibilidad.'
  if (f.availability && !stateOrder.includes(f.availability as typeof stateOrder[number])) return 'Selecciona una disponibilidad válida.'
  return null
}
export function expandedBounds(b: Bounds): Bounds {
  const pad = .00001
  return { west: b.west - pad, east: b.east + pad, south: b.south - pad, north: b.north + pad }
}
export function markerDescription(status: OfficeStatus, name: string, product: string | null, at: string | null): string {
  if (status === 'general') return [name, labels.general].join(' · ')
  return [name, labels[status], product, at ? dateTime(at) : status === 'sin_informacion' ? 'Sin revisión registrada' : null].filter(Boolean).join(' · ')
}
