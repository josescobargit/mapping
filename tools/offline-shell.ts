import{readFileSync,readdirSync,writeFileSync}from'node:fs'
import{join,relative,resolve}from'node:path'
import{createHash}from'node:crypto'
import type{Plugin}from'vite'
import{pwaIcon}from'./pwa-icons.ts'
export function offlineShell(enabled:boolean,startUrl='/#/field/offline',cloud=false):Plugin{
 return{name:'mapeo-local-offline-shell',apply:'build',enforce:'post',writeBundle(options){if(!enabled)return;const root=resolve(options.dir??'dist-auth'),html=join(root,'index.html');writeFileSync(html,readFileSync(html,'utf8').replace(cloud?'APP MAPEO · Demo local':'__no_change__',cloud?'APP MAPEO · Piloto privado':'__no_change__').replace(cloud?'APP MAPEO — demostración local de navegación para operaciones de campo.':'__no_change__',cloud?'APP MAPEO 2.0 — acceso privado a registro de visitas y supervisión comercial.':'__no_change__').replace('</head>','<link rel="manifest" href="/manifest.webmanifest"><meta name="apple-mobile-web-app-title" content="APP MAPEO"><link rel="apple-touch-icon" sizes="180x180" href="/mapeo-icon-180.png"></head>'))
 writeFileSync(join(root,'mapeo-icon.svg'),'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="30" fill="#243746"/><path d="M40 142V50h26l30 48 30-48h26v92h-26V96l-30 45-30-45v46z" fill="white"/></svg>')
 for(const size of [180,192,512])writeFileSync(join(root,`mapeo-icon-${size}.png`),pwaIcon(size))
 writeFileSync(join(root,'manifest.webmanifest'),JSON.stringify({id:cloud?'app-mapeo-2':'app-mapeo-local',name:cloud?'APP MAPEO · Piloto privado':'APP MAPEO · Campo local',short_name:'APP MAPEO',start_url:startUrl,scope:'/',display:'standalone',background_color:'#ffffff',theme_color:'#243746',icons:[{src:'/mapeo-icon-192.png',type:'image/png',sizes:'192x192',purpose:'any'},{src:'/mapeo-icon-512.png',type:'image/png',sizes:'512x512',purpose:'any'},{src:'/mapeo-icon.svg',type:'image/svg+xml',sizes:'any',purpose:'any'}]}))
 function files(dir:string):string[]{return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(join(dir,entry.name)):[join(dir,entry.name)])}
 const filesByPath=files(root).filter(f=>/\.(js|css|svg|png|html|webmanifest)$/.test(f)&&!f.endsWith('/sw.js')).map(file=>{const path='/'+relative(root,file).split('\\').join('/');return{file,path:path==='/index.html'?'/':path.endsWith('.html')?path.slice(0,-5):path,type:path.endsWith('.js')?'javascript':path.endsWith('.css')?'text/css':path.endsWith('.html')?'text/html':path.endsWith('.png')?'image/png':path.endsWith('.svg')?'image/svg+xml':'json'}})
 const assets=Object.fromEntries(filesByPath.map(({path,type})=>[path,type])),version=createHash('sha256').update(Buffer.concat(filesByPath.flatMap(({file,path})=>[Buffer.from(path),readFileSync(file)]))).digest('hex').slice(0,16)
 const code=`/* Static public application code only; never API/Auth/Storage/tiles. */
const CACHE='mapeo-shell-${version}',ASSETS=${JSON.stringify(assets)};
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);try{for(const [path,type] of Object.entries(ASSETS)){const response=await fetch(path,{redirect:'error',credentials:'same-origin',cache:'reload'});if(!response.ok||response.redirected||!response.headers.get('content-type')?.includes(type))throw Error('Recurso público de aplicación no disponible');await cache.put(path,response)}}catch(error){await caches.delete(CACHE);throw error}})()));
// Do not force activation while a worker still has a page with unfinished work.
self.addEventListener('activate',event=>event.waitUntil((async()=>{await Promise.all((await caches.keys()).filter(k=>k.startsWith('mapeo-shell-')&&k!==CACHE).map(k=>caches.delete(k)));await self.clients.claim()})()));
self.addEventListener('fetch',event=>{const req=event.request,url=new URL(req.url);if(req.method!=='GET'||url.origin!==self.location.origin||url.search||req.headers.has('authorization')||/^\\/(auth|rest|storage)\\//.test(url.pathname))return;if(req.mode==='navigate'&&(url.pathname==='/'||url.pathname==='/index.html')){event.respondWith(caches.open(CACHE).then(cache=>cache.match('/')).then(cached=>cached||fetch(req)));return}if(Object.prototype.hasOwnProperty.call(ASSETS,url.pathname))event.respondWith(caches.open(CACHE).then(cache=>cache.match(url.pathname)).then(cached=>cached||fetch(req)))});
`;
 writeFileSync(join(root,'sw.js'),code)
 }}
}
