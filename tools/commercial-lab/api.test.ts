import { beforeAll, afterAll, describe, expect, it } from 'vitest'
import { randomUUID, createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@supabase/supabase-js'
import { createCommercialRepository } from '../../src/features/commercial/repository'
import type { Submission } from '../../src/features/commercial/types'
import { anonymous, fixtures, lab, login, maintenance, options, pause, privateJson, rpc, runtime } from './common.mjs'

const fixture = fixtures()
const clients: Record<string, SupabaseClient> = {}
const state: Record<string, string> = {}
const count = async (client: SupabaseClient, table: string, column?: string, value?: string) => {
  let query = client.from(table).select('*', { count: 'exact', head: true })
  if (column) query = query.eq(column, value)
  const result = await query
  expect(result.error?.code ?? null).toBeNull()
  return result.count
}
const submission = (change: Partial<Submission> = {}): Submission => {
  const now = new Date().toISOString()
  return { visit_id: randomUUID(), pharmacy_id: fixture.seed_pharmacy.id, new_pharmacy: null,
    gps: { latitude: -0.18, longitude: -78.48, accuracy: 50, captured_at: now, confirmed_at: now }, recorded_at: now,
    reviews: [{ product_id: fixture.catalogues.productA, availability: 'disponible', proposal: null }], activity_ids: [], observation: { category_id: null, comment: '' }, photos: [], ...change }
}
const png = () => readFileSync(runtime + '/evidence-test.png')
const photo = () => ({ id: randomUUID(), mime: 'image/png' as const, bytes: png().length, sha256: createHash('sha256').update(png()).digest('hex') })
beforeAll(async () => {
  expect(Boolean(fixture.seed_pharmacy && fixture.catalogues.productA)).toBe(true)
  for (const role of ['fieldA', 'fieldB', 'supervisor', 'admin']) clients[role] = await login(role)
})
afterAll(() => privateJson(runtime + '/api-evidence.json', { run_id: lab.run_id, executed_at: new Date().toISOString(), ids: state, physical_gps_camera: false }))

describe('Supabase real aislado · Auth, PostgREST y Storage', () => {
  it('migración deja permisos efectivos y restaura el límite del rol técnico sin privilegios de superusuario', () => {
    const proof = JSON.parse(maintenance(`SELECT json_build_object(
      'helper',has_function_privilege('mapeo_commercial','private.active_actor()','EXECUTE') AND has_function_privilege('mapeo_commercial','private.m02_role()','EXECUTE'),
      'restricted',NOT (SELECT rolcanlogin OR rolsuper OR rolbypassrls FROM pg_roles WHERE rolname='mapeo_commercial'),
      'membership_restored',(SELECT bool_and(NOT inherit_option AND NOT set_option) FROM pg_auth_members WHERE roleid='mapeo_authz'::regrole AND member='postgres'::regrole),
      'core',(SELECT count(*) FROM private.schema_migrations),
      'storage',(SELECT count(*) FROM private.m04_storage_migrations));`))
    expect(proof).toEqual({ helper: true, restricted: true, membership_restored: true, core: 40, storage: 3 })
  })
  it('Auth emite sesiones reales y PostgREST reconoce los cuatro perfiles ficticios', async () => {
    for (const [key, client] of Object.entries(clients)) {
      const user = await client.auth.getUser()
      expect(user.error?.status ?? null).toBeNull()
      expect(user.data.user?.id).toBe(fixture.users[key].id)
      const access = await rpc(client, 'my_access')
      expect(access.role).toBe(fixture.users[key].role)
      expect(access.status).toBe('active')
    }
  })
  it('anónimo y JWT manipulado no reciben acceso comercial', async () => {
    const guest = await anonymous().rpc('commercial_catalogue')
    expect(guest.error?.code).toBe('42501')
    const session = await clients.fieldA!.auth.getSession()
    const token = session.data.session!.access_token
    const parts = token.split('.')
    parts[1] = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(parts[1]!, 'base64url').toString()), sub: fixture.users.fieldB.id })).toString('base64url')
    const response = await fetch(lab.origin + '/rest/v1/commercial_visits?select=id', { headers: { apikey: lab.secrets.anon_key, Authorization: 'Bearer ' + parts.join('.') } })
    expect(response.status).toBe(401)
  })
  it('campo busca todas las farmacias por nombre sin obtener el GPS maestro', async () => {
    const result = await rpc(clients.fieldB, 'commercial_search_pharmacies', { search_name: 'ENSAYO', page_offset: 0 })
    const found = result.find((p: { id: string }) => p.id === fixture.seed_pharmacy.id)
    expect(Boolean(found)).toBe(true)
    expect(found).not.toHaveProperty('latitude')
    expect(found).toHaveProperty('address')
    expect(await count(clients.fieldA!, 'commercial_pharmacies')).toBe(0)
  })
  it('campo y supervisor no administran catálogos; admin sí', async () => {
    for (const client of [clients.fieldA!, clients.supervisor!]) {
      const result = await client.rpc('commercial_save_catalogue', { kind: 'activities', item_id: randomUUID(), item: { name: 'ENSAYO denegado', active: true } })
      expect(result.error?.code).toBe('42501')
    }
    const catalogue = await rpc(clients.admin, 'commercial_catalogue')
    expect(catalogue.products.length).toBeGreaterThanOrEqual(2)
    expect(catalogue.activities.length).toBeGreaterThanOrEqual(2)
  })
  it('sin GPS, confirmación o producto/actividad, el backend rechaza sin guardar', async () => {
    for (const value of [submission({ gps: null as never }), submission({ gps: { ...submission().gps, confirmed_at: null } }), submission({ reviews: [] })]) {
      const result = await clients.fieldA!.rpc('commercial_submit_visit', { submission: value })
      expect(result.error?.code).toBe('22023')
      expect(await count(clients.admin!, 'commercial_visits', 'id', value.visit_id)).toBe(0)
    }
  })
  it('guarda una visita real con dos sabores, varias actividades y observación', async () => {
    const value = submission({ reviews: [
      { product_id: fixture.catalogues.productA, proposal: null, availability: 'disponible' },
      { product_id: fixture.catalogues.productB, proposal: null, availability: 'agotado' }], activity_ids: [fixture.catalogues.activityA, fixture.catalogues.activityB],
      observation: { category_id: fixture.catalogues.category, comment: 'ENSAYO · Observación ficticia recibida por Supabase real.' } })
    value.gps.captured_at = new Date(Date.now() - 30000).toISOString()
    value.recorded_at = new Date(Date.now() - 15000).toISOString()
    expect(await rpc(clients.fieldA, 'commercial_submit_visit', { submission: value })).toBe(value.visit_id)
    state.first_visit = value.visit_id
    const result = await clients.fieldA!.from('commercial_visits').select('recorded_at,captured_at,received_at').eq('id', value.visit_id).single()
    expect(result.error?.code ?? null).toBeNull()
    expect(Date.parse(result.data!.received_at)).toBeGreaterThan(Date.parse(result.data!.recorded_at))
    expect(Date.parse(result.data!.recorded_at)).toBeGreaterThan(Date.parse(result.data!.captured_at))
    expect(await count(clients.fieldA!, 'commercial_reviews', 'visit_id', value.visit_id)).toBe(2)
    expect(await count(clients.fieldA!, 'commercial_visit_activities', 'visit_id', value.visit_id)).toBe(2)
  })
  it('repetir el mismo envío es idempotente y otra visita del día no mueve el maestro', async () => {
    const value = submission()
    value.gps = { ...value.gps, latitude: -2.18, longitude: -79.48, accuracy: 51 }
    const result = await Promise.all([rpc(clients.fieldA, 'commercial_submit_visit', { submission: value }), rpc(clients.fieldA, 'commercial_submit_visit', { submission: value })])
    expect(result).toEqual([value.visit_id, value.visit_id])
    expect(await count(clients.admin!, 'commercial_visits', 'id', value.visit_id)).toBe(1)
    const otherPayload = await clients.fieldA!.rpc('commercial_submit_visit', { submission: { ...value, activity_ids: [fixture.catalogues.activityA] } })
    expect(otherPayload.error?.code).toBe('23505')
    const master = await clients.supervisor!.from('commercial_pharmacies').select('latitude,longitude').eq('id', value.pharmacy_id).single()
    expect(master.data).toEqual({ latitude: fixture.seed_pharmacy.initial_location.latitude, longitude: fixture.seed_pharmacy.initial_location.longitude })
    state.repeat_visit = value.visit_id
  })
  it('las farmacias cercanas se crean independientes y la ficha sin GPS conserva su vacío', async () => {
    for (const noGps of [false, true]) {
      const pharmacy = { ...fixture.seed_pharmacy, id: randomUUID(), name: 'ENSAYO · Farmacia cercana independiente', initial_location: noGps ? null : { ...fixture.seed_pharmacy.initial_location, latitude: -0.180001 } }
      expect(await rpc(clients.fieldB, 'commercial_create_pharmacy', { pharmacy })).toBe(pharmacy.id)
      const value = submission({ pharmacy_id: pharmacy.id, activity_ids: [fixture.catalogues.activityA], reviews: [] })
      await rpc(clients.fieldB, 'commercial_submit_visit', { submission: value })
      const row = await clients.admin!.from('commercial_pharmacies').select('latitude').eq('id', pharmacy.id).single()
      expect(row.data?.latitude).toBe(noGps ? null : -0.180001)
    }
  })
  it('productos no revisados no se sobrescriben y Otro no entra en catálogo', async () => {
    const before = await count(clients.admin!, 'commercial_products')
    const value = submission({ reviews: [{ product_id: null, proposal: { name: 'ENSAYO · Producto propuesto', variant: 'Otro sabor ficticio', presentation: '' }, availability: 'no_comercializa' }] })
    await rpc(clients.fieldA, 'commercial_submit_visit', { submission: value })
    expect(await count(clients.admin!, 'commercial_products')).toBe(before)
    expect(await count(clients.admin!, 'commercial_reviews', 'visit_id', value.visit_id)).toBe(1)
    const earlier = await clients.fieldA!.from('commercial_reviews').select('availability').eq('visit_id', state.first_visit).eq('product_id', fixture.catalogues.productB)
    expect(earlier.data).toEqual([{ availability: 'agotado' }])
  })
  it('RLS impide visitas y revisiones ajenas, edición maestra y lectura de auditoría privada', async () => {
    expect(await count(clients.fieldB!, 'commercial_visits', 'id', state.first_visit)).toBe(0)
    expect(await count(clients.fieldB!, 'commercial_reviews', 'visit_id', state.first_visit)).toBe(0)
    const replay = await clients.fieldB!.rpc('commercial_submit_visit', { submission: submission({ visit_id: state.first_visit }) })
    expect(replay.error?.code).toBe('42501')
    const update = await clients.fieldA!.from('commercial_pharmacies').update({ latitude: 0 }).eq('id', fixture.seed_pharmacy.id)
    expect(update.error?.code).toBe('42501')
    const privateQuery = await clients.fieldA!.schema('private').from('commercial_audit').select('*')
    expect(Boolean(privateQuery.error)).toBe(true)
    const history = await rpc(clients.fieldB, 'commercial_own_history', { page_offset: 0 })
    expect(history.some((v: { id: string }) => v.id === state.first_visit)).toBe(false)
  })
  it('supervisor y admin tienen lectura nacional comercial sin asignaciones territoriales', async () => {
    for (const role of ['supervisor', 'admin']) {
      expect(await count(clients[role]!, 'commercial_pharmacies')).toBeGreaterThanOrEqual(3)
      expect(await count(clients[role]!, 'commercial_visits')).toBeGreaterThanOrEqual(5)
      const denied = await clients[role]!.rpc('commercial_submit_visit', { submission: submission() })
      expect(denied.error?.code).toBe('42501')
    }
  })
  it('sube y confirma un archivo en Storage real, manteniendo el bucket privado', async () => {
    const manifest = photo(), value = submission({ photos: [manifest] })
    await rpc(clients.fieldA, 'commercial_submit_visit', { submission: value })
    expect(await rpc(clients.fieldA, 'commercial_visit_acknowledged', { visit_id: value.visit_id })).toBe(false)
    const path = `${fixture.users.fieldA.id}/${value.visit_id}/${manifest.id}.png`
    const upload = await clients.fieldA!.storage.from('mapeo-commercial').upload(path, png(), { contentType: 'image/png', upsert: false })
    expect(upload.error?.message ?? null).toBeNull()
    await rpc(clients.fieldA, 'commercial_finish_photo', { photo_id: manifest.id })
    expect(await rpc(clients.fieldA, 'commercial_visit_acknowledged', { visit_id: value.visit_id })).toBe(true)
    state.photo_id = manifest.id; state.photo_path = path; state.photo_visit = value.visit_id
    const signed = await clients.fieldA!.storage.from('mapeo-commercial').createSignedUrl(path, 60)
    expect(Boolean(signed.data?.signedUrl)).toBe(true)
    const response = await fetch(signed.data!.signedUrl)
    expect(response.status).toBe(200)
    expect(createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex')).toBe(manifest.sha256)
  })
  it('foto ajena y endpoint público no entregan el archivo privado', async () => {
    const path = state.photo_path!
    const peer = await clients.fieldB!.storage.from('mapeo-commercial').download(path)
    expect(Boolean(peer.error)).toBe(true)
    const signing = await clients.fieldB!.storage.from('mapeo-commercial').createSignedUrl(path, 60)
    expect(Boolean(signing.error)).toBe(true)
    const rpcPath = await clients.fieldB!.rpc('commercial_photo_path', { photo_id: state.photo_id })
    expect(rpcPath.error?.code).toBe('42501')
    const response = await fetch(lab.origin + '/storage/v1/object/public/mapeo-commercial/' + path, { headers: { apikey: lab.secrets.anon_key } })
    expect(response.ok).toBe(false)
    for (const role of ['supervisor', 'admin']) {
      const office = await clients[role]!.storage.from('mapeo-commercial').download(path)
      expect(office.error?.message ?? null).toBeNull()
    }
  })
  it('Storage rechaza formatos no aprobados y objetos sin reserva propia', async () => {
    const bad = await clients.fieldA!.storage.from('mapeo-commercial').upload(`${fixture.users.fieldA.id}/${randomUUID()}/x.txt`, new Blob(['test'], { type: 'text/plain' }), { contentType: 'text/plain' })
    expect(Boolean(bad.error)).toBe(true)
    const unreserved = await clients.fieldA!.storage.from('mapeo-commercial').upload(`${fixture.users.fieldA.id}/${randomUUID()}/${randomUUID()}.png`, png(), { contentType: 'image/png' })
    expect(Boolean(unreserved.error)).toBe(true)
  })
  it('URL firmada deja de autorizar al vencer su plazo', async () => {
    const signed = await clients.fieldA!.storage.from('mapeo-commercial').createSignedUrl(state.photo_path!, 1)
    expect(Boolean(signed.data?.signedUrl)).toBe(true)
    await pause(2200)
    const expired = await fetch(signed.data!.signedUrl, { cache: 'no-store' })
    expect(expired.ok).toBe(false)
  })
  it('una respuesta perdida después del acuse conserva la idempotencia al reenviar visita y foto', async () => {
    const session = await clients.fieldA!.auth.getSession()
    let loseOnce = true
    const client = createClient(lab.origin, lab.secrets.anon_key, { ...options, global: { fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
      const result = await fetch(input, init)
      if (loseOnce && String(input).endsWith('/rpc/commercial_visit_acknowledged')) { loseOnce = false; await result.arrayBuffer(); throw Error('ENSAYO · acuse de red perdido') }
      return result
    } } })
    await client.auth.setSession({ access_token: session.data.session!.access_token, refresh_token: session.data.session!.refresh_token })
    const manifest = photo(), value = submission({ photos: [manifest] })
    const local = [{ ...manifest, blob: new Blob([png()], { type: 'image/png' }) }]
    const repository = createCommercialRepository(client)
    await expect(repository.submit(fixture.users.fieldA.id, value, local)).rejects.toThrow()
    expect(await count(clients.admin!, 'commercial_visits', 'id', value.visit_id)).toBe(1)
    expect(await repository.submit(fixture.users.fieldA.id, value, local)).toBe(value.visit_id)
    expect(await count(clients.admin!, 'commercial_visits', 'id', value.visit_id)).toBe(1)
    state.ambiguous_retry_visit = value.visit_id
  })
  it('revocación de acceso bloquea el JWT existente en PostgREST y Storage', async () => {
    const manifest = photo(), value = submission({ photos: [manifest] })
    await rpc(clients.fieldB, 'commercial_submit_visit', { submission: value })
    const path = `${fixture.users.fieldB.id}/${value.visit_id}/${manifest.id}.png`
    const upload = await clients.fieldB!.storage.from('mapeo-commercial').upload(path, png(), { contentType: 'image/png' })
    expect(upload.error?.message ?? null).toBeNull()
    await rpc(clients.fieldB, 'commercial_finish_photo', { photo_id: manifest.id })
    expect((await clients.fieldB!.storage.from('mapeo-commercial').download(path)).error).toBeNull()
    maintenance(`UPDATE private.user_access SET active=false WHERE user_id='${fixture.users.fieldB.id}';`)
    try {
      const access = await rpc(clients.fieldB, 'my_access')
      expect(access.status).toBe('denied')
      const search = await clients.fieldB!.rpc('commercial_search_pharmacies', { search_name: 'ENSAYO', page_offset: 0 })
      expect(search.error?.code).toBe('42501')
      expect(await count(clients.fieldB!, 'commercial_visits')).toBe(0)
      expect(Boolean((await clients.fieldB!.storage.from('mapeo-commercial').download(path)).error)).toBe(true)
      expect(Boolean((await clients.fieldB!.storage.from('mapeo-commercial').createSignedUrl(path, 60)).error)).toBe(true)
    } finally {
      maintenance(`UPDATE private.user_access SET active=true WHERE user_id='${fixture.users.fieldB.id}';`)
      await pause(1200)
    }
  })
})
