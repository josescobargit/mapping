/* global process, URL, console, Buffer */
import { createServer, request as httpRequest } from 'node:http'
import { readFileSync, existsSync, statSync, appendFileSync } from 'node:fs'
import { resolve, extname } from 'node:path'
import { timingSafeEqual } from 'node:crypto'
import { lab, repo, runtime, scrub } from './common.mjs'

const root = resolve(repo, 'dist-commercial-office-lab')
const services = { '/auth/v1': 55441, '/rest/v1': 55442, '/storage/v1': 55443 }
const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.geojson': 'application/geo+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
const allowed = new Set(['authorization', 'apikey', 'accept', 'content-type', 'content-length', 'x-client-info', 'x-upsert', 'cache-control', 'content-profile', 'accept-profile', 'prefer', 'range', 'x-supabase-api-version'])
const equal = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
if (!existsSync(root + '/index.html')) throw Error('Compila primero el modo commercial-office-lab.')
function base(response) {
  response.setHeader('x-content-type-options', 'nosniff')
  response.setHeader('referrer-policy', 'strict-origin-when-cross-origin')
  response.setHeader('cache-control', 'no-store')
  response.setHeader('permissions-policy', 'geolocation=(self), camera=(self), microphone=()')
  response.setHeader('content-security-policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https://tile.openstreetmap.org; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
}
function deny(response, status, message) { response.writeHead(status, { 'content-type': 'application/json' }); response.end(JSON.stringify({ error: message })) }
const server = createServer((req, res) => {
  base(res)
  if (!['127.0.0.1:5221'].includes(req.headers.host)) { deny(res, 403, 'LAB_HOST_ONLY'); return }
  if (req.headers.origin && req.headers.origin !== lab.origin) { deny(res, 403, 'LAB_ORIGIN_ONLY'); return }
  const url = new URL(req.url, lab.origin)
  if (url.pathname === '/__lab/health') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ run_id: lab.run_id, project: lab.project, purpose: lab.purpose })); return }
  const prefix = Object.keys(services).find(p => url.pathname === p || url.pathname.startsWith(p + '/'))
  if (prefix) {
    const key = String(req.headers.apikey ?? '')
    // Signed image URLs use a short-lived token checked by Storage itself.
    const signedImage = prefix === '/storage/v1' && req.method === 'GET' && url.pathname.startsWith('/storage/v1/object/sign/')
    if (!signedImage && ![lab.secrets.anon_key, lab.secrets.service_key].some(value => equal(key, value))) { deny(res, 401, 'LAB_APIKEY_REQUIRED'); return }
    const headers = Object.fromEntries(Object.entries(req.headers).filter(([name]) => allowed.has(name)))
    headers['x-forwarded-host'] = '127.0.0.1:5221'; headers['x-forwarded-proto'] = 'http'
    headers['x-forwarded-prefix'] = prefix
    const upstream = httpRequest({ hostname: '127.0.0.1', port: services[prefix], method: req.method,
      path: req.url.slice(prefix.length) || '/', headers, timeout: 30000 }, response => {
      res.writeHead(response.statusCode ?? 502, Object.fromEntries(Object.entries(response.headers).filter(([name]) => !['set-cookie', 'access-control-allow-origin', 'connection', 'content-security-policy'].includes(name))))
      response.pipe(res)
      appendFileSync(runtime + '/http-matrix.jsonl', JSON.stringify({ service: prefix, method: req.method, status: response.statusCode, at: new Date().toISOString() }) + '\n', { mode: 0o600 })
    })
    upstream.on('timeout', () => upstream.destroy())
    upstream.on('error', error => { if (!res.headersSent) deny(res, 503, 'LAB_SERVICE_UNAVAILABLE'); else res.destroy(); console.error(scrub(error.message)) })
    req.pipe(upstream)
    return
  }
  if (!['GET', 'HEAD'].includes(req.method)) { deny(res, 405, 'STATIC_READ_ONLY'); return }
  let path
  try { path = resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)) } catch { deny(res, 400, 'INVALID_PATH'); return }
  // The existing offline shell publishes auxiliary HTML pages without their extension.
  if (path.startsWith(root + '/') && !extname(path) && !existsSync(path) && existsSync(path + '.html')) path += '.html'
  if (!path.startsWith(root + '/') || !existsSync(path) || !statSync(path).isFile()) { deny(res, 404, 'NOT_FOUND'); return }
  res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' })
  res.end(req.method === 'HEAD' ? undefined : readFileSync(path))
})
server.listen(5221, '127.0.0.1', () => { console.log(`Laboratorio real aislado: ${lab.origin} · ${lab.project}`) })
process.on('SIGTERM', () => server.close())
