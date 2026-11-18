import assert from 'node:assert/strict'
import { credentials } from './vault.mjs'
import { readFileSync, writeFileSync, chmodSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createClient } from '@supabase/supabase-js'

export const repo = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '')
export const target=process.env.MAPEO_PILOT_TARGET??'source';assert.ok(['source','restore'].includes(target))
export const runtime = '/Users/joseescobar/Documents/NEXXT/.local/m4-20261110/'+target
export const lab = JSON.parse(readFileSync(runtime + '/lab.json', 'utf8'))
assert.equal(lab.purpose, 'APP_MAPEO_OPERATIONS_PREVIEW')
assert.equal(lab.repo, repo)
assert.equal(lab.origin, 'http://127.0.0.1:'+(target==='source'?'5241':'5242'))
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
  const code = 'import importlib.util,sys; p="tools/operations-lab/control.py"; s=importlib.util.spec_from_file_location("lab",p); m=importlib.util.module_from_spec(s); s.loader.exec_module(m); x=m.load(); m.verify(x); print(m.sql(x,sys.stdin.read()))'
  const result = spawnSync('python3', ['-c', code], { cwd: repo, input: source, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 })
  if (result.status !== 0) throw safeError(result.stderr)
  return result.stdout.trim()
}
export function fixtures() { return JSON.parse(readFileSync(runtime + '/fixtures.json', 'utf8')) }
export async function login(role) {
  const item=credentials()[role], client=anonymous()
  const response=await fetch(lab.origin+'/pilot/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(item)})
  const result=await response.json()
  if(!response.ok)throw safeError(result.error??'Login failed')
  const signed=await client.auth.setSession(result.session)
  if(signed.error)throw safeError(signed.error)
  const started=await client.rpc('start_session');if(started.error)throw safeError(started.error)
  const access=await client.rpc('my_access');if(access.error||access.data.status!=='active')throw Error('Identity not active')
  return client
}
export function evidenceRoot() { const directory = runtime + '/evidence'; mkdirSync(directory, { recursive: true, mode: 0o700 }); return directory }
export async function rpc(client, name, values = {}) {
  const result = await client.rpc(name, values)
  if (result.error) throw safeError(new Error(`${name}: ${result.error.code ?? ''} ${result.error.message}`))
  return result.data
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log('Helpers de laboratorio: no se imprimen credenciales.')
