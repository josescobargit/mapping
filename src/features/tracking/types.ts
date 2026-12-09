export type TeamWorker = { id:string; full_name:string; zones:string[]; latitude:number|null; longitude:number|null; accuracy_m:number|null; received_at:string|null; visit_store:string|null }
export type TeamPositions = { as_of:string; workers:TeamWorker[] }
export type Checkin = { id:string; kind:'checkin'|'checkout'; latitude:number; longitude:number; accuracy_m:number|null; distance_m:number|null; verified:boolean; recorded_at:string; worker_name:string; store_name:string; store_latitude:number|null; store_longitude:number|null; radius_m:number|null; assignment_id:string }
export type Availability = 'disponible' | 'agotado' | 'no_comercializa'
export const availabilityLabels: Record<Availability, string> = { disponible: 'Disponible', agotado: 'Agotado', no_comercializa: 'No comercializa' }
export type CatalogItem = { id:string; name:string; active:boolean }
export type Product = CatalogItem & { variant:string; presentation:string }
export type PointCatalog = { products:Product[]; activities:CatalogItem[]; categories:CatalogItem[]; chains:CatalogItem[] }
export type CatalogKind = 'product' | 'activity' | 'category'
export type VisitDetail = { id:string; by:string; at:string; note:string; category:string|null; products:{ name:string; proposed:boolean; availability:Availability }[]; activities:string[]; photos:string[] }
export type MapPoint = { id:string; name:string; latitude:number; longitude:number; created_at:string; zone:string; address:string; chain:string; marked_by:string; marked_in_field:boolean; visits:number; last_visits:VisitDetail[] }
export type NearPoint = { id:string; name:string; meters:number; chain:string; address:string; visits:number }
export type VisitInput = {
  key:string; latitude:number; longitude:number; accuracy:number; zone:string|null
  name:string; chain_kind:'independent'|'chain'|'other'; chain_id:string|null; chain_proposal:string; address:string
  products:{ product_id:string|null; name?:string; variant?:string; presentation?:string; availability:Availability }[]
  activity_ids:string[]; category_id:string|null; note:string; photos:File[]
}
export type MarkResult = { id:string; name:string; visits:number; repeat:boolean }
export type MyZone = { id:string; name:string }
export interface TrackingRepository {
  report(latitude:number, longitude:number, accuracy:number|null):Promise<void>
  team():Promise<TeamPositions>
  checkins(from:string, to:string):Promise<Checkin[]>
  points():Promise<MapPoint[]>
  myZones():Promise<MyZone[]>
  catalog(includeInactive?:boolean):Promise<PointCatalog>
  saveCatalogItem(input:{ id:string|null; kind:CatalogKind; name:string; variant:string; presentation:string; active:boolean }):Promise<void>
  near(latitude:number, longitude:number):Promise<NearPoint|null>
  saveVisit(input:VisitInput, status:(text:string)=>void):Promise<MarkResult>
  photoUrl(path:string):Promise<string>
}
/** Precisión máxima aceptada para marcar un punto (m). */
export const MARK_MAX_ACCURACY_M = 100
/** Un punto marcado por campo se destaca como nuevo durante 24 h. */
export function isNewPoint(p:{ marked_in_field:boolean; created_at:string }, now:number) { return p.marked_in_field && now - new Date(p.created_at).getTime() < 24 * 3600_000 }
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
