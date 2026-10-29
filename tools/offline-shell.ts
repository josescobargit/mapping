import{readFileSync,readdirSync,writeFileSync}from'node:fs'
import{join,relative,resolve}from'node:path'
import{createHash}from'node:crypto'
import type{Plugin}from'vite'
import{pwaIcon}from'./pwa-icons.ts'
export function offlineShell(enabled:boolean):Plugin{
 return{name:'mapeo-local-offline-shell',apply:'build',enforce:'post',writeBundle(options){if(!enabled)return;const root=resolve(options.dir??'dist-auth'),html=join(root,'index.html');writeFileSync(html,readFileSync(html,'utf8').replace('</head>','<link rel="manifest" href="/manifest.webmanifest"><meta name="apple-mobile-web-app-title" content="APP MAPEO"><link rel="apple-touch-icon" sizes="180x180" href="/mapeo-icon-180.png"></head>'))
 writeFileSync(join(root,'mapeo-icon.svg'),'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="30" fill="#243746"/><path d="M40 142V50h26l30 48 30-48h26v92h-26V96l-30 45-30-45v46z" fill="white"/></svg>')
 for(const size of [180,192,512])writeFileSync(join(root,`mapeo-icon-${size}.png`),pwaIcon(size))
 writeFileSync(join(root,'manifest.webmanifest'),JSON.stringify({id:'app-mapeo-local',name:'APP MAPEO · Campo local',short_name:'APP MAPEO',start_url:'/#/field/offline',scope:'/',display:'standalone',background_color:'#ffffff',theme_color:'#243746',icons:[{src:'/mapeo-icon-192.png',type:'image/png',sizes:'192x192',purpose:'any'},{src:'/mapeo-icon-512.png',type:'image/png',sizes:'512x512',purpose:'any'},{src:'/mapeo-icon.svg',type:'image/svg+xml',sizes:'any',purpose:'any'}]}))
 function files(dir:string):string[]{return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(join(dir,entry.name)):[join(dir,entry.name)])}
 const assets=files(root).filter(f=>/\.(js|css|svg|png|html|webmanifest)$/.test(f)&&!f.endsWith('/sw.js')).map(f=>'/'+relative(root,f).split('\\').join('/')),version=createHash('sha256').update(Buffer.concat(assets.map(f=>readFileSync(join(root,f.slice(1)))))).digest('hex').slice(0,16)
 const code=`/* Static public application code only; never API/Auth/Storage/tiles. */
const CACHE='mapeo-shell-${version}',ASSETS=new Set(${JSON.stringify(assets)});
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(async cache=>{for(const path of ASSETS){const response=await fetch(path,{redirect:'error',credentials:'same-origin',cache:'reload'});const expected=path.endsWith('.js')?'javascript':path.endsWith('.css')?'text/css':path.endsWith('.html')?'text/html':path.endsWith('.png')?'image/png':path.endsWith('.svg')?'image/svg+xml':'json';if(!response.ok||response.redirected||!response.headers.get('content-type')?.includes(expected))throw Error('Recurso público de aplicación no disponible');await cache.put(path,response)}})));
self.addEventListener('activate',event=>event.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('mapeo-shell-')&&k!==CACHE).map(k=>caches.delete(k)))),self.clients.claim()])));
self.addEventListener('fetch',event=>{const req=event.request,url=new URL(req.url);if(req.method!=='GET'||url.origin!==self.location.origin||url.search||req.headers.has('authorization'))return;if(req.mode==='navigate'&&(url.pathname==='/'||url.pathname==='/index.html')){event.respondWith(caches.open(CACHE).then(cache=>cache.match('/index.html')).then(cached=>cached||fetch(req)));return}if(ASSETS.has(url.pathname))event.respondWith(caches.open(CACHE).then(cache=>cache.match(url.pathname)).then(cached=>cached||fetch(req)))});
`;
 writeFileSync(join(root,'sw.js'),code)
 }}
}
