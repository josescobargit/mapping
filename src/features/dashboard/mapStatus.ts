import type { Point } from './types'
export const mapStatuses = {
  neutral: { label: 'Sin visitas', symbol: '•' },
  pending: { label: 'Pendiente', symbol: '○' },
  progress: { label: 'En curso', symbol: '↗' },
  finished: { label: 'Finalizada', symbol: '' },
} as const
export type MapStatus = keyof typeof mapStatuses
// Incidents stay independent: a completed visit may have an open case.
export function mapStatus(point: Point): MapStatus {
  if (point.in_progress > 0) return 'progress'
  if (point.planned > 0) return 'pending'
  if (point.finished > 0) return 'finished'
  return 'neutral'
}
export function pointMatches(point: Point, state: string) {
  if (state === 'all') return true
  if (state === 'incidents') return point.incidents > 0
  if (state === 'pending') return point.planned > 0
  if (state === 'progress') return point.in_progress > 0
  if (state === 'finished') return point.finished > 0
  return state === 'neutral' && mapStatus(point) === 'neutral'
}
