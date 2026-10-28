/* global process, URL */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('../../', import.meta.url))
export const container = 'app-mapeo-compose-db-1'
export const api = 'http://127.0.0.1:54321'
export const literal = value => `'${String(value).replaceAll("'", "''")}'`
export function docker(args, input) {
  const result = spawnSync('docker', args, { input, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
  if (result.error || result.status !== 0) {
    // Sólo diagnósticos PostgreSQL; ningún SQL de estos runners contiene claves.
    const safe = (result.stderr || '').split('\n').filter(line => /^(ERROR|DETAIL|CONTEXT|psql:)/.test(line)).join('\n')
    throw new Error(`Docker/psql falló. ${safe}`)
  }
  return result.stdout
}
export function sql(text) {
  return docker(['exec', '-i', container, 'psql', '-X', '-q', '-A', '-t', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1'], text)
}
export function verifyLocal() {
  if (process.env.DOCKER_HOST || process.env.DOCKER_CONTEXT) throw new Error('Usar el contexto local por defecto sin overrides de Docker.')
  const context = JSON.parse(docker(['context', 'inspect']))[0]
  if (!context.Endpoints.docker.Host.startsWith('unix://')) throw new Error('Sólo motor Docker local vía Unix socket.')
  const state = JSON.parse(docker(['inspect', container]))[0]
  if (state.Config.Labels['com.docker.compose.project'] !== 'app-mapeo-compose' || !state.State.Running || state.State.Health.Status !== 'healthy') throw new Error('DB local validada no disponible.')
  const peers = JSON.parse(docker(['inspect', ...docker(['ps', '-q', '--filter', 'label=com.docker.compose.project=app-mapeo-compose']).trim().split(/\s+/)]))
  const bindings = peers.flatMap(peer => Object.values(peer.NetworkSettings.Ports || {}).flat().filter(Boolean))
  if (bindings.length !== 4 || bindings.some(binding => binding.HostIp !== '127.0.0.1') || !bindings.some(binding => binding.HostPort === '54321')) throw new Error('Se requiere el stack local con publicaciones loopback.')
  if (sql("SELECT current_database()='postgres' AND current_user='postgres';").trim() !== 't') throw new Error('Destino inesperado.')
}
export function localKeys() {
  const entries = readFileSync(new URL('../../infra/supabase/.env', import.meta.url), 'utf8').split('\n').filter(line => line.includes('=')).map(line => {
    const split = line.indexOf('='); return [line.slice(0, split), line.slice(split + 1)]
  })
  const values = Object.fromEntries(entries)
  if (values.SUPABASE_PUBLIC_URL !== api) throw new Error('Configuración no es la API local.')
  return { service: values.SERVICE_ROLE_KEY, public: values.ANON_KEY }
}
