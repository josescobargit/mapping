import { activities, implementations, incidents, metrics, stores, visits } from '../data/demo'
import type { Activity, Implementation, Visit } from '../types/domain'

export type CityFilter = 'all' | 'Quito' | 'Guayaquil'

export function visitsForCity(city: CityFilter) {
  return visits.filter((visit) => city === 'all' || stores.some((store) => store.id === visit.storeId && store.city === city))
}

// Installed describes execution. Verification also requires an approved report
// explicitly linked to that implementation; never infer it from a finished visit.
export function verifiedCount(items: Implementation[], reports: Activity[]) {
  return items.filter((item) => item.status === 'installed' && reports.some((report) => report.implementationId === item.id && report.status === 'approved')).length
}

export function operationSummary(rows: Visit[]) {
  const values = metrics(rows)
  const storeIds = new Set(rows.map((visit) => visit.storeId))
  const reports = activities.filter((activity) => rows.some((visit) => visit.id === activity.visitId))
  const items = implementations.filter((item) => storeIds.has(item.storeId))
  return {
    ...values,
    completion: values.scheduled ? Math.round(values.finished / values.scheduled * 100) : 0,
    active: rows.filter((visit) => visit.status === 'checked_in').length,
    partial: items.filter((item) => item.status === 'partial'),
    verified: verifiedCount(items, reports),
    incidents: incidents.filter((incident) => storeIds.has(incident.storeId)),
    reports,
    stores: stores.filter((store) => storeIds.has(store.id)),
  }
}

export function nextAssignedVisit(rows: Visit[]) {
  return rows.filter((visit) => visit.status === 'planned').sort((a, b) => Date.parse(a.windowStart) - Date.parse(b.windowStart))[0]
}
