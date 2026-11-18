// Loopback-only preview. Reuses the existing disposable local test backend;
// never connects to cloud, modifies a Worker, or reads the source build output.
import {createServer as httpsServer} from 'node:https'
import {createServer,request} from 'node:http'
import {readFileSync,existsSync,statSync,writeFileSync} from 'node:fs'
import {resolve,extname} from 'node:path'
import {repo,runtime,sourceRuntime,sourceLab,lab,beforeOrigin} from './common.mjs'
const before=process.argv.includes('--baseline'),origin=before?beforeOrigin:lab.origin
const root=before?resolve(repo,'.local/dist-visit-baseline'):resolve(repo,'.local/dist-visit-refinement')
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.geojson':'application/geo+json','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'}
function deny(res,status,error){res.writeHead(status,{'content-type':'application/json'});res.end(JSON.stringify({error}))}
const handler=(req,res)=>{
 res.setHeader('cache-control','no-store');res.setHeader('x-content-type-options','nosniff');res.setHeader('referrer-policy','strict-origin-when-cross-origin');res.setHeader('permissions-policy','geolocation=(self), camera=(self), microphone=()')
 if(req.headers.host!==new URL(origin).host||req.headers.origin&&req.headers.origin!==origin)return deny(res,403,'LOCAL_ORIGIN_ONLY')
 const path=new URL(req.url,origin).pathname
 if(['/pilot/','/auth/v1/','/rest/v1/','/storage/v1/'].some(prefix=>path.startsWith(prefix))){
  const upstream=request(sourceLab.origin+req.url,{method:req.method,headers:{...req.headers,host:new URL(sourceLab.origin).host,...(req.headers.origin?{origin:sourceLab.origin}:{})},timeout:30000},response=>{res.writeHead(response.statusCode??502,Object.fromEntries(Object.entries(response.headers).filter(([k])=>!['connection','access-control-allow-origin'].includes(k))));response.pipe(res)})
  upstream.on('timeout',()=>upstream.destroy());upstream.on('error',()=>res.headersSent?res.destroy():deny(res,503,'LOCAL_BACKEND_UNAVAILABLE'));req.pipe(upstream);return
 }
 if(!['GET','HEAD'].includes(req.method))return deny(res,405,'STATIC_READ_ONLY')
 let file;try{file=resolve(root,'.'+decodeURIComponent(path==='/'?'/index.html':path))}catch{return deny(res,400,'INVALID_PATH')}
 if(file.startsWith(root+'/')&&!existsSync(file)&&existsSync(file+'.html'))file+='.html'
 if(!file.startsWith(root+'/')||!existsSync(file)||!statSync(file).isFile())return deny(res,404,'NOT_FOUND')
 res.writeHead(200,{'content-type':types[extname(file)]??'application/octet-stream'});res.end(req.method==='HEAD'?undefined:readFileSync(file))
}
const server=httpsServer({key:readFileSync(sourceRuntime+'/tls/server.key'),cert:readFileSync(sourceRuntime+'/tls/server.crt'),minVersion:'TLSv1.2'},handler)
server.listen(Number(new URL(origin).port),'127.0.0.1',()=>console.log('Vista previa aislada: '+origin))
// A convenient clickable URL. TLS certificate stays private and uninstalled.
const redirect=createServer((req,res)=>{res.writeHead(302,{location:origin});res.end()}).listen(before?5276:5275,'127.0.0.1')
writeFileSync(runtime+(before?'/before.pid':'/preview.pid'),String(process.pid),{mode:0o600})
process.on('SIGTERM',()=>{server.close();redirect.close()})
