export type TeamWorker = { id:string; full_name:string; zones:string[]; latitude:number|null; longitude:number|null; accuracy_m:number|null; received_at:string|null; visit_store:string|null }
export type TeamPositions = { as_of:string; workers:TeamWorker[] }
export interface TrackingRepository {
  report(latitude:number, longitude:number, accuracy:number|null):Promise<void>
  team():Promise<TeamPositions>
}
/** Cada cuánto se envía la ubicación aunque la persona no se mueva. */
export const SEND_EVERY_MS = 30_000
/** Distancia mínima para enviar antes de tiempo. */
export const SEND_DISTANCE_M = 25
export type Freshness = 'live' | 'recent' | 'stale' | 'none'
export function freshness(receivedAt:string|null, now:number):Freshness {
  if (!receivedAt) return 'none'
  const age = now - new Date(receivedAt).getTime()
  return age <= 2 * 60_000 ? 'live' : age <= 15 * 60_000 ? 'recent' : 'stale'
}
export function ago(receivedAt:string|null, now:number):string {
  if (!receivedAt) return 'Sin ubicación todavía'
  const s = Math.max(0, Math.round((now - new Date(receivedAt).getTime()) / 1000))
  if (s < 60) return `hace ${s} s`
  const m = Math.round(s / 60)
  if (m < 60) return `hace ${m} min`
  const h = Math.round(m / 60)
  return h < 24 ? `hace ${h} h` : `hace ${Math.round(h / 24)} d`
}
export function distanceM(a:{latitude:number;longitude:number}, b:{latitude:number;longitude:number}) {
  const r = (x:number) => x * Math.PI / 180, dLat = r(b.latitude - a.latitude), dLon = r(b.longitude - a.longitude)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.latitude)) * Math.cos(r(b.latitude)) * Math.sin(dLon / 2) ** 2
  return 6371000 * 2 * Math.asin(Math.min(1, Math.sqrt(h)))
}
