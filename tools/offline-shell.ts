import{readFileSync,readdirSync,writeFileSync}from'node:fs'
import{join,relative,resolve}from'node:path'
import{createHash}from'node:crypto'
import type{Plugin}from'vite'
export function offlineShell(enabled:boolean):Plugin{
 return{name:'mapeo-local-offline-shell',apply:'build',enforce:'post',writeBundle(options){if(!enabled)return;const root=resolve(options.dir??'dist-auth'),html=join(root,'index.html');writeFileSync(html,readFileSync(html,'utf8').replace('</head>','<link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#243746"></head>'))
 writeFileSync(join(root,'mapeo-icon.svg'),'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="30" fill="#243746"/><path d="M40 142V50h26l30 48 30-48h26v92h-26V96l-30 45-30-45v46z" fill="white"/></svg>')
 writeFileSync(join(root,'manifest.webmanifest'),JSON.stringify({id:'app-mapeo-local',name:'APP MAPEO · Campo local',short_name:'APP MAPEO',start_url:'/#/field/offline',scope:'/',display:'standalone',background_color:'#ffffff',theme_color:'#243746',icons:[{src:'/mapeo-icon.svg',type:'image/svg+xml',sizes:'any',purpose:'any'}]}))
 function files(dir:string):string[]{return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(join(dir,entry.name)):[join(dir,entry.name)])}
 const assets=files(root).filter(f=>/\.(js|css|svg|html|webmanifest)$/.test(f)&&!f.endsWith('/sw.js')).map(f=>'/'+relative(root,f).split('\\').join('/')),version=createHash('sha256').update(assets.map(f=>readFileSync(join(root,f.slice(1)))).map(b=>b.toString()).join('')).digest('hex').slice(0,16)
 const code=`/* Static public application code only; never API/Auth/Storage/tiles. */
const CACHE='mapeo-shell-${version}',ASSETS=new Set(${JSON.stringify(assets)});
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll([...ASSETS]))));
self.addEventListener('activate',event=>event.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('mapeo-shell-')&&k!==CACHE).map(k=>caches.delete(k)))),self.clients.claim()])));
self.addEventListener('fetch',event=>{const req=event.request,url=new URL(req.url);if(req.method!=='GET'||url.origin!==self.location.origin||url.search||req.headers.has('authorization'))return;if(req.mode==='navigate'&&(url.pathname==='/'||url.pathname==='/index.html')){event.respondWith(fetch(req).then(response=>{if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put('/index.html',copy)))}return response}).catch(()=>caches.match('/index.html').then(cached=>cached||Response.error())));return}if(ASSETS.has(url.pathname))event.respondWith(caches.open(CACHE).then(cache=>cache.match(url.pathname)).then(cached=>cached||fetch(req)))});
`;
 writeFileSync(join(root,'sw.js'),code)
 }}
}
