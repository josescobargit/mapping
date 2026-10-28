/* global process, console, fetch, AbortSignal, URL, Buffer, setTimeout */
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { randomUUID, randomBytes } from 'node:crypto'
import { api, localKeys, verifyLocal, sql, literal } from '../scripts/local-db.mjs'

if (process.env.MAPEO_M01_ALLOW_FIXTURES !== 'LOCAL_DESECHABLE_AUTORIZADO') throw new Error('Se requiere autorización de fixtures locales.')
verifyLocal()
const keys = localKeys()
const names = ['global', 'global_b', 'zonal', 'sup_a', 'sup_b', 'field_a', 'field_b', 'field_c', 'inactive', 'unprovisioned']
const people = new Map()
const created = []
const fixtureZones = [randomUUID(), randomUUID()]
const fixtureCities = [randomUUID(), randomUUID()]
const results = []
const pause = () => new Promise(resolve => setTimeout(resolve, 1200))
function passed(name) { results.push(name); console.log(`OK: ${name}`) }
async function call(path, { method = 'GET', body, token = keys.service, key = keys.public, expected } = {}) {
  const response = await fetch(new URL(path, api), { method, redirect: 'error',
    headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(20000) })
  const text = await response.text()
  const data = text ? JSON.parse(text) : null
  if (expected !== undefined && response.status !== expected) throw new Error(`HTTP inesperado en ${path.split('?')[0]}: ${response.status}, código ${data?.code || data?.error_code || 'sin código'}`)
  return { status: response.status, data }
}
async function session(name) {
  const person = people.get(name)
  // El proveedor de password permanece deshabilitado en infraestructura.
  // Auth Admin genera enlace en memoria; /verify emite sesión real sin enviar correo.
  const link = await call('/auth/v1/admin/generate_link', { method: 'POST', body: { type: 'magiclink', email: person.email }, expected: 200 })
  const hash = link.data.hashed_token || link.data.properties?.hashed_token
  if (!hash) throw new Error('Auth Admin no devolvió hash de verificación.')
  const verified = await call('/auth/v1/verify', { method: 'POST', token: keys.public, body: { token_hash: hash, type: 'magiclink' }, expected: 200 })
  if (!verified.data.access_token) throw new Error('Auth no emitió sesión.')
  person.token = verified.data.access_token
  const registered = await call('/rest/v1/rpc/start_session',{method:'POST',token:person.token,body:{}})
  const enabled = sql(`SELECT active FROM private.user_access WHERE user_id=${literal(person.id)};`).trim()==='t'
  assert.equal(registered.status,enabled?204:403)
  const claims = JSON.parse(Buffer.from(person.token.split('.')[1], 'base64url').toString('utf8'))
  person.claims = Object.fromEntries(['sub','role','session_id','iat','exp','is_anonymous'].filter(k => claims[k] !== undefined).map(k => [k, claims[k]]))
}
async function rpc(name, functionName, body, expected = 204) {
  return call(`/rest/v1/rpc/${functionName}`, { method: 'POST', token: people.get(name).token, body, expected })
}
async function profiles(name) {
  return (await call('/rest/v1/profiles?select=id', { token: people.get(name).token, expected: 200 })).data.map(row => row.id).sort()
}
function accessBody(name, role = 'field', scope = 'zones', enabled = true, zones = [fixtureZones[0]]) {
  return { target_user: people.get(name).id, new_role: role, new_scope: scope, enabled, zone_ids: zones, reason: 'M01 prueba sintética aislada' }
}
async function cleanup() {
  if (!created.length) return
  const ids = `ARRAY[${created.map(literal).join(',')}]::uuid[]`
  const zones = `ARRAY[${fixtureZones.map(literal).join(',')}]::uuid[]`
  const cities = `ARRAY[${fixtureCities.map(literal).join(',')}]::uuid[]`
  // Sólo fixtures del runner. Mantenimiento de limpieza no es API de producto.
  sql(`BEGIN; SET LOCAL request.jwt.claims='{}';
    DELETE FROM private.supervisor_workers WHERE supervisor_id=ANY(${ids}) OR worker_id=ANY(${ids});
    DELETE FROM private.user_zones WHERE user_id=ANY(${ids});
    DELETE FROM private.user_access WHERE user_id=ANY(${ids});
    DELETE FROM private.audit_events WHERE actor_id=ANY(${ids});
    DELETE FROM public.profiles WHERE id=ANY(${ids});
    DELETE FROM public.zones WHERE id=ANY(${zones}); DELETE FROM public.cities WHERE id=ANY(${cities});
    DELETE FROM private.audit_events WHERE entity_id=ANY(${ids}::text[]) OR entity_id=ANY(${zones}::text[]) OR entity_id=ANY(${cities}::text[])
     OR (entity_name='user_zones' AND changes->'before'->>'user_id'=ANY(${ids}::text[]))
     OR (entity_name='user_zones' AND changes->'after'->>'user_id'=ANY(${ids}::text[]))
     OR (entity_name='supervisor_workers' AND (changes->'before'->>'worker_id'=ANY(${ids}::text[]) OR changes->'after'->>'worker_id'=ANY(${ids}::text[])));
    COMMIT;`)
  for (const id of created) await call(`/auth/v1/admin/users/${id}`, { method: 'DELETE', expected: 200 })
  assert.equal(sql('SELECT count(*) FROM auth.users; SELECT count(*) FROM public.profiles; SELECT count(*) FROM private.user_access; SELECT count(*) FROM public.cities; SELECT count(*) FROM public.zones; SELECT count(*) FROM private.supervisor_workers; SELECT count(*) FROM auth.sessions; SELECT count(*) FROM private.user_zones;').trim(), '0\n0\n0\n0\n0\n0\n0\n0')
}

// Ningún fixture sobre datos existentes. Histórico del catálogo/migraciones se conserva.
assert.equal(sql("SELECT (SELECT count(*) FROM auth.users)=0 AND (SELECT count(*) FROM public.profiles)=0 AND (SELECT count(*) FROM public.cities)=0 AND (SELECT count(*) FROM public.zones)=0;").trim(), 't', 'Se requiere instancia sin usuarios ni territorio de negocio')
assert.equal(sql("SELECT count(*)>=2 FROM private.schema_migrations;").trim(), 't')
let failure
try {
  const suffix = randomUUID()
  for (const name of names) {
    const email = `m01-${name}-${suffix}@example.invalid`
    const response = await call('/auth/v1/admin/users', { method: 'POST', body: { email, password: randomBytes(32).toString('base64url'), email_confirm: true, user_metadata: { role: 'admin', scope_mode: 'global', active: true, full_name: 'No copiar metadata' } }, expected: 200 })
    const id = response.data.id
    assert.match(id, /^[0-9a-f-]{36}$/i)
    created.push(id); people.set(name, { id, email })
    await session(name)
    assert.deepEqual(await profiles(name), [])
  }
  passed('10 identidades Auth reales: bootstrap inactivo y metadata sin privilegios')
  const fixtures = names.map(name => ({ name, id: people.get(name).id, claims: people.get(name).claims }))
  const template = readFileSync(new URL('./identity_scope.sql', import.meta.url), 'utf8')
  const output = sql(template.replace('__FIXTURES_JSON__', JSON.stringify(fixtures).replaceAll("'", "''")))
  assert.match(output, /M01 SQL assertions passed/)
  passed('Suite SQL: constraints, grants, RLS, tokens, ámbito y auditoría; rollback de fixtures')

  // Datos sintéticos confirmados sólo para probar la Data API con firmas JWT reales.
  sql(`BEGIN; INSERT INTO public.cities(id,code,name) VALUES (${literal(fixtureCities[0])},'API_A','Ciudad ficticia A'),(${literal(fixtureCities[1])},'API_B','Ciudad ficticia B');
    INSERT INTO public.zones(id,city_id,code,name) VALUES (${literal(fixtureZones[0])},${literal(fixtureCities[0])},'A','Zona ficticia A'),(${literal(fixtureZones[1])},${literal(fixtureCities[1])},'B','Zona ficticia B');
    UPDATE private.user_access SET role_code='admin',active=true,scope_mode='global' WHERE user_id IN (${literal(people.get('global').id)},${literal(people.get('global_b').id)}); COMMIT;`)
  await pause(); await session('global'); await session('global_b')
  for (const [name, role, zone] of [['zonal','admin',0],['sup_a','supervisor',0],['sup_b','supervisor',1],['field_a','field',0],['field_b','field',1],['field_c','field',0]]) {
    await rpc('global','admin_set_user_access',accessBody(name,role,'zones',true,[fixtureZones[zone]]))
  }
  const linkA = (await rpc('global','admin_assign_supervisor',{ supervisor:people.get('sup_a').id,worker:people.get('field_a').id,reason:'Equipo sintético A' },200)).data
  await rpc('global','admin_assign_supervisor',{ supervisor:people.get('sup_b').id,worker:people.get('field_b').id,reason:'Equipo sintético B' },200)
  await pause()
  for (const name of ['zonal','sup_a','sup_b','field_a','field_b','field_c']) await session(name)
  const expected = { global:names, global_b:names, zonal:['zonal','sup_a','field_a','field_c'], sup_a:['sup_a','field_a'],sup_b:['sup_b','field_b'],field_a:['field_a'],field_b:['field_b'],field_c:['field_c'],inactive:[],unprovisioned:[] }
  for (const name of names) assert.deepEqual(await profiles(name), expected[name].map(n=>people.get(n).id).sort(), `RLS perfil ${name}`)
  passed('JWT/Data API: perfiles globales, zonales, equipos explícitos y trabajadores aislados')
  for (const name of ['zonal','sup_a','sup_b','field_a','field_b','field_c']) {
    const zones = (await call('/rest/v1/zones?select=id',{token:people.get(name).token,expected:200})).data
    assert.deepEqual(zones.map(row=>row.id),[fixtureZones[['sup_b','field_b'].includes(name)?1:0]])
    await rpc(name,'admin_set_user_access',accessBody(name,'admin','global',true,[]),403)
    await rpc(name,'admin_assign_supervisor',{supervisor:people.get('sup_a').id,worker:people.get('field_c').id,reason:'Intento no autorizado'},403)
    await rpc(name,'admin_revoke_supervision',{link_id:linkA,reason:'Intento no autorizado'},403)
    await call(`/rest/v1/profiles?id=eq.${people.get(name).id}`,{method:'PATCH',token:people.get(name).token,body:{full_name:'Escalamiento'},expected:403})
  }
  passed('Zonas aisladas; zonal/supervisores/campo no administran ni escriben directamente')
  await call('/rest/v1/rpc/admin_set_user_access',{method:'POST',token:keys.public,body:accessBody('field_a'),expected:401})
  await call('/rest/v1/profiles?select=id',{token:keys.public,expected:401})
  await call('/auth/v1/user',{method:'PUT',token:people.get('field_c').token,body:{data:{role:'admin',scope_mode:'global',active:true}},expected:200})
  await session('field_c')
  const own = await rpc('field_c','my_access',{},200)
  assert.equal(own.data.role,'field')
  await rpc('field_c','admin_set_user_access',accessBody('field_c','admin','global',true,[]),403)
  await call('/rest/v1/rpc/admin_set_user_access',{method:'POST',body:accessBody('field_a'),expected:403})
  passed('Anon denegado y metadata Auth editable no eleva privilegios')
  await rpc('global','admin_assign_supervisor',{supervisor:people.get('sup_b').id,worker:people.get('field_c').id,reason:'Cruce prohibido'},400)
  await rpc('global','admin_assign_supervisor',{supervisor:people.get('sup_a').id,worker:people.get('field_a').id,reason:'Duplicado prohibido'},409)
  await rpc('global','admin_set_user_access',accessBody('field_c','field','global',true,[]),400)
  await rpc('global','admin_set_user_access',{...accessBody('field_c'),reason:''},400)
  passed('RPC global valida roles, cardinalidad, territorio y motivo')
  await rpc('global','admin_revoke_supervision',{link_id:linkA,reason:'Retirada sintética de supervisión'})
  assert.deepEqual(await profiles('sup_a'),[people.get('sup_a').id])
  await rpc('global','admin_assign_supervisor',{supervisor:people.get('sup_a').id,worker:people.get('field_a').id,reason:'Asignación sintética restaurada'},200)
  await rpc('global','admin_set_user_access',accessBody('field_a','field','zones',true,[fixtureZones[1]]))
  assert.deepEqual(await profiles('sup_a'),[people.get('sup_a').id])
  assert.equal(sql(`SELECT count(*) FROM private.supervisor_workers WHERE worker_id=${literal(people.get('field_a').id)} AND revoked_at IS NULL;`).trim(),'0')
  passed('Revocar vínculo o cambiar territorio retira acceso inmediatamente y conserva historial')
  const oldToken = people.get('field_c').token
  await rpc('global','admin_set_user_access',accessBody('field_c','field','zones',false))
  assert.deepEqual(await profiles('field_c'),[])
  await rpc('global','admin_set_user_access',accessBody('field_c'))
  assert.deepEqual((await call('/rest/v1/profiles?select=id',{token:oldToken,expected:200})).data,[])
  await pause(); await session('field_c'); assert.equal((await profiles('field_c')).length,1)
  await call('/auth/v1/logout?scope=local',{method:'POST',token:people.get('field_c').token,expected:204})
  assert.deepEqual(await profiles('field_c'),[])
  passed('Desactivación, reactivación y logout real invalidan acceso con tokens anteriores')
  // Dos globales intentan desactivar al otro: sólo uno puede quedar activo.
  const race = await Promise.all([
    call('/rest/v1/rpc/admin_set_user_access',{method:'POST',token:people.get('global').token,body:accessBody('global_b','admin','global',false,[])}),
    call('/rest/v1/rpc/admin_set_user_access',{method:'POST',token:people.get('global_b').token,body:accessBody('global','admin','global',false,[])})
  ])
  assert.equal(race.filter(r=>r.status===204).length,1)
  assert.equal(race.filter(r=>r.status===403).length,1)
  assert.equal(sql("SELECT count(*) FROM private.user_access WHERE role_code='admin' AND scope_mode='global' AND active;").trim(),'1')
  const winner = (await profiles('global')).length ? 'global':'global_b'
  await rpc(winner,'admin_set_user_access',accessBody(winner,'admin','global',false,[]),400)
  assert.equal(sql("SELECT count(*) FROM private.user_access WHERE role_code='admin' AND scope_mode='global' AND active;").trim(),'1')
  passed('Concurrencia: sólo una desactivación gana y no se elimina el último global')
  assert.equal(sql("SELECT count(*)>0 FROM private.audit_events WHERE actor_id IS NOT NULL AND reason IS NOT NULL AND entity_name='supervisor_workers';").trim(),'t')
  passed('Mutaciones administrativas auditadas con actor y motivo')
} catch (error) {
  failure = error
  console.error(error.message)
} finally {
  try { await cleanup(); passed('Limpieza: cero usuarios Auth, perfiles, accesos, ciudades, zonas y equipos de prueba') }
  catch { failure ||= new Error('Limpieza incompleta'); console.error('Limpieza incompleta: revisar el entorno local antes de continuar.') }
}
writeFileSync(new URL('../../docs/fase-2/M01_RESULTADOS.json',import.meta.url),JSON.stringify({verified_at:new Date().toISOString(),passed:!failure,groups:results,tests_scope:'SQL + JWT reales por Data API; sin usuarios reales',failure:failure?.message},null,2)+'\n')
if (failure) process.exitCode=1
