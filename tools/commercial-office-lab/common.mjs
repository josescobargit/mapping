/* global process, URL, console, setTimeout */
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, chmodSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createClient } from '@supabase/supabase-js'

export const repo = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '')
export const runtime = '/Users/joseescobar/Documents/NEXXT/.local/l2-20261108'
export const lab = JSON.parse(readFileSync(runtime + '/lab.json', 'utf8'))
assert.equal(lab.purpose, 'APP_MAPEO_PHASE_2_DISPOSABLE')
assert.equal(lab.repo, repo)
assert.equal(lab.origin, 'http://127.0.0.1:5221')
assert.equal(lab.docker_host, `unix://${runtime}/vm/lab/sock/docker.sock`)
export const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
export const service = () => createClient(lab.origin, lab.secrets.service_key, options)
export const anonymous = () => createClient(lab.origin, lab.secrets.anon_key, options)
export function privateJson(path, value) { writeFileSync(path, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 }); chmodSync(path, 0o600) }
export function scrub(value) {
  let text = String(value)
  for (const secret of Object.values(lab.secrets)) text = text.replaceAll(secret, '[REDACTED]')
  return text.replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[JWT REDACTED]')
}
export function safeError(error) { return new Error(scrub(error instanceof Error ? error.message : error)) }
export const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
export function maintenance(source) {
  const code = 'import importlib.util,sys; p="tools/commercial-office-lab/control.py"; s=importlib.util.spec_from_file_location("lab",p); m=importlib.util.module_from_spec(s); s.loader.exec_module(m); x=m.load(); m.verify(x); print(m.sql(x,sys.stdin.read()))'
  const result = spawnSync('python3', ['-c', code], { cwd: repo, input: source, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 })
  if (result.status !== 0) throw safeError(result.stderr)
  return result.stdout.trim()
}
export function fixtures() { return JSON.parse(readFileSync(runtime + '/fixtures.json', 'utf8')) }
export async function login(role) {
  const fixture = fixtures(), account = fixture.users[role]
  assert.ok(account && account.email.endsWith('@example.invalid'))
  const admin = service()
  const generated = await admin.auth.admin.generateLink({ type: 'magiclink', email: account.email })
  if (generated.error) throw safeError(generated.error)
  const client = anonymous()
  const signed = await client.auth.verifyOtp({ token_hash: generated.data.properties.hashed_token, type: 'magiclink' })
  if (signed.error) throw safeError(signed.error)
  assert.equal(signed.data.user?.id, account.id)
  const started = await client.rpc('start_session')
  if (started.error) throw safeError(started.error)
  const access = await client.rpc('my_access')
  if (access.error) throw safeError(access.error)
  assert.equal(access.data.status, 'active')
  return client
}
export async function freshCode(role) {
  const account = fixtures().users[role]
  assert.ok(account && account.email.endsWith('@example.invalid'))
  const generated = await service().auth.admin.generateLink({ type: 'magiclink', email: account.email })
  if (generated.error) throw safeError(generated.error)
  return generated.data.properties.hashed_token
}
export function evidenceRoot() { const directory = runtime + '/evidence'; mkdirSync(directory, { recursive: true, mode: 0o700 }); return directory }
export async function rpc(client, name, values = {}) {
  const result = await client.rpc(name, values)
  if (result.error) throw safeError(new Error(`${name}: ${result.error.code ?? ''} ${result.error.message}`))
  return result.data
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log('Helpers de laboratorio: no se imprimen credenciales.')
