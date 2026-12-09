/* global console, process, URL */
// Publicación en la nube (Supabase cloud). Configuración y secretos en .local/nube/ (fuera de Git).
//   node supabase/scripts/nube.mjs crear                  crea el proyecto Supabase «mapeo-campo»
//   node supabase/scripts/nube.mjs migrar                 aplica migraciones, Storage, bucket y zona inicial
//   node supabase/scripts/nube.mjs crear-admin USUARIO "Nombre"
//   node supabase/scripts/nube.mjs crear-campo USUARIO "Nombre"
//   node supabase/scripts/nube.mjs clave USUARIO
//   node supabase/scripts/nube.mjs cadenas               carga las cadenas principales de Quito
// Las contraseñas se piden por teclado y nunca se imprimen.
import { spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { container, literal, root } from './local-db.mjs'

const dir = new URL('../../.local/nube/', import.meta.url)
const file = name => new URL(name, dir)
const NAME = 'mapeo-campo', REGION = 'sa-east-1'

function save(name, text) { mkdirSync(dir, { recursive: true, mode: 0o700 }); writeFileSync(file(name), text, { mode: 0o600 }); chmodSync(file(name), 0o600) }
function load(name) { if (!existsSync(file(name))) throw Error(`Falta .local/nube/${name}. Ejecuta antes el paso anterior.`); return readFileSync(file(name), 'utf8') }
function cli(args, env = {}) {
  const r = spawnSync('npx', ['supabase', ...args], { cwd: root, encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 16 * 1024 * 1024 })
  if (r.status !== 0) throw Error(`supabase ${args[0]} ${args[1] ?? ''} falló: ${(r.stderr || r.stdout).split('\n').filter(Boolean).slice(-3).join(' ')}`)
  return r.stdout
}
function ask(question, hidden = false) {
  return new Promise(resolve => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true })
    if (hidden) rl._writeToOutput = text => { if (text.includes(question)) process.stdout.write(question) }
    rl.question(question, answer => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer) })
  })
}
async function newPassword(label = 'Contraseña') {
  if (!process.stdin.isTTY && process.env.NUBE_CLAVE) return process.env.NUBE_CLAVE
  const first = await ask(`${label} (mín. 8 caracteres): `, true)
  const second = await ask('Repite la contraseña: ', true)
  if (first !== second) throw Error('Las contraseñas no coinciden.')
  if (first.length < 8 || first.length > 72) throw Error('La contraseña debe tener entre 8 y 72 caracteres.')
  return first
}
function usernameOf(value) {
  const username = String(value ?? '').trim().toLowerCase()
  if (!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username)) throw Error('Usuario inválido: 3–40 caracteres, letras, números, punto, guion o guion bajo.')
  return username
}
function project() { return JSON.parse(load('proyecto.json')) }
// psql contra la nube usando el cliente del contenedor local; la contraseña viaja por variable de entorno.
function cloudSql(text) {
  const p = project(), url = load('pooler-url').trim()
  const m = /^postgres(?:ql)?:\/\/([^:@]+)(?::[^@]*)?@([^:/]+):(\d+)\/(\w+)/.exec(url)
  if (!m) throw Error('pooler-url inesperado')
  const r = spawnSync('docker', ['exec', '-i', '-e', 'PGPASSWORD', '-e', 'PGSSLMODE=require', container, 'psql', '-X', '-q', '-A', '-t', '-h', m[2], '-p', m[3], '-U', m[1], '-d', m[4], '-v', 'ON_ERROR_STOP=1'],
    { input: text, encoding: 'utf8', env: { ...process.env, PGPASSWORD: load('db-password') }, maxBuffer: 16 * 1024 * 1024 })
  if (r.status !== 0) throw Error(`psql en la nube (${p.ref}) falló: ${(r.stderr || '').split('\n').filter(l => /ERROR|DETAIL|CONTEXT|FATAL|could not/.test(l)).join(' ')}`)
  return r.stdout
}

const [action, rawUser, ...rest] = process.argv.slice(2)
try {
  if (action === 'crear') {
    if (existsSync(file('proyecto.json'))) throw Error('Ya existe un proyecto configurado en .local/nube/proyecto.json.')
    const orgs = JSON.parse(cli(['orgs', 'list', '-o', 'json']))
    if (!orgs.length) throw Error('Tu cuenta de Supabase no tiene organizaciones.')
    const org = orgs[0]
    let password = process.stdin.isTTY ? await ask('Contraseña para la base de datos (Enter = generar una segura): ', true) : ''
    if (!password) password = randomBytes(24).toString('base64url')
    if (password.length < 12) throw Error('Usa al menos 12 caracteres.')
    save('db-password', password)
    console.log(`Creando el proyecto «${NAME}» en ${org.name} (São Paulo)…`)
    const out = JSON.parse(cli(['projects', 'create', NAME, '--org-id', org.id, '--region', REGION, '--db-password', password, '-o', 'json']))
    save('proyecto.json', JSON.stringify({ ref: out.id ?? out.ref, org: org.id, region: REGION, name: NAME }, null, 2))
    console.log(`Proyecto creado: ${out.id ?? out.ref}. La contraseña quedó guardada en .local/nube/db-password (solo tu usuario puede leerla).`)
  } else if (action === 'migrar') {
    const p = project()
    cli(['link', '--project-ref', p.ref], { SUPABASE_DB_PASSWORD: load('db-password') })
    save('pooler-url', readFileSync(new URL('supabase/.temp/pooler-url', `file://${root}/`), 'utf8'))
    const keys = JSON.parse(cli(['projects', 'api-keys', '--project-ref', p.ref, '-o', 'json']))
    const anon = keys.find(k => k.name === 'anon')?.api_key
    if (!anon) throw Error('No se encontró la clave pública (anon).')
    save('publico.json', JSON.stringify({ url: `https://${p.ref}.supabase.co`, anon }, null, 2))
    cloudSql("CREATE SCHEMA IF NOT EXISTS mapeo_nube; CREATE TABLE IF NOT EXISTS mapeo_nube.applied(name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now()); REVOKE ALL ON SCHEMA mapeo_nube FROM PUBLIC, anon, authenticated, service_role;")
    for (const folder of ['migrations', 'storage']) {
      const path = new URL(`../${folder}/`, import.meta.url)
      for (const name of readdirSync(path).filter(n => /^\d{14}_.*\.sql$/.test(n)).sort()) {
        const source = readFileSync(new URL(name, path), 'utf8'), checksum = createHash('sha256').update(source).digest('hex'), key = `${folder}/${name}`
        const recorded = cloudSql(`SELECT checksum FROM mapeo_nube.applied WHERE name=${literal(key)};`).trim()
        if (recorded) { if (recorded !== checksum) throw Error(`Migración aplicada alterada: ${key}`); continue }
        if (!source.includes('BEGIN;') || !source.trim().endsWith('COMMIT;')) throw Error(`Migración no transaccional: ${key}`)
        cloudSql(source.replace(/COMMIT;\s*$/, `INSERT INTO mapeo_nube.applied(name,checksum) VALUES(${literal(key)},${literal(checksum)});\nCOMMIT;`))
        console.log(`${key}: aplicada`)
      }
    }
    cloudSql(`INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES('mapeo-evidence','mapeo-evidence',false,10485760,ARRAY['image/jpeg','image/png','image/webp']) ON CONFLICT(id) DO NOTHING;`)
    cloudSql(`BEGIN; SET LOCAL app.audit_reason='Territorio inicial de la nube';
      INSERT INTO public.cities(code,name) SELECT 'UIO','Quito' WHERE NOT EXISTS(SELECT 1 FROM public.cities WHERE code='UIO');
      INSERT INTO public.zones(city_id,code,name) SELECT c.id,'UIO-NORTE','Norte' FROM public.cities c WHERE c.code='UIO' AND NOT EXISTS(SELECT 1 FROM public.zones WHERE code='UIO-NORTE'); COMMIT;`)
    console.log('Base en la nube lista: migraciones, fotos privadas y zona Quito · Norte.')
  } else if (action === 'sql') {
    // Mantenimiento: ejecuta el SQL recibido por la entrada estándar contra la nube.
    console.log(cloudSql(readFileSync(0, 'utf8')).trim())
  } else if (action === 'borrar-foto') {
    // Borra un archivo de fotos por la API de Storage con la clave de servicio (solo en memoria).
    const p = project(), keys = JSON.parse(cli(['projects', 'api-keys', '--project-ref', p.ref, '-o', 'json']))
    const service = keys.find(k => k.name === 'service_role')?.api_key
    const r = await fetch(`https://${p.ref}.supabase.co/storage/v1/object/mapeo-evidence`, { method: 'DELETE', headers: { apikey: service, Authorization: `Bearer ${service}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [rawUser] }) })
    console.log(r.ok ? `Foto borrada: ${JSON.parse(await r.text()).length} archivo(s)` : `No se pudo borrar la foto (${r.status})`)
  } else if (action === 'cadenas') {
    // Principales cadenas de farmacias de Quito; editables después en «Cadenas».
    const chains = ['Fybeca', 'SanaSana', 'Pharmacys', 'Cruz Azul', 'Medicity', 'Farmacias Económicas', 'Difarmes']
    cloudSql(`BEGIN; SET LOCAL app.audit_reason='Cadenas principales de Quito';
      INSERT INTO public.chains(name,created_by,creation_key)
      SELECT n,(SELECT a.user_id FROM private.user_access a WHERE a.role_code='admin' AND a.active ORDER BY a.user_id LIMIT 1),gen_random_uuid()
      FROM unnest(ARRAY[${chains.map(literal).join(',')}]) n
      WHERE NOT EXISTS(SELECT 1 FROM public.chains c WHERE c.normalized_name=private.m02_norm(n)); COMMIT;`)
    console.log(cloudSql('SELECT string_agg(name, \', \' ORDER BY name) FROM public.chains WHERE active;').trim())
  } else if (['crear-admin', 'crear-campo', 'clave'].includes(action)) {
    const username = usernameOf(rawUser)
    project()
    if (action === 'clave') {
      const password = await newPassword()
      const updated = cloudSql(`UPDATE auth.users SET encrypted_password=extensions.crypt(${literal(password)},extensions.gen_salt('bf',10)),updated_at=now() WHERE email=private.login_email(${literal(username)}) AND deleted_at IS NULL RETURNING id;`).trim()
      if (!updated) throw Error('No existe ese usuario.')
      console.log(`Contraseña de "${username}" actualizada.`)
    } else {
      const name = rest.join(' ').trim() || username
      const password = await newPassword()
      const field = action === 'crear-campo'
      cloudSql(`BEGIN; SELECT pg_advisory_xact_lock(741923,1); SET LOCAL app.audit_reason=${literal(field ? 'Alta de impulsadora por mantenimiento' : 'Alta de administrador global por mantenimiento')};
        SELECT set_config('app.new_user', private.create_login_user(${literal(username)},${literal(name)},${literal(password)})::text, true);
        UPDATE private.user_access SET role_code=${literal(field ? 'field' : 'admin')},scope_mode=${literal(field ? 'zones' : 'global')},active=true WHERE user_id=current_setting('app.new_user')::uuid;
        ${field ? "INSERT INTO private.user_zones(user_id,zone_id) SELECT current_setting('app.new_user')::uuid, id FROM public.zones WHERE code='UIO-NORTE';" : ''}
        COMMIT;`)
      console.log(`${field ? 'Impulsadora' : 'Administrador'} "${username}" creado.`)
    }
  } else throw Error('Uso: node supabase/scripts/nube.mjs crear | migrar | crear-admin USUARIO "Nombre" | crear-campo USUARIO "Nombre" | clave USUARIO')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
