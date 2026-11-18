import { beforeAll, describe, expect, it } from 'vitest'
import { randomBytes, randomUUID } from 'node:crypto'
import { request } from 'node:https'
import { readFileSync } from 'node:fs'
import { anonymous, lab, login, maintenance, privateJson, rpc, runtime } from './common.mjs'
import { credentials,saveCredentials } from './vault.mjs'
import type { SupabaseClient } from '@supabase/supabase-js'
let admin:SupabaseClient,field:SupabaseClient,supervisor:SupabaseClient,subject:SupabaseClient
const suffix=randomUUID().slice(0,8),username='ensayo.qa.'+suffix
let password=randomBytes(24).toString('hex'),id=''
async function post(path:string,body:unknown,token?:string){const r=await fetch(lab.origin+path,{method:'POST',headers:{'content-type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});return {status:r.status,data:await r.json()}}
async function token(client:SupabaseClient){return (await client.auth.getSession()).data.session!.access_token}
async function enter(user:string,secret:string){const r=await post('/pilot/auth/login',{username:user,password:secret});expect(r.status).toBe(200);const c=anonymous();expect(Boolean((await c.auth.setSession(r.data.session)).error)).toBe(false);await rpc(c,'start_session');return c}
beforeAll(async()=>{admin=await login('admin');field=await login('fieldA');supervisor=await login('supervisor')})
describe('Fase 3 · usuario/contraseña y catálogos en Supabase real',()=>{
 it('los antiguos flujos públicos de OTP, recuperación, alta y password directo están cerrados',async()=>{
  for(const path of ['/auth/v1/otp','/auth/v1/verify','/auth/v1/signup','/auth/v1/recover','/auth/v1/token?grant_type=password','/auth/v1/admin/users'])expect((await post(path,{})).status).toBe(403)
 })
 it('crear/recuperar cuentas exige sesión administrativa real',async()=>{
  const body={username,full_name:'ENSAYO · Cuenta de seguridad',role:'field',password}
  expect((await post('/pilot/admin/accounts',body)).status).toBe(401)
  for(const c of [field,supervisor])expect((await post('/pilot/admin/accounts',body,await token(c))).status).toBe(403)
 })
 it('valida usuario, perfil y longitud en bytes antes de crear Auth',async()=>{
  for(const body of [{username:'no espacios',role:'field',password},{username,role:'root',password},{username,role:'field',password:'breve'},{username,role:'field',password:'ñ'.repeat(40)}])expect((await post('/pilot/admin/accounts',{...body,full_name:'ENSAYO · Inválido'},await token(admin))).status).toBe(400)
 })
 it('administración crea identidad única sin exigir cambio al primer ingreso',async()=>{
  const created=await post('/pilot/admin/accounts',{operation_id:randomUUID(),username:username.toUpperCase(),full_name:'ENSAYO · Prueba de acceso',role:'field',password},await token(admin));expect(created.status).toBe(200);id=created.data.id
  const vault=credentials();vault.qa={username,password};saveCredentials(vault)
  subject=await enter(username.toUpperCase(),password);expect((await rpc(subject,'my_access')).role).toBe('field');expect(await rpc(subject,'commercial_own_history')).toEqual([])
  expect(JSON.parse(maintenance("SELECT json_build_object('hashed',encrypted_password LIKE '$2%' AND length(encrypted_password)>40) FROM auth.users WHERE id='"+id+"';")).hashed).toBe(true)
 })
 it('mayúsculas no crean una segunda identidad; no publica claves ni hashes',async()=>{
  expect((await post('/pilot/admin/accounts',{username:username.toUpperCase(),full_name:'ENSAYO · Otra',role:'admin',password},await token(admin))).status).toBe(409)
  const rows=await rpc(admin,'pilot_accounts_page',{search:username});expect(rows).toHaveLength(1);expect(Object.keys(rows[0]).sort()).toEqual(['active','full_name','id','role','state','username'])
  expect(Boolean((await anonymous().rpc('pilot_resolve_login',{username})).error)).toBe(true)
 })
 it('contraseña errónea y usuario inexistente comparten mensaje de denegación',async()=>{
  const a=await post('/pilot/auth/login',{username,password:'Incorrecta-de-ensayo-123'}),b=await post('/pilot/auth/login',{username:'ensayo.noexiste.'+suffix,password})
  expect(a.status).toBe(401);expect(b.status).toBe(401);expect(a.data.error).toBe(b.data.error)
 })
 it('cambio propio exige contraseña actual e invalida JWT y refresh previos',async()=>{
  const oldSession=(await subject.auth.getSession()).data.session!,next=randomBytes(24).toString('hex')
  expect((await post('/pilot/account/password',{current_password:'Equivocada-1234',password:next},oldSession.access_token)).status).toBe(401)
  expect((await post('/pilot/account/password',{current_password:password,password:next},oldSession.access_token)).status).toBe(200)
  password=next;const vault=credentials();vault.qa={username,password};saveCredentials(vault)
  expect((await subject.rpc('my_access')).data?.status).toBe('denied')
  const refreshed=await anonymous().auth.refreshSession({refresh_token:oldSession.refresh_token});expect(Boolean(refreshed.error)).toBe(true)
  subject=await enter(username,password);expect((await rpc(subject,'my_access')).status).toBe('active')
 })
 it('recuperación administrativa conserva UUID e invalida sesiones; campo no recupera otras cuentas',async()=>{
  const before=id,next=randomBytes(24).toString('hex'),old=await token(subject)
  expect((await post('/pilot/admin/reset',{target:id,password:next},await token(field))).status).toBe(403)
  expect((await post('/pilot/admin/reset',{target:id,password:next},await token(admin))).status).toBe(200)
  const denied=await subject.rpc('commercial_own_history');expect(Boolean(denied.error)).toBe(true)
  expect([401,403].includes((await post('/pilot/account/password',{current_password:password,password:next},old)).status)).toBe(true)
  password=next;const vault=credentials();vault.qa={username,password};saveCredentials(vault)
  subject=await enter(username,password);expect((await subject.auth.getUser()).data.user?.id).toBe(before)
 })
 it('suspender y rehabilitar conserva la identidad y corta acceso efectivo',async()=>{
  await rpc(admin,'pilot_set_account_active',{target:id,enabled:false});expect((await subject.rpc('my_access')).data?.status).toBe('denied')
  expect((await post('/pilot/auth/login',{username,password})).status).toBe(401)
  await rpc(admin,'pilot_set_account_active',{target:id,enabled:true});subject=await enter(username,password);expect((await subject.auth.getUser()).data.user?.id).toBe(id)
 })
 it('supervisor/campo/anónimo no administran catálogos ni cuentas vía RPC directo',async()=>{
  for(const c of [anonymous(),field,supervisor])for(const [name,args] of [['pilot_accounts_page',{}],['pilot_catalogue_page',{kind:'products'}],['pilot_catalogue_save',{kind:'flavors',item:{id:randomUUID(),name:'ENSAYO · No permitido',active:true}}],['pilot_catalogue_check',{kind:'chains',items:[]}] ] as const)expect(Boolean((await c.rpc(name,args)).error)).toBe(true)
 })
 it('mantiene sabores/presentaciones y SKU sin reescribir las etiquetas históricas',async()=>{
  const f=randomUUID(),p=randomUUID(),sku=randomUUID()
  await rpc(admin,'pilot_catalogue_save',{kind:'flavors',item:{id:f,name:'ENSAYO · Sabor QA '+suffix,active:true}});await rpc(admin,'pilot_catalogue_save',{kind:'presentations',item:{id:p,name:'ENSAYO · Presentación QA '+suffix,active:true}})
  await rpc(admin,'pilot_catalogue_save',{kind:'products',item:{id:sku,name:'ENSAYO · Producto QA '+suffix,active:true,flavor_id:f,presentation_id:p}})
  const row=(await rpc(admin,'pilot_catalogue_page',{kind:'products',search:suffix}))[0];expect(row.flavor_id).toBe(f);expect(row.presentation_id).toBe(p)
  await rpc(admin,'pilot_catalogue_save',{kind:'products',item:{id:sku,name:row.name,active:false}})
  const after=(await rpc(admin,'pilot_catalogue_page',{kind:'products',search:suffix}))[0];expect(after.variant).toBe(row.variant);expect(after.presentation).toBe(row.presentation);expect(after.flavor_id).toBe(f)
 })
 it('importa atómicamente, repite sin duplicar y rechaza otra carga con la misma clave',async()=>{
  const items=[{id:randomUUID(),name:'ENSAYO · Importación A '+suffix,active:true},{id:randomUUID(),name:'ENSAYO · Importación B '+suffix,active:false}],operation_id=randomUUID(),source='ENSAYO · Archivo de prueba aprobado'
  expect(await rpc(admin,'pilot_catalogue_check',{kind:'chains',items})).toBe(2)
  expect((await rpc(admin,'pilot_catalogue_import',{kind:'chains',items,operation_id,source})).replayed).toBe(false)
  expect((await rpc(admin,'pilot_catalogue_import',{kind:'chains',items,operation_id,source})).replayed).toBe(true)
  expect(Boolean((await admin.rpc('pilot_catalogue_import',{kind:'chains',items:[{...items[0],name:'ENSAYO · Otro contenido'}],operation_id,source})).error)).toBe(true)
  const first={id:randomUUID(),name:'ENSAYO · Debe revertirse '+suffix,active:true};expect(Boolean((await admin.rpc('pilot_catalogue_import',{kind:'chains',items:[first,{id:randomUUID(),name:items[0].name,active:true}],operation_id:randomUUID(),source})).error)).toBe(true)
  expect(await rpc(admin,'pilot_catalogue_page',{kind:'chains',search:'Debe revertirse '+suffix})).toEqual([])
 })
 it('no acepta campos secretos o formas de archivo arbitrarias ni permite SQL en kind',async()=>{
  for(const args of [{kind:'chains',items:[{id:randomUUID(),name:'ENSAYO · Campo extra',active:true,password:'no-guardar'}]},{kind:'chains; DROP TABLE profiles',items:[]},{kind:'flavors',items:Array.from({length:501},()=>({}))}])expect(Boolean((await admin.rpc('pilot_catalogue_check',args)).error)).toBe(true)
  expect(Boolean((await admin.from('commercial_flavors').insert({name:'ENSAYO · Directo',active:true})).error)).toBe(true)
 })
 it('la API rechaza origen cruzado y las claves privilegiadas sobre HTTPS',async()=>{
  const r=await fetch(lab.origin+'/pilot/admin/accounts',{method:'POST',headers:{Origin:'https://ajeno.invalid','content-type':'application/json'},body:'{}'});expect(r.status).toBe(403)
  const result=await new Promise<{status:number;authorized:boolean} >((resolve,reject)=>{const req=request('https://127.0.0.1:5443/auth/v1/admin/users',{ca:readFileSync(runtime+'/tls/ca.crt'),headers:{apikey:lab.secrets.service_key}},res=>{res.resume();resolve({status:res.statusCode!,authorized:res.socket.authorized})});req.on('error',reject);req.end()});expect(result).toEqual({status:403,authorized:true})
 })
 it('limita intentos por usuario sin revelar la existencia de la cuenta',async()=>{
  let status=0;for(let i=0;i<6;i++)status=(await post('/pilot/auth/login',{username:'ensayo.limite.'+suffix,password:'Incorrecta-ficticia-123'})).status;expect(status).toBe(429)
  privateJson(runtime+'/pilot-api-evidence.json',{run_id:lab.run_id,real_auth:true,real_postgrest:true,passwords_plaintext_in_evidence:false,subject_id:id,checks:15})
 })
})
