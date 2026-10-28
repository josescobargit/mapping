/* global fetch,AbortSignal,setTimeout */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { verifyLocal,sql,literal,localKeys,api } from '../scripts/local-db.mjs'
import { authAdmin,generateCode } from '../scripts/operator-auth.mjs'
export async function fixtures(){
 verifyLocal();assert.equal(sql('SELECT count(*) FROM auth.users;').trim(),'0','Requiere instancia sin cuentas; no borra datos ajenos')
 const keys=localKeys(),suffix=randomUUID(),city=randomUUID(),zones=[randomUUID(),randomUUID()],actors={},ids=[]
 async function http(path,token=keys.public,body,method=body===undefined?'GET':'POST'){
  const r=await fetch(api+path,{method,headers:{apikey:keys.public,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)}).catch(e=>{throw Error(path.split('?')[0]+': '+e.message)})
  const t=await r.text();return {status:r.status,data:t?JSON.parse(t):null}
 }
 const rpc=(name,actor,body={})=>http('/rest/v1/rpc/'+name,typeof actor==='string'?actor:actor.token,body)
 async function cleanup(){
  if(ids.length){const arr=`ARRAY[${ids.map(literal).join(',')}]::uuid[]`
   sql(`BEGIN;SET LOCAL app.audit_reason='Limpieza de fixtures M02';
   DELETE FROM public.store_requests WHERE requested_by=ANY(${arr}) OR reviewed_by=ANY(${arr});
   DELETE FROM private.supervisor_stores WHERE supervisor_id=ANY(${arr}) OR granted_by=ANY(${arr});
   DELETE FROM private.store_access_grants WHERE user_id=ANY(${arr}) OR granted_by=ANY(${arr});
   DELETE FROM public.stores WHERE created_by=ANY(${arr});DELETE FROM public.chains WHERE created_by=ANY(${arr});
   DELETE FROM private.supervisor_workers WHERE supervisor_id=ANY(${arr}) OR worker_id=ANY(${arr});
   DELETE FROM private.user_zones WHERE user_id=ANY(${arr});DELETE FROM private.user_access WHERE user_id=ANY(${arr});
   DELETE FROM private.audit_events WHERE actor_id=ANY(${arr});DELETE FROM public.profiles WHERE id=ANY(${arr});
   DELETE FROM public.zones WHERE id IN (${zones.map(literal)});DELETE FROM public.cities WHERE id=${literal(city)};
   DELETE FROM private.audit_events WHERE entity_id=ANY(${arr}::text[]) OR entity_id IN (${[city,...zones].map(literal)}) OR changes->'before'->>'user_id'=ANY(${arr}::text[]) OR changes->'after'->>'user_id'=ANY(${arr}::text[]) OR changes->'before'->>'created_by'=ANY(${arr}::text[]) OR changes->'before'->>'requested_by'=ANY(${arr}::text[]) OR changes->'before'->>'granted_by'=ANY(${arr}::text[]);COMMIT;`)
   for(const id of ids){const r=await fetch(api+'/auth/v1/admin/users/'+id,{method:'DELETE',headers:{apikey:keys.service,Authorization:`Bearer ${keys.service}`}});assert.equal(r.status,200)}
  }
  if(!ids.length)sql(`BEGIN;DELETE FROM public.zones WHERE id IN (${zones.map(literal)});DELETE FROM public.cities WHERE id=${literal(city)};DELETE FROM private.audit_events WHERE entity_id IN (${[city,...zones].map(literal)});COMMIT;`)
  assert.equal(sql('SELECT count(*) FROM auth.users;SELECT count(*) FROM auth.sessions;SELECT count(*) FROM private.browser_sessions;').trim(),'0\n0\n0')
 }
 try{
 sql(`BEGIN;SET LOCAL app.audit_reason='Fixtures M02 ficticios';INSERT INTO public.cities(id,code,name) VALUES(${literal(city)},${literal('M02_'+suffix.slice(0,8).toUpperCase())},'Ciudad ficticia M02');INSERT INTO public.zones(id,city_id,code,name) VALUES ${zones.map((z,i)=>`(${literal(z)},${literal(city)},'M02-${i}','Zona ficticia ${i===0?'A':'B'}')`).join(',')};COMMIT;`)
 for(const [name,role,scope,index]of [['global','admin','global',0],['zonalA','admin','zones',0],['zonalB','admin','zones',1],['supervisorA','supervisor','zones',0],['supervisorB','supervisor','zones',1],['fieldA','field','zones',0],['fieldB','field','zones',1],['fieldOther','field','zones',0]]){
  const email=`m02-${name.toLowerCase()}-${suffix}@example.invalid`,u=await authAdmin('admin/users',{email,email_confirm:true});ids.push(u.id);actors[name]={id:u.id,email,role,scope,zone:zones[index]}
  sql(`BEGIN;SET LOCAL app.audit_reason='Identidad ficticia M02';UPDATE public.profiles SET full_name=${literal('Prueba '+name)} WHERE id=${literal(u.id)};UPDATE private.user_access SET role_code=${literal(role)},scope_mode=${literal(scope)},active=true WHERE user_id=${literal(u.id)};${scope==='zones'?`INSERT INTO private.user_zones(user_id,zone_id) VALUES(${literal(u.id)},${literal(zones[index])});`:''}COMMIT;`)
 }
 await new Promise(r=>setTimeout(r,1200))
 for(const a of Object.values(actors)){const r=await http('/auth/v1/verify',keys.public,{token_hash:await generateCode(a.email),type:'magiclink'});assert.equal(r.status,200);a.token=r.data.access_token;assert.equal((await rpc('start_session',a)).status,204)}
 return {actors,city,zones,http,rpc,cleanup}
 }catch(e){await cleanup();throw e}
}
