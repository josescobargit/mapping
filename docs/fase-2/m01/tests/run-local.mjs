// ARCHIVO HISTÓRICO: ejecutar supabase/tests/run-local.mjs, no este borrador.
/* global process, fetch, console, URL, AbortSignal, Buffer */
// REVISIÓN SOLAMENTE. Ejecutar sólo tras autorizar aplicación + fixtures efímeros.
// Sin dependencias nuevas. Node >=22.12; usa Docker/psql ya presentes.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'

const names = ['global', 'zonal', 'sup_a', 'sup_b', 'field_a', 'field_b', 'field_c', 'inactive', 'unprovisioned']
const created = []
const fixtures = []
const container = process.env.MAPEO_TEST_DB_CONTAINER
const base = new URL(process.env.MAPEO_TEST_API_URL || 'http://127.0.0.1:54321')
const adminKey = process.env.MAPEO_TEST_SERVICE_KEY
const publicKey = process.env.MAPEO_TEST_PUBLIC_KEY
const literal = value => `'${String(value).replaceAll("'", "''")}'`

function docker(args, input) {
  const result = spawnSync('docker', args, { input, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 })
  if (result.error || result.status !== 0) throw new Error('Docker/psql falló; revisar destino y SQL sin publicar credenciales.')
  return result.stdout
}
function sql(text) {
  return docker(['exec', '-i', container, 'psql', '-X', '-q', '-A', '-t', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1'], text)
}
async function request(path, { method = 'POST', body, key = adminKey } = {}) {
  const result = await fetch(new URL(path, base), {
    method, redirect: 'error', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(15000),
  })
  if (!result.ok) throw new Error(`Auth local respondió HTTP ${result.status}; respuesta omitida.`)
  return result.status === 204 ? {} : result.json()
}

async function cleanup() {
  const array = `ARRAY[${created.map(literal).join(',')}]::uuid[]`
  sql(`BEGIN; DELETE FROM private.user_zones WHERE user_id=ANY(${array});
    DELETE FROM private.user_access WHERE user_id=ANY(${array});
    DELETE FROM public.profiles WHERE id=ANY(${array});
    DELETE FROM private.audit_events WHERE entity_name IN ('profiles','user_access') AND entity_id=ANY(${array}::text[]);
    COMMIT;`)
  for (const id of created) await request(`/auth/v1/admin/users/${id}`, { method: 'DELETE' })
  if (sql('SELECT count(*) FROM auth.users; SELECT count(*) FROM public.profiles;').trim() !== '0\n0') throw new Error('Revisar limpieza de identidades.')
}

// Guardas previas a cualquier escritura. No iniciar ni cambiar Docker.
if (process.env.MAPEO_M01_ALLOW_FIXTURES !== 'LOCAL_DESECHABLE_AUTORIZADO') throw new Error('Falta autorización explícita de fixtures.')
if (base.protocol !== 'http:' || base.hostname !== '127.0.0.1' || base.pathname !== '/' || base.username || base.password || base.search || base.hash) throw new Error('Sólo API HTTP de loopback explícita.')
if (!container || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]+$/.test(container) || !adminKey || !publicKey) throw new Error('Configurar contenedor y claves locales en variables de entorno, fuera de Git.')
const state = JSON.parse(docker(['inspect', container]))[0]
if (!state.State.Running || !state.Config.Image.includes('supabase/postgres')) throw new Error('Destino no es PostgreSQL Supabase en ejecución.')
const networkIds = new Set(Object.values(state.NetworkSettings.Networks).map(network => network.NetworkID))
const ids = docker(['ps', '-q']).trim().split(/\s+/).filter(Boolean)
const peers = ids.length ? JSON.parse(docker(['inspect', ...ids])) : []
let publications = 0
let apiFound = false
for (const peer of peers) {
  if (!Object.values(peer.NetworkSettings.Networks).some(network => networkIds.has(network.NetworkID))) continue
  for (const binding of Object.values(peer.NetworkSettings.Ports || {}).flat().filter(Boolean)) {
    publications++
    if (binding.HostIp !== '127.0.0.1') throw new Error('Puertos aún sin aislamiento IPv4 loopback: se rechazan fixtures.')
    if (binding.HostPort === (base.port || '80')) apiFound = true
  }
}
if (!publications || !apiFound) throw new Error('No se confirmó la publicación local de la API en la red del destino.')
const empty = sql("SELECT (count(*)=0)::text FROM auth.users; SELECT (count(*)=0)::text FROM public.profiles; SELECT (count(*)=0)::text FROM public.cities; SELECT (count(*)=0)::text FROM public.zones;").trim().split(/\s+/)
if (empty.length !== 4 || empty.some(value => value !== 'true')) throw new Error('Se requiere DB local desechable sin usuarios ni territorio.')
if (sql("SELECT to_regprocedure('public.my_access()') IS NOT NULL;").trim() !== 't') throw new Error('Aplicar y revisar M01 previamente; el runner no aplica migraciones.')

let failed = false
try {
  const suffix = randomUUID()
  for (const name of names) {
    const email = `m01-${name}-${suffix}@example.invalid`
    const password = randomBytes(36).toString('base64url')
    const user = await request('/auth/v1/admin/users', {
      body: { email, password, email_confirm: true, user_metadata: { role: 'admin', scope_mode: 'global', active: true, full_name: 'No copiar metadata' } },
    })
    if (!user.id || !/^[0-9a-f-]{36}$/i.test(user.id)) throw new Error('Auth no devolvió identidad válida.')
    created.push(user.id)
    const login = await request('/auth/v1/token?grant_type=password', { body: { email, password }, key: publicKey })
    const claims = JSON.parse(Buffer.from(login.access_token.split('.')[1], 'base64url').toString('utf8'))
    fixtures.push({ name, id: user.id, claims: {
      sub: claims.sub, role: claims.role, session_id: claims.session_id,
      iat: claims.iat, exp: claims.exp, is_anonymous: claims.is_anonymous ?? false,
    } })
    // Verificación HTTP real antes de los fixtures transaccionales: acceso denegado.
    const response = await fetch(new URL('/rest/v1/profiles?select=id', base), {
      redirect: 'error', headers: { apikey: publicKey, Authorization: `Bearer ${login.access_token}` }, signal: AbortSignal.timeout(15000),
    })
    if (!response.ok || JSON.stringify(await response.json()) !== '[]') throw new Error('Identidad recién creada no quedó aislada por la API.')
  }
  const template = readFileSync(new URL('./identity_scope.sql', import.meta.url), 'utf8')
  const encoded = JSON.stringify(fixtures).replaceAll("'", "''")
  sql(template.replace('__FIXTURES_JSON__', encoded))
  console.log('M01: aserciones SQL y denegación HTTP inicial aprobadas; fixtures SQL revertidos.')
} catch (error) {
  failed = true
  console.error(error.message)
} finally {
  // Auth no comparte transacción con SQL. Limpiar explícitamente y sin tocar terceros.
  // Si psql falla, la desconexión revierte toda su transacción antes de este bloque.
  try {
    if (created.length) {
      await cleanup()
    }
    console.log('Limpieza de identidades sintéticas finalizada.')
  } catch {
    failed = true
    console.error('Limpieza incompleta: detener aceptación y recuperar la DB desechable; no reutilizarla con datos.')
  }
}
if (failed) process.exitCode = 1
