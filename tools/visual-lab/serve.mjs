import { createServer, request as httpRequest } from 'node:http'
import { createServer as createSecureServer } from 'node:https'
import { identityService } from '../../server/pilot/identity.mjs'
import { readFileSync, existsSync, statSync, appendFileSync, writeFileSync } from 'node:fs'
import { resolve, extname } from 'node:path'
import { timingSafeEqual } from 'node:crypto'
import { lab, repo, runtime, scrub, target } from './common.mjs'

const root = resolve(repo, target==='source'?'dist-pilot-lab':'dist-pilot-restore')
const identity=identityService({origin:lab.origin,anonKey:lab.secrets.anon_key,serviceKey:lab.secrets.service_key,authOrigin:'http://127.0.0.1:'+(target==='source'?'55751':'55851')})
const tlsInfo=JSON.parse(readFileSync(runtime+'/tls.json','utf8'))
const origins=new Set([lab.origin,...tlsInfo.https_origins])
const lanIndex=process.argv.indexOf('--lan')
const lan=lanIndex<0?null:process.argv[lanIndex+1]
if(lan&&(!tlsInfo.ips.includes(lan)||lan==='127.0.0.1'))throw Error('Prepara primero un certificado para la IP privada de la red; no usar 0.0.0.0.')
const portBase=target==='source'?55750:55850
const services = { '/auth/v1': portBase+1, '/rest/v1': portBase+2, '/storage/v1': portBase+3 }
const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.geojson': 'application/geo+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
const allowed = new Set(['authorization', 'apikey', 'accept', 'content-type', 'content-length', 'x-client-info', 'x-upsert', 'cache-control', 'content-profile', 'accept-profile', 'prefer', 'range', 'x-supabase-api-version'])
const equal = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

function base(response) {
  response.setHeader('x-content-type-options', 'nosniff')
  response.setHeader('referrer-policy', 'strict-origin-when-cross-origin')
  response.setHeader('cache-control', 'no-store')
  response.setHeader('permissions-policy', 'geolocation=(self), camera=(self), microphone=()')
  response.setHeader('content-security-policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https://tile.openstreetmap.org; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
}
function deny(response, status, message) { response.writeHead(status, { 'content-type': 'application/json' }); response.end(JSON.stringify({ error: message })) }
const handler = async (req, res) => {
  base(res)
  const expected=(req.socket.encrypted?'https://':'http://')+req.headers.host
  if (!origins.has(expected)) { deny(res, 403, 'LAB_HOST_ONLY'); return }
  if (req.headers.origin && req.headers.origin !== expected) { deny(res, 403, 'LAB_ORIGIN_ONLY'); return }
  const url = new URL(req.url, lab.origin)
  if (url.pathname === '/__lab/health') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ run_id: lab.run_id, project: lab.project, purpose: lab.purpose })); return }
  if(url.pathname.startsWith('/pilot/')) {
    if(req.method!=='POST'||req.headers['content-type']?.split(';')[0]!=='application/json'){deny(res,415,'Usa una solicitud JSON.');return}
    let size=0;const chunks=[]
    try{for await(const chunk of req){size+=chunk.length;if(size>16384)throw Object.assign(Error('Solicitud demasiado grande.'),{status:413});chunks.push(chunk)}
      const token=String(req.headers.authorization??'').replace(/^Bearer /,'')
      const data=await identity(url.pathname,JSON.parse(Buffer.concat(chunks).toString('utf8')),{token,ip:req.socket.remoteAddress})
      res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(data))
    }catch(error){deny(res,error.status??400,error.status?error.message:'Solicitud inválida. Reintenta.')}
    return
  }
  const prefix = Object.keys(services).find(p => url.pathname === p || url.pathname.startsWith(p + '/'))
  if (prefix) {
    const key = String(req.headers.apikey ?? '')
    const privileged=!req.socket.encrypted&&req.socket.remoteAddress==='127.0.0.1'&&equal(key,lab.secrets.service_key)
    if(prefix==='/auth/v1'&&!privileged){const authPath=url.pathname.slice(prefix.length);const allowed=authPath==='/user'&&req.method==='GET'||authPath==='/logout'&&req.method==='POST'||authPath==='/token'&&req.method==='POST'&&url.searchParams.get('grant_type')==='refresh_token';if(!allowed){deny(res,403,'AUTH_FLOW_PRIVATE');return}}
    if(req.socket.encrypted&&equal(key,lab.secrets.service_key)){deny(res,403,'PRIVILEGED_LOOPBACK_ONLY');return}
    // Signed image URLs use a short-lived token checked by Storage itself.
    const signedImage = prefix === '/storage/v1' && req.method === 'GET' && url.pathname.startsWith('/storage/v1/object/sign/')
    if (!signedImage && ![lab.secrets.anon_key, lab.secrets.service_key].some(value => equal(key, value))) { deny(res, 401, 'LAB_APIKEY_REQUIRED'); return }
    const headers = Object.fromEntries(Object.entries(req.headers).filter(([name]) => allowed.has(name)))
    headers['x-forwarded-host'] = req.headers.host; headers['x-forwarded-proto'] = req.socket.encrypted?'https':'http'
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
}
const server=createServer(handler)
server.listen(Number(new URL(lab.origin).port), '127.0.0.1', () => { console.log(`Laboratorio real aislado: ${lab.origin} · ${lab.project}`) })
process.on('SIGTERM', () => server.close())

const secure=createSecureServer({key:readFileSync(runtime+'/tls/server.key'),cert:readFileSync(runtime+'/tls/server.crt'),minVersion:'TLSv1.2'},handler)
secure.listen(target==='source'?5463:5464,lan??'127.0.0.1',()=>console.log('HTTPS local preparado; LAN '+(lan?'habilitada solo en IP fijada':'desactivada')))
process.on('SIGTERM',()=>secure.close())

writeFileSync(runtime+'/gateway.pid',String(process.pid),{mode:0o600})
server.requestTimeout=10000;secure.requestTimeout=10000
