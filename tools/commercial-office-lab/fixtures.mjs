/* global console, process */
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { randomBytes, randomUUID } from 'node:crypto'
import { lab, runtime, service, privateJson, maintenance, pause, login, rpc, safeError, fixtures } from './common.mjs'

const path = runtime + '/fixtures.json'
const admin = service()
const fixture = existsSync(path) ? fixtures() : { run_id: lab.run_id, users: {}, catalogues: {}, seed_pharmacy: null }
assert.equal(fixture.run_id, lab.run_id, 'No usar fixtures de otro laboratorio.')
const literal = value => "'" + String(value).replaceAll("'", "''") + "'"
for (const [key, role] of [['admin', 'admin'], ['supervisor', 'supervisor'], ['fieldA', 'field'], ['fieldB', 'field']]) {
  const email = `${key.toLowerCase()}-${lab.run_id}@example.invalid`
  if (fixture.users[key]) {
    const existing = await admin.auth.admin.getUserById(fixture.users[key].id)
    assert.equal(existing.data.user?.email, email, 'Cuenta del fixture no coincide con este laboratorio.')
    continue
  }
  const created = await admin.auth.admin.createUser({ email, password: randomBytes(24).toString('hex'), email_confirm: true })
  if (created.error) throw safeError(created.error)
  assert.match(created.data.user.id, /^[a-f0-9-]{36}$/)
  const id = created.data.user.id
  fixture.users[key] = { id, email, role }
  privateJson(path, fixture)
  maintenance(`UPDATE public.profiles SET full_name=${literal('ENSAYO ' + key)} WHERE id=${literal(id)};
  UPDATE private.user_access SET active=true,role_code=${literal(role)},scope_mode=${literal(role === 'admin' ? 'global' : 'zones')} WHERE user_id=${literal(id)};`)
}
await pause(1200)
const adminSession = await login('admin')
for (const [key, kind, item] of [
  ['chain', 'chains', { name: 'ENSAYO · Cadena laboratorio', active: true }],
  ['productA', 'products', { name: 'ENSAYO · Producto A', variant: 'Sabor naranja de prueba', presentation: 'Presentación ficticia', active: true }],
  ['productB', 'products', { name: 'ENSAYO · Producto A', variant: 'Sabor limón de prueba', presentation: 'Presentación ficticia', active: true }],
  ['activityA', 'activities', { name: 'ENSAYO · Demostración ficticia', active: true }],
  ['activityB', 'activities', { name: 'ENSAYO · Exhibición ficticia', active: true }],
  ['category', 'categories', { name: 'ENSAYO · Observación ficticia', active: true }],
]) {
  if (fixture.catalogues[key]) continue
  const id = randomUUID()
  await rpc(adminSession, 'commercial_save_catalogue', { kind, item_id: id, item })
  fixture.catalogues[key] = id
  privateJson(path, fixture)
}
const field = await login('fieldA'), now = new Date().toISOString()
const pharmacy = { id: randomUUID(), name: 'ENSAYO · Farmacia matriz', province: 'Pichincha', city: 'Quito', address: 'Referencia ficticia del laboratorio, no es un establecimiento real',
  chain_kind: 'catalogue', chain_id: fixture.catalogues.chain, chain_proposal: '',
  initial_location: { latitude: -0.18, longitude: -78.48, accuracy: 8, captured_at: now, confirmed_at: now } }
if (!fixture.seed_pharmacy) {
  await rpc(field, 'commercial_create_pharmacy', { pharmacy })
  fixture.seed_pharmacy = pharmacy
}
fixture.created_at = new Date().toISOString()
privateJson(path, fixture)
console.log(JSON.stringify({ created_fictional_accounts: Object.keys(fixture.users).length, catalogue_items: Object.keys(fixture.catalogues).length, seed_pharmacies: 1, public_credentials: false }))
process.exitCode = 0
