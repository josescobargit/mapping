
const RPCS=new Set(['start_session','my_access','touch_session','end_session',
 'commercial_catalogue','commercial_search_pharmacies','commercial_own_history','commercial_create_pharmacy','commercial_submit_visit','commercial_finish_photo','commercial_visit_acknowledged','commercial_photo_path',
 'commercial_office_overview','commercial_office_pharmacies','commercial_office_map','commercial_office_detail','commercial_office_history','commercial_office_options',
 'commercial_office_recent','commercial_office_visit','commercial_office_new_pharmacies',
 'pilot_accounts_page','pilot_set_account_active','pilot_catalogue_page','pilot_catalogue_save','pilot_catalogue_check','pilot_catalogue_import'])
const IDENTITY=new Set(['/pilot/auth/login','/pilot/admin/accounts','/pilot/admin/reset','/pilot/account/password'])
const CSP="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https://tile.openstreetmap.org; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests"
export function secure(response){const headers=new Headers(response.headers);for(const key of ['set-cookie','access-control-allow-origin','access-control-allow-credentials','server','content-length'])headers.delete(key);for(const[key,value]of Object.entries({'cache-control':'no-store','content-security-policy':CSP,'x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin','x-frame-options':'DENY','strict-transport-security':'max-age=31536000','permissions-policy':'geolocation=(self), camera=(self), microphone=()'}))headers.set(key,value);return new Response(response.body,{status:response.status,headers})}
const deny=(status,message)=>secure(Response.json({error:message},{status}))
function validConfig(env){try{const app=new URL(env.APP_ORIGIN),api=new URL(env.SUPABASE_URL);return app.href===app.origin+'/'&&/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(app.origin)&&api.href===api.origin+'/'&&/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(api.origin)&&env.SUPABASE_PUBLIC_KEY&&!env.SUPABASE_PUBLIC_KEY.startsWith('sb_secret_')&&publicKey(env.SUPABASE_PUBLIC_KEY)}catch{return false}}
function claims(token){try{return JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')))}catch{return null}}
function publicKey(value){return value.startsWith('sb_publishable_')||claims(value)?.role==='anon'}
export function bearer(request){return (request.headers.get('authorization')??'').replace(/^Bearer /i,'')}
function privileged(value){return value.startsWith('sb_secret_')||claims(value)?.role==='service_role'}
export async function boundedBody(request,maximum){if(Number(request.headers.get('content-length')??0)>maximum)throw Object.assign(Error('Solicitud demasiado grande.'),{status:413});if(!request.body)return new Uint8Array();const reader=request.body.getReader(),parts=[];let size=0;try{for(;;){const{done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>maximum){await reader.cancel();throw Object.assign(Error('Solicitud demasiado grande.'),{status:413})}parts.push(value)}}finally{reader.releaseLock()}const body=new Uint8Array(size);let offset=0;for(const part of parts){body.set(part,offset);offset+=part.length}return body}
export default {async fetch(request,env){
 if(!validConfig(env))return deny(503,'Configuración de piloto no disponible.')
 const url=new URL(request.url),path=url.pathname,method=request.method
 if(url.origin!==env.APP_ORIGIN)return deny(403,'Origen no autorizado.')
 if(request.headers.has('origin')&&request.headers.get('origin')!==url.origin)return deny(403,'Origen no autorizado.')
 if(path.includes('%')||path.includes('//'))return deny(404,'Ruta no disponible.')
 if(privileged(bearer(request))||privileged(request.headers.get('apikey')??''))return deny(403,'Credencial no permitida.')
 if(path==='/health'&&method==='GET')return secure(Response.json({application:'APP MAPEO 2.0',environment:'private-fictional-pilot',revision:env.REVISION??'unknown'}))
 if(IDENTITY.has(path)){
  if(method!=='POST')return deny(405,'Método no disponible.')
  if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return deny(415,'Usa una solicitud JSON.')
  try{const body=await boundedBody(request,16384),stub=env.IDENTITY.get(env.IDENTITY.idFromName('identity-v1'));const headers=new Headers({'content-type':'application/json','x-client-ip':request.headers.get('cf-connecting-ip')??'unknown','authorization':request.headers.get('authorization')??''});return secure(await stub.fetch(new Request('https://identity.internal'+path,{method:'POST',headers,body,signal:AbortSignal.timeout(15000)})))}catch(error){return deny(error.status??503,error.status?error.message:'No se pudo completar el acceso. Reintenta.')}
 }
 const authRefresh=path==='/auth/v1/token'&&method==='POST'&&url.searchParams.get('grant_type')==='refresh_token'
 const auth=authRefresh||path==='/auth/v1/user'&&method==='GET'||path==='/auth/v1/logout'&&method==='POST'
 const rpc=path.startsWith('/rest/v1/rpc/')&&method==='POST'&&RPCS.has(path.slice(13))
 const table=path==='/rest/v1/commercial_photos'&&['GET','HEAD'].includes(method)
 const photo=/^\/storage\/v1\/object\/(?:sign\/)?mapeo-commercial\/[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(?:jpg|jpeg|png|webp)$/.test(path)
 const signedPhoto=photo&&path.startsWith('/storage/v1/object/sign/')&&['GET','HEAD'].includes(method)&&!!url.searchParams.get('token')
 const storage=photo&&(signedPhoto||method==='POST')
 if(auth||rpc||table||storage){
  const token=bearer(request)
  if(!signedPhoto&&!authRefresh&&(!token||publicKey(token)))return deny(401,'Ingresa para consultar o registrar información.')
  if(!['GET','HEAD'].includes(method)&&!storage&&request.headers.get('content-type')?.split(';')[0]!=='application/json')return deny(415,'Usa una solicitud JSON.')
  try{const headers=new Headers();for(const key of ['authorization','content-type','accept','x-client-info','x-upsert','range','prefer','x-supabase-api-version']){const value=request.headers.get(key);if(value&&!(key==='authorization'&&publicKey(value.replace(/^Bearer /i,''))&&env.SUPABASE_PUBLIC_KEY.startsWith('sb_publishable_')))headers.set(key,value)}headers.set('apikey',env.SUPABASE_PUBLIC_KEY)
   const body=['GET','HEAD'].includes(method)?undefined:await boundedBody(request,storage?5*1024*1024+65536:1024*1024)
   const result=await fetch(env.SUPABASE_URL+path+url.search,{method,headers,body,redirect:'manual',signal:AbortSignal.timeout(15000)})
   if(result.status>=300&&result.status<400)return deny(502,'Redirección de servicio bloqueada.')
   return secure(result)
  }catch(error){return deny(error.status??503,error.status?error.message:'Conexión no disponible. Conserva tus pendientes y reintenta.')}
 }
 if(path!=='/pilot/catalogue-template.json'&&/^\/(?:auth|rest|storage|pilot|admin|__lab)(?:\/|$)/.test(path))return deny(404,'Ruta no disponible.')
 if(!['GET','HEAD'].includes(method))return deny(405,'Método no disponible.')
 return secure(await env.ASSETS.fetch(request))
}}

