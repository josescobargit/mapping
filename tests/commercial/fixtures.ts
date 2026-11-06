import type { GpsReading, NewPharmacy, Submission } from '../../src/features/commercial/types'
export const ids = {
  owner: '50000000-0000-4000-8000-000000000001', other: '50000000-0000-4000-8000-000000000002',
  supervisor: '50000000-0000-4000-8000-000000000003', admin: '50000000-0000-4000-8000-000000000004',
  pharmacy: '10000000-0000-4000-8000-000000000001', product: '20000000-0000-4000-8000-000000000001',
  product2: '20000000-0000-4000-8000-000000000002', activity: '30000000-0000-4000-8000-000000000001',
  category: '40000000-0000-4000-8000-000000000001', visit: '70000000-0000-4000-8000-000000000001', photo: '80000000-0000-4000-8000-000000000001',
}
export const gps = (accuracy = 50): GpsReading => ({ latitude: -0.18, longitude: -78.48, accuracy, captured_at: '2026-11-05T18:00:00Z', confirmed_at: '2026-11-05T18:00:01Z' })
export const pharmacy = (id: string = ids.pharmacy): NewPharmacy => ({ id, name: 'Farmacia ficticia', province: 'Provincia de prueba', city: 'Ciudad de prueba', address: 'Referencia del laboratorio',
  chain_kind: 'independent', chain_id: null, chain_proposal: '', initial_location: gps() })
export const submission = (changes: Partial<Submission> = {}): Submission => ({
  visit_id: ids.visit, pharmacy_id: ids.pharmacy, new_pharmacy: pharmacy(), gps: gps(), recorded_at: '2026-11-05T18:01:00Z',
  reviews: [{ product_id: ids.product, proposal: null, availability: 'disponible' }], activity_ids: [],
  observation: { category_id: null, comment: '' }, photos: [], ...changes,
})
