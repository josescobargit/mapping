import type { Availability } from '../commercial/types'
export type OfficeStatus = Availability | 'sin_informacion' | 'general'
export type Filters = Partial<Record<'province' | 'city' | 'pharmacy' | 'chain' | 'actor' | 'product' | 'variant' | 'product_id' | 'availability' | 'from' | 'to' | 'search' | 'visibility', string>>
export type Bounds = { west: number; east: number; south: number; north: number }
export type Cursor = Record<string, string>
export type Page<T> = { items: T[]; has_more: boolean; cursor: Cursor | null }
export type PharmacyRow = {
  id: string; name: string; province: string; city: string; address: string; chain_label: string; chain_key: string
  latitude: number | null; longitude: number | null; created_at: string; visit_count: number; last_visit_at: string | null
  status: OfficeStatus; verified_at: string | null; verified_product: string | null; client_clock_suspect: boolean
}
export type StateCounts = Record<Exclude<OfficeStatus, 'general'>, number>
export type Overview = {
  pharmacies: number; visits: number; located: number; without_location: number; provinces: number; cities: number; workers: number
  product_states: StateCounts; geography: { province: string; pharmacies: number; located: number }[]; geography_has_more: boolean
  activity: { id: string; name: string; visits: number; pharmacies: number; last_at: string }[]; activity_has_more: boolean
  as_of: string | null; generated_at: string; bounds: Bounds | null
}
export type MapFeature = {
  key: string; id: string | null; count: number; name: string | null; latitude: number; longitude: number
  status: OfficeStatus | 'cluster'; verified_at: string | null; verified_product: string | null; states: StateCounts; bounds: Bounds
}
export type MapResult = { total: number; effective_zoom: number; features: MapFeature[] }
export type CurrentProduct = {
  id: string; name: string; variant: string; presentation: string; active: boolean; availability: Exclude<OfficeStatus, 'general'>
  verified_at: string | null; visit_id: string | null; client_clock_suspect: boolean | null; label: string; worker_name: string | null
}
export type PharmacyDetail = {
  pharmacy: { id: string; name: string; province: string; city: string; address: string; chain_label: string; latitude: number | null; longitude: number | null
    initial_accuracy: number | null; initial_captured_at: string | null; created_at: string; created_by_name: string }
  visit_count: number; last_visit_at: string | null; products: CurrentProduct[]; products_has_more: boolean; product_offset: number; as_of: string | null
}
export type OfficeVisit = {
  id: string; pharmacy_id: string; field_user_id: string; worker_name: string; latitude: number; longitude: number; accuracy: number
  captured_at: string; confirmed_at: string; recorded_at: string; received_at: string; client_clock_suspect: boolean
  observation_category_label: string | null; observation_comment: string
  reviews: { product_id: string | null; proposal: unknown; availability: Availability; product_label: string }[]
  activities: { id: string; label: string }[]; photos: { id: string; state: 'pending' | 'ready' }[]
}
export type OptionKind = 'province' | 'city' | 'chain' | 'actor' | 'product' | 'variant' | 'presentation'
export type Choice = { value: string; label: string; variant?:string; presentation?:string }
export type Options = { items: Choice[]; has_more: boolean; cursor: string | null }
export type ProductMatch = { count: number; label: string | null; id?:string; presentation?:string }
export interface OfficeRepository {
  productMatch?(filters: Filters, signal?: AbortSignal): Promise<ProductMatch>
  overview(filters: Filters, signal?: AbortSignal): Promise<Overview>
  pharmacies(filters: Filters, cursor?: Cursor | null, bounds?: Bounds | null, signal?: AbortSignal): Promise<Page<PharmacyRow>>
  map(filters: Filters, bounds: Bounds, zoom: number, signal?: AbortSignal): Promise<MapResult>
  detail(id: string, asOf?: string, offset?: number, signal?: AbortSignal): Promise<PharmacyDetail>
  history(id: string, cursor?: Cursor | null, signal?: AbortSignal): Promise<Page<OfficeVisit>>
  options(kind: OptionKind, search?: string, scope?: string, after?: string, signal?: AbortSignal): Promise<Options>
  recent(filters: Filters, cursor?: Cursor | null, signal?: AbortSignal): Promise<Page<RecentVisit>>
  newPharmacies(filters: Filters, cursor?: Cursor | null, signal?: AbortSignal): Promise<Page<NewPharmacyRow>>
  visit(id: string, signal?: AbortSignal): Promise<OfficeVisit>
  photoUrl(id: string): Promise<string>
}

export type RecentVisit = OfficeVisit & { pharmacy_name: string; city: string; province: string; master_latitude: number | null; master_longitude: number | null }
export type NewPharmacyRow = { id: string; name: string; city: string; province: string; created_at: string; latitude: number | null; longitude: number | null }
