if(['/app-mapeo-2-admin-map-ux/','/app-mapeo-2-visual-refresh/'].some(name=>new URL(import.meta.url).pathname.includes(name)))throw Error('Herramientas cloud bloqueadas en esta rama de vista previa; se requiere revisión y autorización de publicación por separado.');
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
const root=resolve(new URL('../..',import.meta.url).pathname)
const runtime='/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110'
const config=JSON.parse(readFileSync(runtime+'/cloud.json','utf8'))
if(config.purpose!=='APP_MAPEO_NEW_PRIVATE_CLOUD_PILOT'||!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(config.app_origin)||!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(config.supabase_url)||['lasizyfwmtnsvqxzobbw','tbbedmacirfjhrazvsyf'].some(id=>config.supabase_url.includes(id)))throw Error('Solo proyecto nuevo y origen Workers independiente.')
if(!config.public_key||config.public_key.startsWith('sb_secret_')||(!config.public_key.startsWith('sb_publishable_')&&JSON.parse(Buffer.from(config.public_key.split('.')[1],'base64url')).role!=='anon'))throw Error('Solo clave pública para compilar.')
const result=spawnSync('npm',['exec','--','vite','build','--mode','pilot-cloud'],{cwd:root,stdio:'inherit',env:{...process.env,VITE_SUPABASE_URL:config.app_origin,VITE_SUPABASE_ANON_KEY:config.public_key,VITE_MAPEO_TRIAL_ORIGIN:config.app_origin,VITE_MAPEO_COMMERCIAL_PHASE1:'true',VITE_MAPEO_COMMERCIAL_PHASE2:'true',VITE_MAPEO_OPERATIONS_CENTER:'true',VITE_MAPEO_ACTOR_FILTER_FIXED:'true'}})
if(result.status)process.exit(result.status)
mkdirSync(runtime+'/deploy',{recursive:true,mode:0o700})
const wrangler={name:config.worker_name,account_id:config.account_id,main:root+'/backend/online/worker.mjs',compatibility_date:'2026-11-10',compatibility_flags:['nodejs_compat'],keep_names:false,workers_dev:true,preview_urls:false,assets:{directory:root+'/dist-online',binding:'ASSETS',run_worker_first:true},durable_objects:{bindings:[{name:'IDENTITY',class_name:'IdentityCoordinator'}]},migrations:[{tag:'v1',new_sqlite_classes:['IdentityCoordinator']}],vars:{APP_ORIGIN:config.app_origin,SUPABASE_URL:config.supabase_url,SUPABASE_PUBLIC_KEY:config.public_key,REVISION:process.env.MAPEO_REVISION||config.revision},observability:{enabled:false}}
writeFileSync(runtime+'/deploy/wrangler.json',JSON.stringify(wrangler,null,2)+'\n',{mode:0o600})
console.log('Frontend y configuración del Worker preparados. Falta secreto privado en binding SUPABASE_SERVICE_KEY antes de habilitar autenticación.')
