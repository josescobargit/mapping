if(['/app-mapeo-2-admin-map-ux/','/app-mapeo-2-visual-refresh/'].some(name=>new URL(import.meta.url).pathname.includes(name)))throw Error('Herramientas cloud bloqueadas en esta rama de vista previa; se requiere revisión y autorización de publicación por separado.');
import {readFileSync,writeFileSync,chmodSync,existsSync} from 'node:fs'
import {createDecipheriv,createCipheriv,randomBytes} from 'node:crypto'
export const runtime='/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110'
export const cloud=JSON.parse(readFileSync(runtime+'/cloud.json','utf8'))
if(cloud.purpose!=='APP_MAPEO_NEW_PRIVATE_CLOUD_PILOT'||cloud.project_ref!=='pscextlnnehrzrzycijy'||cloud.supabase_url!=='https://pscextlnnehrzrzycijy.supabase.co'||cloud.worker_name!=='app-mapeo-2-piloto')throw Error('Destino cloud incorrecto')
export function readVault(name){const key=readFileSync(runtime+'/'+name+'.key'),p=JSON.parse(readFileSync(runtime+'/'+name+'.enc','utf8'));if(p.project_ref!==cloud.project_ref)throw Error('Bóveda de otro proyecto');const decipher=createDecipheriv('aes-256-gcm',key,Buffer.from(p.iv,'hex'));decipher.setAuthTag(Buffer.from(p.tag,'hex'));return Buffer.concat([decipher.update(Buffer.from(p.data,'hex')),decipher.final()]).toString('utf8')}
export function writeVault(name,value){const keyPath=runtime+'/'+name+'.key';if(!existsSync(keyPath))writeFileSync(keyPath,randomBytes(32),{mode:0o600});const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',readFileSync(keyPath),iv),data=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);const p=runtime+'/'+name+'.enc';writeFileSync(p,JSON.stringify({project_ref:cloud.project_ref,iv:iv.toString('hex'),tag:cipher.getAuthTag().toString('hex'),data:data.toString('hex')}),{mode:0o600});chmodSync(p,0o600)}
export const serverKey=()=>readVault('server-vault')
export const credentials=()=>JSON.parse(readVault('account-vault'))
