/* global process, console, fetch, AbortSignal, setTimeout, Buffer */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { verifyLocal,sql,literal,localKeys,api } from '../scripts/local-db.mjs'
import { bootstrap,generateCode,authAdmin } from '../scripts/operator-auth.mjs'
if(process.env.MAPEO_AUTH_ALLOW_FIXTURES!=='LOCAL_DESECHABLE_AUTORIZADO')throw Error('Se requiere autorización de fixtures locales.')
verifyLocal()
assert.equal(sql('SELECT count(*) FROM auth.users;').trim(),'0','No ejecutar sobre cuentas existentes')
const k=localKeys();const ids=[];const suffix=randomUUID();const city=randomUUID();const zone=randomUUID();const passed=[]
const ok=name=>{passed.push(name);console.log('OK: '+name)}
async function request(path,token=k.public,body,method=body===undefined?'GET':'POST'){
 const r=await fetch(api+path,{method,redirect:'error',headers:{apikey:k.public,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)})
 const text=await r.text();return {status:r.status,data:text?JSON.parse(text):null}
}
async function verify(code){return request('/auth/v1/verify',k.public,{token_hash:code,type:'magiclink'})}
async function rpc(name,token,body={}){return request('/rest/v1/rpc/'+name,token,body)}
async function login(email){const r=await verify(await generateCode(email));assert.equal(r.status,200);assert.equal((await rpc('start_session',r.data.access_token)).status,204);return r.data}
let failure
try{
 const email=`first-${suffix}@example.invalid`;const id=await bootstrap(email);ids.push(id)
 await assert.rejects(bootstrap(`other-${suffix}@example.invalid`))
 assert.equal(sql("SELECT count(*) FROM private.user_access WHERE active AND role_code='admin' AND scope_mode='global';").trim(),'1')
 ok('Bootstrap explícito crea un único global; repetición denegada sin otra cuenta')
 const code=await generateCode(email);const initial=await verify(code);assert.equal(initial.status,200)
 const reused=await verify(code);assert.ok(reused.status>=400&&reused.status<500)
 const invalid=await verify('invalid-code');assert.ok(invalid.status>=400&&invalid.status<500)
 ok('Código válido emite JWT real; código consumido o inválido se rechaza')
 const token=initial.data.access_token
 assert.equal((await rpc('my_access',token)).data.status,'denied','Debe registrar sesión antes de acceder')
 const started=await rpc('start_session',token);assert.equal(started.status,204,JSON.stringify(started.data))
 assert.deepEqual((await rpc('my_access',token)).data,{status:'active',role:'admin',scope_mode:'global'})
 const sid=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString()).session_id
 sql(`UPDATE private.browser_sessions SET last_activity_at=statement_timestamp()-interval '23 hours' WHERE session_id=${literal(sid)};`)
 const before=sql(`SELECT last_activity_at FROM private.browser_sessions WHERE session_id=${literal(sid)};`).trim()
 await rpc('my_access',token);await rpc('start_session',token)
 assert.equal(sql(`SELECT last_activity_at FROM private.browser_sessions WHERE session_id=${literal(sid)};`).trim(),before)
 assert.equal((await rpc('touch_session',token)).status,204)
 assert.notEqual(sql(`SELECT last_activity_at FROM private.browser_sessions WHERE session_id=${literal(sid)};`).trim(),before)
 ok('Registro y consultas pasivas no renuevan actividad; sólo touch_session la renueva')
 sql(`UPDATE private.browser_sessions SET last_activity_at=statement_timestamp()-interval '24 hours' WHERE session_id=${literal(sid)};`)
 assert.equal((await rpc('my_access',token)).data.status,'denied')
 assert.equal((await rpc('touch_session',token)).status,403)
 assert.equal((await rpc('start_session',token)).status,403)
 const renewed=await request('/auth/v1/token?grant_type=refresh_token',k.public,{refresh_token:initial.data.refresh_token})
 assert.equal(renewed.status,200);assert.equal((await rpc('my_access',renewed.data.access_token)).data.status,'denied')
 ok('A las 24h servidor deniega acceso, actividad y registro; refresh Auth no revive la sesión')
 const next=await login(email);assert.equal((await rpc('my_access',next.access_token)).data.status,'active')
 const global=next.access_token
 sql(`BEGIN;INSERT INTO public.cities(id,code,name) VALUES(${literal(city)},'AUTH_TEST','Ciudad ficticia');INSERT INTO public.zones(id,city_id,code,name) VALUES(${literal(zone)},${literal(city)},'AUTH','Zona ficticia');COMMIT;`)
 for(const role of ['admin','supervisor','field']){
  const alias=`${role}-${suffix}@example.invalid`;const u=await authAdmin('admin/users',{email:alias,email_confirm:true});ids.push(u.id)
  assert.equal((await rpc('admin_set_user_access',global,{target_user:u.id,new_role:role,new_scope:'zones',enabled:true,zone_ids:[zone],reason:'Prueba ficticia de autenticación por rol'})).status,204)
  await new Promise(resolve=>setTimeout(resolve,1200))
  const s=await login(alias);assert.deepEqual((await rpc('my_access',s.access_token)).data,{status:'active',role,scope_mode:'zones'})
  assert.equal((await rpc('admin_set_user_access',s.access_token,{target_user:u.id,new_role:'admin',new_scope:'global',enabled:true,zone_ids:[],reason:'Intento de escalamiento'})).status,403)
  assert.equal((await rpc('admin_set_user_access',global,{target_user:u.id,new_role:role,new_scope:'zones',enabled:false,zone_ids:[zone],reason:'Desactivación ficticia'})).status,204)
  assert.equal((await rpc('my_access',s.access_token)).data.status,'denied');await assert.rejects(generateCode(alias))
 }
 ok('Global, zonal, supervisor y campo resuelven su acceso; inactivos no ingresan ni escalan')
 assert.equal((await rpc('end_session',global)).status,204)
 assert.equal((await rpc('my_access',global)).data.status,'denied');assert.equal((await rpc('start_session',global)).status,403)
 assert.equal((await request('/auth/v1/logout?scope=local',global,{})).status,204)
 assert.equal((await rpc('my_access',global)).data.status,'denied')
 ok('Cerrar sesión revoca autorización de aplicación y luego la sesión Auth real')
}catch(error){failure=error;console.error(error.message)}finally{
 try{
  if(ids.length){const array=`ARRAY[${ids.map(literal).join(',')}]::uuid[]`
   sql(`BEGIN; DELETE FROM private.user_zones WHERE user_id=ANY(${array});DELETE FROM private.user_access WHERE user_id=ANY(${array});DELETE FROM private.audit_events WHERE actor_id=ANY(${array});DELETE FROM public.profiles WHERE id=ANY(${array});DELETE FROM public.zones WHERE id=${literal(zone)};DELETE FROM public.cities WHERE id=${literal(city)};DELETE FROM private.audit_events WHERE entity_id=ANY(${array}::text[]) OR entity_id IN (${literal(city)},${literal(zone)}) OR changes->'before'->>'user_id'=ANY(${array}::text[]) OR changes->'after'->>'user_id'=ANY(${array}::text[]);COMMIT;`)
   for(const id of ids){const r=await fetch(api+'/auth/v1/admin/users/'+id,{method:'DELETE',headers:{apikey:k.service,Authorization:`Bearer ${k.service}`}});assert.equal(r.status,200)}
  }
  assert.equal(sql('SELECT count(*) FROM auth.users;SELECT count(*) FROM auth.sessions;SELECT count(*) FROM private.browser_sessions;SELECT count(*) FROM public.profiles;').trim(),'0\n0\n0\n0')
  ok('Limpieza completa: cero cuentas, sesiones Auth y sesiones de aplicación de prueba')
 }catch{failure ||= Error('Limpieza incompleta');console.error('Revisar limpieza local antes de continuar')}
}
writeFileSync('docs/fase-2/AUTH_RESULTADOS.json',JSON.stringify({verified_at:new Date().toISOString(),passed:!failure,groups:passed,failure:failure?.message},null,2)+'\n')
if(failure)process.exitCode=1
