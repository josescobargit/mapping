import { beforeAll, afterAll, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { MapResult, Overview, Page, PharmacyRow, PharmacyDetail, OfficeVisit, Options } from '../../src/features/commercial-office/types'
import { anonymous, fixtures, lab, login, maintenance, pause, privateJson, rpc, runtime } from './common.mjs'

const sample = JSON.parse(readFileSync(runtime + '/office-fixtures.json', 'utf8')), base = fixtures(), special = sample.special
const clients: Record<string, SupabaseClient> = {}, bounds = { west: -93, east: -74, south: -6, north: 3 }
const orange = { product: special.product_name, variant: special.variant }, one = { pharmacy: 'La Alameda' }
const proof: Record<string, unknown> = {}
beforeAll(async () => { for (const role of ['admin', 'supervisor', 'fieldA', 'fieldB']) clients[role] = await login(role) })
afterAll(() => privateJson(runtime + '/office-api-evidence.json', { run_id: lab.run_id, at: new Date().toISOString(), ...proof }))

describe('Fase 2 · consultas nacionales reales', () => {
  it('anónimo y ambos impulsadores no ejecutan ninguna RPC nacional aunque conozcan IDs', async () => {
    const cases = [
      ['commercial_office_overview', { filters: {} }], ['commercial_office_pharmacies', { filters: {} }],
      ['commercial_office_map', { filters: {}, bounds, zoom: 6 }], ['commercial_office_options', { kind: 'actor' }],
      ['commercial_office_detail', { pharmacy_id: special.pharmacy_id }], ['commercial_office_history', { pharmacy_id: special.pharmacy_id }],
    ] as const
    for (const client of [anonymous(), clients.fieldA!, clients.fieldB!]) for (const [name, args] of cases) {
      const result = await client.rpc(name, args)
      expect(result.error?.code).toBe('42501')
    }
    for (const client of [clients.fieldA!, clients.fieldB!]) {
      const direct = await client.from('commercial_pharmacies').select('id')
      expect(direct.data).toEqual([])
    }
  })
  it('supervisor sin zonas y administrador leen el mismo alcance nacional y Galápagos', async () => {
    for (const role of ['admin', 'supervisor']) {
      const all = await rpc(clients[role], 'commercial_office_overview', { filters: {} }) as Overview
      expect(all.pharmacies).toBeGreaterThanOrEqual(sample.expected.pharmacies)
      expect(all.provinces).toBeGreaterThanOrEqual(16)
      const islands = await rpc(clients[role], 'commercial_office_pharmacies', { filters: { province: 'Galápagos' } }) as Page<PharmacyRow>
      expect(islands.items.map(p => p.city).sort()).toEqual(['Puerto Ayora', 'Puerto Baquerizo Moreno'])
    }
  })
  it('indicadores coinciden con tablas autorizadas: farmacias únicas, visitas, provincias y ciudades declaradas', async () => {
    const p = await clients.admin!.from('commercial_pharmacies').select('id,province,city,latitude')
    const v = await clients.admin!.from('commercial_visits').select('id')
    expect(p.error).toBeNull(); expect(v.error).toBeNull()
    const result = await rpc(clients.admin, 'commercial_office_overview', { filters: {} }) as Overview
    expect(result.pharmacies).toBe(p.data!.length); expect(result.visits).toBe(v.data!.length)
    expect(result.located).toBe(p.data!.filter(p => p.latitude !== null).length)
    expect(result.located + result.without_location).toBe(result.pharmacies)
    expect(result.provinces).toBe(new Set(p.data!.map(row => row.province.toLowerCase().trim())).size)
    expect(result.cities).toBe(new Set(p.data!.map(row => row.province.toLowerCase().trim() + '/' + row.city.toLowerCase().trim())).size)
    expect(result.activity.reduce((sum, row) => sum + row.visits, 0)).toBe(result.visits)
    expect(result).not.toHaveProperty('sales'); expect(result).not.toHaveProperty('inventory')
    proof.overview = result
  })
  it('una revisión más antigua recibida tarde y una visita sin revisión no reemplazan el estado más nuevo', async () => {
    const page = await rpc(clients.admin, 'commercial_office_pharmacies', { filters: { ...one, ...orange } }) as Page<PharmacyRow>
    expect(page.items).toHaveLength(1)
    expect(page.items[0]).toMatchObject({ id: special.pharmacy_id, status: 'agotado', verified_at: '2026-11-06T14:00:00+00:00', visit_count: 27 })
    const detail = await rpc(clients.admin, 'commercial_office_detail', { pharmacy_id: special.pharmacy_id }) as PharmacyDetail
    expect(detail.products.find(q => q.id === base.catalogues.productA)).toMatchObject({ availability: 'agotado', visit_id: special.photo_visit })
    expect(detail.products.find(q => q.id === base.catalogues.productB)).toMatchObject({ availability: 'no_comercializa', visit_id: special.first_visit })
  })
  it('inicio de período no borra revisión previa; fin inclusivo UTC-5 permite reconstruir el estado conocido', async () => {
    const result = await rpc(clients.supervisor, 'commercial_office_pharmacies', { filters: { ...one, ...orange, from: '2026-11-08', to: '2026-11-08' } }) as Page<PharmacyRow>
    expect(result.items[0]).toMatchObject({ status: 'agotado', verified_at: '2026-11-06T14:00:00+00:00', visit_count: 1 })
    const earlier = await rpc(clients.supervisor, 'commercial_office_pharmacies', { filters: { ...one, ...orange, to: '2026-11-05' } }) as Page<PharmacyRow>
    expect(earlier.items[0]).toMatchObject({ status: 'disponible', verified_at: '2026-11-05T14:00:00+00:00' })
    const end = await rpc(clients.admin, 'commercial_office_overview', { filters: { ...one, from: '2026-11-06', to: '2026-11-06' } }) as Overview
    expect(end.visits).toBe(1)
  })
  it('producto nunca revisado es Sin información y no Agotado; cada sabor conserva su verificación', async () => {
    const noInfo = await rpc(clients.admin, 'commercial_office_pharmacies', { filters: { pharmacy: 'Malecón', ...orange } }) as Page<PharmacyRow>
    expect(noInfo.items[0]).toMatchObject({ status: 'sin_informacion', verified_at: null })
    const exhausted = await rpc(clients.admin, 'commercial_office_pharmacies', { filters: { pharmacy: 'Malecón', ...orange, availability: 'agotado' } }) as Page<PharmacyRow>
    expect(exhausted.items).toHaveLength(0)
    const lemon = await rpc(clients.admin, 'commercial_office_pharmacies', { filters: { ...one, product: special.product_name, variant: 'Sabor limón de prueba' } }) as Page<PharmacyRow>
    expect(lemon.items[0]).toMatchObject({ status: 'no_comercializa', verified_at: '2026-11-05T14:00:00+00:00' })
  })
  it('sin producto/sabor el marcador es neutral; filtrado lleva la última variante verificada identificada', async () => {
    const general = await rpc(clients.admin, 'commercial_office_map', { filters: one, bounds, zoom: 19 }) as MapResult
    expect(general.total).toBe(1); expect(general.features[0]).toMatchObject({ id: special.pharmacy_id, status: 'general', count: 1 })
    const filtered = await rpc(clients.admin, 'commercial_office_map', { filters: { ...one, ...orange }, bounds, zoom: 19 }) as MapResult
    expect(filtered.features[0]).toMatchObject({ status: 'agotado', verified_at: '2026-11-06T14:00:00+00:00' })
    expect(filtered.features[0]!.verified_product).toContain('naranja')
  })
  it('agrupaciones cuentan una farmacia por ID y conservan establecimientos cercanos independientes', async () => {
    const result = await rpc(clients.admin, 'commercial_office_map', { filters: {}, bounds, zoom: 6 }) as MapResult
    const total = await rpc(clients.admin, 'commercial_office_overview', { filters: {} }) as Overview
    expect(result.total).toBe(total.located)
    expect(result.features.reduce((sum, row) => sum + row.count, 0)).toBe(total.located)
    expect(result.features.length).toBeLessThan(result.total)
    const near = await rpc(clients.admin, 'commercial_office_detail', { pharmacy_id: special.near_id }) as PharmacyDetail
    expect(near.pharmacy.id).not.toBe(special.pharmacy_id)
    const own = await rpc(clients.admin, 'commercial_office_detail', { pharmacy_id: special.pharmacy_id }) as PharmacyDetail
    expect(own.pharmacy).toMatchObject(special.master)
    proof.map = result
  })
  it('fichas sin coordenadas figuran en estadísticas/listado pero no obtienen puntos de sus visitas posteriores', async () => {
    const result = await rpc(clients.admin, 'commercial_office_pharmacies', { filters: { pharmacy: 'Sin ubicación' } }) as Page<PharmacyRow>
    expect(result.items[0]).toMatchObject({ id: special.unlocated_id, latitude: null, longitude: null, visit_count: 1 })
    const map = await rpc(clients.admin, 'commercial_office_map', { filters: { pharmacy: 'Sin ubicación' }, bounds, zoom: 6 }) as MapResult
    expect(map.total).toBe(0); expect(map.features).toEqual([])
    const counts = await rpc(clients.admin, 'commercial_office_overview', { filters: { pharmacy: 'Sin ubicación' } }) as Overview
    expect(counts).toMatchObject({ pharmacies: 1, without_location: 1, located: 0, visits: 1 })
    const neverVisited = await rpc(clients.admin, 'commercial_office_pharmacies', { filters: { pharmacy: 'Solo ficha' } }) as Page<PharmacyRow>
    expect(neverVisited.items[0]).toMatchObject({ latitude: null, visit_count: 0 })
  })
  it('filtros combinados de provincia/ciudad/farmacia/cadena/impulsador/producto/sabor/estado/fechas se aplican en servidor', async () => {
    const f = { province: 'Pichincha', city: 'Quito', ...one, chain: 'catalogue:' + base.catalogues.chain, actor: base.users.fieldB.id, ...orange, availability: 'agotado', from: '2026-11-08', to: '2026-11-08' }
    const result = await rpc(clients.supervisor, 'commercial_office_overview', { filters: f }) as Overview
    expect(result).toMatchObject({ pharmacies: 1, visits: 1, provinces: 1, cities: 1 })
    const empty = await rpc(clients.admin, 'commercial_office_overview', { filters: { ...f, province: 'Guayas' } }) as Overview
    expect(empty).toMatchObject({ pharmacies: 0, visits: 0, located: 0 })
    const searched = await rpc(clients.admin, 'commercial_office_pharmacies', { filters: { pharmacy: "%' OR 1=1 --" } }) as Page<PharmacyRow>
    expect(searched.items).toEqual([])
  })
  it('listado usa cursor determinista sin saltos ni duplicados y admite páginas pequeñas', async () => {
    const expected = (await rpc(clients.admin, 'commercial_office_overview', { filters: {} }) as Overview).pharmacies
    const ids: string[] = []; let cursor = null
    do {
      const data = await rpc(clients.admin, 'commercial_office_pharmacies', { filters: {}, cursor, page_size: 3 }) as Page<PharmacyRow>
      ids.push(...data.items.map(row => row.id)); cursor = data.has_more ? data.cursor : null
    } while (cursor)
    expect(ids.length).toBe(expected); expect(new Set(ids).size).toBe(expected)
    proof.paged_pharmacy_ids = ids
  })
  it('historial completo pagina 27 visitas aunque el panel filtre un día; incluye actividades, observaciones y fotos sin URLs públicas', async () => {
    const ids: string[] = []; let cursor = null
    do {
      const page = await rpc(clients.supervisor, 'commercial_office_history', { pharmacy_id: special.pharmacy_id, cursor, page_size: 5 }) as Page<OfficeVisit>
      for (const visit of page.items) { expect(visit.activities.length).toBeGreaterThan(0); expect(visit.observation_comment).toContain('ENSAYO'); ids.push(visit.id); expect(JSON.stringify(visit.photos)).not.toContain('object_path') }
      cursor = page.has_more ? page.cursor : null
    } while (cursor)
    expect(ids.length).toBe(27); expect(new Set(ids).size).toBe(27)
    expect(ids[0]).toBe(special.activity_visit)
    proof.complete_history = ids
  })
  it('opciones de filtros son privadas, paginadas y dependientes de provincia/producto sin exponer emails', async () => {
    const first = await rpc(clients.supervisor, 'commercial_office_options', { kind: 'province', page_size: 2 }) as Options
    const second = await rpc(clients.supervisor, 'commercial_office_options', { kind: 'province', page_size: 2, after: first.cursor }) as Options
    expect(first.has_more).toBe(true); expect(first.items.some(a => second.items.some(b => b.value === a.value))).toBe(false)
    const cities = await rpc(clients.admin, 'commercial_office_options', { kind: 'city', scope: 'Pichincha' }) as Options
    expect(cities.items).toEqual([{ value: 'Quito', label: 'Quito' }])
    const actors = await rpc(clients.admin, 'commercial_office_options', { kind: 'actor' }) as Options
    expect(actors.items.length).toBeGreaterThanOrEqual(2); expect(JSON.stringify(actors)).not.toContain('@')
    const variants = await rpc(clients.admin, 'commercial_office_options', { kind: 'variant', scope: special.product_name }) as Options
    expect(variants.items.map(row => row.value)).toContain(special.variant)
  })
  it('grafías en mayúscula/minúscula no duplican cobertura ni opciones; las fichas conservan su identidad', async () => {
    const result = await rpc(clients.admin, 'commercial_office_overview', { filters: { province: 'PICHINCHA', city: 'QUITO' } }) as Overview
    expect(result).toMatchObject({ provinces: 1, cities: 1 })
    expect(result.geography).toHaveLength(1)
    expect(result.geography[0]!.pharmacies).toBe(result.pharmacies)
    const provinces = await rpc(clients.supervisor, 'commercial_office_options', { kind: 'province', search: 'pichincha' }) as Options
    expect(provinces.items).toHaveLength(1)
    const page = await rpc(clients.admin, 'commercial_office_pharmacies', { filters: { pharmacy: 'Grafía territorial' } }) as Page<PharmacyRow>
    expect(page.items[0]).toMatchObject({ province: 'pichincha', city: 'quito', latitude: -.22 })
  })
  it('supervisor/admin autorizan foto privada real y campo ajeno no obtiene ruta ni firma ni endpoint público', async () => {
    const expected = createHash('sha256').update(readFileSync(runtime + '/evidence-test.png')).digest('hex')
    for (const role of ['admin', 'supervisor']) {
      const path = await rpc(clients[role], 'commercial_photo_path', { photo_id: special.photo_id })
      const signed = await clients[role]!.storage.from('mapeo-commercial').createSignedUrl(path, 60)
      expect(signed.error).toBeNull()
      const data = await fetch(signed.data!.signedUrl)
      expect(data.status).toBe(200); expect(createHash('sha256').update(Buffer.from(await data.arrayBuffer())).digest('hex')).toBe(expected)
    }
    const peer = await clients.fieldB!.rpc('commercial_photo_path', { photo_id: special.photo_id })
    expect(peer.error?.code).toBe('42501')
  })
  it('entradas inválidas se rechazan: área, zoom, página y disponibilidad sin producto/sabor', async () => {
    for (const [name, args] of [
      ['commercial_office_map', { filters: {}, bounds, zoom: 20 }], ['commercial_office_map', { filters: {}, bounds: { ...bounds, east: 181 }, zoom: 6 }],
      ['commercial_office_pharmacies', { filters: {}, page_size: 101 }], ['commercial_office_overview', { filters: { availability: 'agotado' } }],
      ['commercial_office_overview', { filters: { from: '2026-11-09', to: '2026-11-01' } }], ['commercial_office_overview', { filters: { unknown: 'value' } }],
    ] as const) expect((await clients.admin!.rpc(name, args)).error?.code).toBe('22023')
  })
  it('revocar supervisor bloquea su JWT existente en todas las RPC nacionales y Storage autenticado', async () => {
    const path = await rpc(clients.supervisor, 'commercial_photo_path', { photo_id: special.photo_id })
    maintenance(`UPDATE private.user_access SET active=false WHERE user_id='${base.users.supervisor.id}';`)
    try {
      for (const [name, args] of [['commercial_office_overview', { filters: {} }], ['commercial_office_options', { kind: 'province' }], ['commercial_office_history', { pharmacy_id: special.pharmacy_id }], ['commercial_office_map', { filters: {}, bounds, zoom: 6 }]] as const) expect((await clients.supervisor!.rpc(name, args)).error?.code).toBe('42501')
      expect(Boolean((await clients.supervisor!.storage.from('mapeo-commercial').download(path)).error)).toBe(true)
    } finally {
      maintenance(`UPDATE private.user_access SET active=true WHERE user_id='${base.users.supervisor.id}';`)
      await pause(1200)
    }
  })
})
