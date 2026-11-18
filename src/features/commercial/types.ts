export type Availability = 'disponible' | 'agotado' | 'no_comercializa'
export const availabilityLabels: Record<Availability, string> = {
  disponible: 'Disponible', agotado: 'Agotado', no_comercializa: 'No comercializa',
}
export type CatalogueItem = { id: string; name: string; active: boolean }
export type Product = CatalogueItem & { variant: string; presentation: string }
export type Catalogue = {
  products: Product[]; activities: CatalogueItem[]; categories: CatalogueItem[]; chains: CatalogueItem[]
}
// Deliberately contains no master coordinates or another worker's information.
export type Pharmacy = {
  id: string; name: string; city: string; province: string; address: string; chain_label: string
  pending_creation?: NewPharmacy
}
export type GpsReading = {
  latitude: number; longitude: number; accuracy: number; captured_at: string; confirmed_at: string | null
}
export type NewPharmacy = {
  id: string; name: string; province: string; city: string; address: string
  chain_kind: 'independent' | 'catalogue' | 'other'; chain_id: string | null; chain_proposal: string
  // Set only at creation, never from a later visit.
  initial_location: GpsReading | null
}
export type Review = {
  product_id: string | null
  proposal: { name: string; variant: string; presentation: string } | null
  availability: Availability
}
export type PhotoManifest = { id: string; mime: 'image/jpeg' | 'image/png' | 'image/webp'; bytes: number; sha256: string }
export type Submission = {
  visit_id: string; pharmacy_id: string; new_pharmacy: NewPharmacy | null; gps: GpsReading
  recorded_at: string; reviews: Review[]; activity_ids: string[]
  observation: { category_id: string | null; comment: string }
  photos: PhotoManifest[]
}
export type LocalPhoto = PhotoManifest & { blob: Blob }
export type QueueState = 'pending' | 'syncing' | 'synced' | 'error' | 'review'
export const queueLabels: Record<QueueState, string> = {
  pending: 'Pendiente de enviar', syncing: 'Sincronizando', synced: 'Sincronizado', error: 'Error de sincronización',
  review: 'Requiere revisión',
}
export type PendingVisit = {
  id: string; kind: 'visit' | 'pharmacy'; owner: string; pharmacy_name: string; created_at: string; state: QueueState
  submission: Submission | null; photos: LocalPhoto[]; error: string | null; receipt: string | null
  pharmacy_submission: NewPharmacy | null
}
export type VisitHistory = {
  id: string; pharmacy_id: string; pharmacy_name: string; recorded_at: string; received_at: string
  latitude: number; longitude: number; accuracy: number; captured_at: string
  observation_comment: string; observation_category_id: string | null; observation_category_label: string | null
  commercial_reviews: (Review & { product_label: string })[]
  commercial_visit_activities: { activity_id: string; activity_label: string }[]
  commercial_photos: { id: string; state: string }[]
}
export interface CommercialRepository {
  catalogue(): Promise<Catalogue>
  search(name: string, offset?: number): Promise<Pharmacy[]>
  history(offset?: number): Promise<VisitHistory[]>
  createPharmacy(owner: string, pharmacy: NewPharmacy): Promise<string>
  submit(owner: string, submission: Submission, photos: LocalPhoto[]): Promise<string>
  photoUrl(photoId: string): Promise<string>
}
export interface CommercialStore {
  list(owner: string): Promise<PendingVisit[]>
  put(visit: PendingVisit): Promise<void>
  readCache(owner: string): Promise<{ catalogue: Catalogue; pharmacies: Pharmacy[] } | null>
  cache(owner: string, catalogue: Catalogue, pharmacies: Pharmacy[]): Promise<void>
}
export const emptyCatalogue: Catalogue = { products: [], activities: [], categories: [], chains: [] }
