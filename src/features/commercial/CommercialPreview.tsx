import { CommercialWorkspace } from './CommercialWorkspace'
import type { Catalogue, CommercialRepository, Pharmacy } from './types'

// Visual-only mode: no Auth token, Supabase client or simulated write acknowledgement.
const catalogue: Catalogue = {
  products: [{ id: '20000000-0000-4000-8000-000000000001', name: 'Producto de prueba', variant: 'Sabor de prueba', presentation: 'Presentación de prueba', active: true }],
  activities: [{ id: '30000000-0000-4000-8000-000000000001', name: 'Actividad de prueba', active: true }],
  categories: [{ id: '40000000-0000-4000-8000-000000000001', name: 'Categoría de prueba', active: true }], chains: [],
}
const pharmacies: Pharmacy[] = [
  { id: '10000000-0000-4000-8000-000000000001', name: 'Farmacia de prueba · Centro', city: 'Quito', province: 'Pichincha', address: 'Dirección ficticia del ensayo, sucursal Centro', chain_label: 'Independiente' },
  { id: '10000000-0000-4000-8000-000000000002', name: 'Farmacia de prueba · Norte', city: 'Quito', province: 'Pichincha', address: 'Referencia ficticia del ensayo, sucursal Norte', chain_label: 'Independiente' },
]
const repo: CommercialRepository = {
  async catalogue() { return catalogue },
  async search(name, offset = 0) { return pharmacies.filter(p => p.name.toLowerCase().includes(name.toLowerCase())).slice(offset, offset + 25) },
  async history() { return [] },
  async createPharmacy() { throw Error('La evaluación visual no registra farmacias.') },
  async submit() { throw Error('Evaluación visual: no se guardan datos ni se simula persistencia en servidor.') },
  async photoUrl() { throw Error('No hay evidencias de servidor en esta evaluación.') },
}
export function CommercialPreview() {
  const contingency = new URLSearchParams(window.location.search).get('estado') === 'contingencia'
  return <CommercialWorkspace owner="visual-only" expiresAt={Number.MAX_SAFE_INTEGER} repo={repo} preview sessionUnverified={contingency} verify={() => { window.location.search = '' }} logout={() => { window.location.hash = ''; window.location.reload() }} />
}
