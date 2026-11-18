/* global console, Buffer */
import assert from 'node:assert/strict'
import { randomUUID, createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { fixtures, lab, login, rpc, runtime, privateJson, maintenance } from './common.mjs'

const path = runtime + '/office-fixtures.json', base = fixtures()
const state = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : { run_id: lab.run_id, pharmacies: [], visits: [], special: {} }
assert.equal(state.run_id, lab.run_id)
const clients = { fieldA: await login('fieldA'), fieldB: await login('fieldB') }
maintenance(`UPDATE public.profiles SET full_name=CASE id WHEN '${base.users.fieldA.id}' THEN 'ENSAYO · Ana Ríos' WHEN '${base.users.fieldB.id}' THEN 'ENSAYO · Luis Mora' WHEN '${base.users.admin.id}' THEN 'ENSAYO · Administración' ELSE 'ENSAYO · Supervisión' END WHERE id IN ('${Object.values(base.users).map(user => user.id).join("','")}');`)
const places = [
  ['La Alameda', 'Pichincha', 'Quito', -.210, -78.50], ['San Blas', 'Pichincha', 'Quito', -.210001, -78.500001],
  ['El Batán', 'Pichincha', 'Quito', -.175, -78.474], ['Malecón', 'Guayas', 'Guayaquil', -2.196, -79.885],
  ['Urdesa', 'Guayas', 'Guayaquil', -2.164, -79.913], ['Las Orquídeas', 'Guayas', 'Guayaquil', -2.08, -79.908],
  ['El Vado', 'Azuay', 'Cuenca', -2.90, -79.008], ['Yanuncay', 'Azuay', 'Cuenca', -2.914, -79.014],
  ['La Catedral', 'Loja', 'Loja', -3.994, -79.204], ['La Merced', 'Tungurahua', 'Ambato', -1.241, -78.619],
  ['Montalvo', 'Tungurahua', 'Ambato', -1.25, -78.62], ['El Prado', 'Chimborazo', 'Riobamba', -1.66, -78.654],
  ['Río Verde', 'Esmeraldas', 'Esmeraldas', .96, -79.65], ['La Aurora', 'Santo Domingo de los Tsáchilas', 'Santo Domingo', -.25, -79.17],
  ['Las Palmas', 'El Oro', 'Machala', -3.258, -79.959], ['Nueva Esperanza', 'Manabí', 'Portoviejo', -1.054, -80.454],
  ['Plaza Grande', 'Imbabura', 'Ibarra', .35, -78.12], ['San Miguel', 'Carchi', 'Tulcán', .812, -77.718],
  ['Tena Centro', 'Napo', 'Tena', -.993, -77.813], ['El Puyo', 'Pastaza', 'Puyo', -1.492, -78.004],
  ['Puerto Ayora', 'Galápagos', 'Puerto Ayora', -.743, -90.313], ['Puerto Baquerizo', 'Galápagos', 'Puerto Baquerizo Moreno', -.90, -89.61],
  ['Sin ubicación', 'Azuay', 'Cuenca', null, null], ['Solo ficha', 'Zamora Chinchipe', 'Zamora', null, null],
  ['Grafía territorial', 'pichincha', 'quito', -.22, -78.52],
]
const image = readFileSync(runtime + '/evidence-test.png')
const hash = createHash('sha256').update(image).digest('hex')
const stamp = day => `2026-11-${String(day).padStart(2, '0')}T14:00:00.000Z`
const gps = (lat, lon, day) => ({ latitude: lat ?? -2.90, longitude: lon ?? -79.01, accuracy: 12, captured_at: stamp(day), confirmed_at: stamp(day) })
async function visit(index, key, day, reviews = [], photos = false, actor = index % 2 ? 'fieldB' : 'fieldA') {
  const existing = state.visits.find(value => value.key === key)
  if (existing) return existing
  const pharmacy = state.pharmacies[index], id = randomUUID()
  const manifest = photos ? [{ id: randomUUID(), mime: 'image/png', bytes: image.length, sha256: hash }] : []
  const value = { visit_id: id, pharmacy_id: pharmacy.id, new_pharmacy: null, gps: gps(pharmacy.latitude, pharmacy.longitude, day), recorded_at: stamp(day),
    reviews: reviews.map(([product_id, availability]) => ({ product_id, availability, proposal: null })),
    activity_ids: [base.catalogues.activityA, ...(photos ? [base.catalogues.activityB] : [])],
    observation: { category_id: base.catalogues.category, comment: photos ? 'ENSAYO · Fotografía sintética. Se realizó demostración y se revisaron variantes; no se registran ventas ni inventario.' : 'ENSAYO · Visita ficticia de validación comercial.' }, photos: manifest }
  await rpc(clients[actor], 'commercial_submit_visit', { submission: value })
  for (const photo of manifest) {
    const object = `${base.users[actor].id}/${id}/${photo.id}.png`
    const upload = await clients[actor].storage.from('mapeo-commercial').upload(object, Buffer.from(image), { contentType: 'image/png', upsert: false })
    assert.equal(upload.error, null)
    await rpc(clients[actor], 'commercial_finish_photo', { photo_id: photo.id })
  }
  const saved = { key, id, pharmacy_id: pharmacy.id, actor, recorded_at: value.recorded_at, reviews: value.reviews, photos: manifest }
  state.visits.push(saved); privateJson(path, state)
  return saved
}
for (let index = 0; index < places.length; index++) {
  const [name, province, city, latitude, longitude] = places[index]
  if (!state.pharmacies[index]) {
    const actor = index % 2 ? 'fieldB' : 'fieldA'
    const pharmacy = { id: randomUUID(), name: `ENSAYO · Farmacia ${name}`, province, city, address: `Referencia ficticia de ensayo en ${city}; no identifica un establecimiento real.`,
      chain_kind: index % 3 === 0 ? 'catalogue' : 'independent', chain_id: index % 3 === 0 ? base.catalogues.chain : null, chain_proposal: '',
      initial_location: latitude === null ? null : gps(latitude, longitude, 5) }
    await rpc(clients[actor], 'commercial_create_pharmacy', { pharmacy })
    state.pharmacies.push({ ...pharmacy, latitude, longitude, actor }); privateJson(path, state)
  }
  if (index === 0 || index === 23) continue
  const availability = ['disponible', 'agotado', 'no_comercializa', null][index % 4]
  await visit(index, 'primary-' + index, 7, availability ? [[base.catalogues.productA, availability]] : [])
}
const p = base.catalogues
const first = await visit(0, 'known-before', 5, [[p.productA, 'disponible'], [p.productB, 'no_comercializa']], false, 'fieldA')
const photo = await visit(0, 'latest-reviewed', 6, [[p.productA, 'agotado']], true, 'fieldA')
const activity = await visit(0, 'later-unreviewed', 8, [], false, 'fieldB')
// Late arrival of an older observation must not replace the newer verification.
await visit(0, 'older-arrived-later', 4, [[p.productA, 'disponible']], false, 'fieldB')
for (let index = 0; index < 23; index++) await visit(0, 'history-page-' + index, 1 + index % 3, [], false, index % 2 ? 'fieldA' : 'fieldB')
state.special = { pharmacy_id: state.pharmacies[0].id, near_id: state.pharmacies[1].id, unlocated_id: state.pharmacies[22].id,
  no_visits_id: state.pharmacies[23].id, first_visit: first.id, photo_visit: photo.id, photo_id: photo.photos[0].id,
  activity_visit: activity.id, product_name: 'ENSAYO · Producto A', variant: 'Sabor naranja de prueba',
  current_status: 'agotado', current_verified_at: stamp(6), master: { latitude: -.210, longitude: -78.5 } }
state.expected = { pharmacies: state.pharmacies.length + 1, visits: state.visits.length, located: state.pharmacies.filter(row => row.latitude !== null).length + 1,
  without_location: 2, provinces: new Set(state.pharmacies.map(row => row.province.trim().toLowerCase())).size,
  cities: new Set([...state.pharmacies.map(row => row.province.trim().toLowerCase() + '/' + row.city.trim().toLowerCase()), base.seed_pharmacy.province.toLowerCase() + '/' + base.seed_pharmacy.city.toLowerCase()]).size }
privateJson(path, state)
console.log(JSON.stringify({ fictitious: true, ...state.expected, photo_count: 1, reused_phase1_1_records: 0 }))
