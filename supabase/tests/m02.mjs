/* global process,console */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { fixtures } from './m02-fixtures.mjs'
import { sql,literal } from '../scripts/local-db.mjs'
if(process.env.MAPEO_M02_ALLOW_FIXTURES!=='LOCAL_DESECHABLE_AUTORIZADO')throw Error('Se requiere autorización explícita de fixtures locales.')
const f=await fixtures(),{actors:a,zones:[za,zb],rpc,http}=f,passed=[]
const ok=name=>{passed.push(name);console.log('OK: '+name)}
const data=(name='PDV ficticio',address='Calle ficticia 1')=>({name,address,business_reference:null,latitude:null,longitude:null})
const save=(actor,zone,payload=data(),extra={})=>rpc('m02_save_store',actor,{target:null,zone,chain:null,data:payload,enabled:true,expected_version:null,operation_key:randomUUID(),reason:'Prueba ficticia M02',duplicate_reason:null,...extra})
const request=(actor,zone,payload=data(),key=randomUUID())=>rpc('m02_request_store',actor,{zone,chain:null,data:payload,operation_key:key})
const decide=(actor,id,decision='approved',extra={})=>rpc('m02_decide_request',actor,{request:id,decision,reason:'Decisión ficticia M02',existing_store:null,operation_key:randomUUID(),duplicate_reason:null,...extra})
const grant=(actor,store,user,kind,enabled=true)=>rpc('m02_set_store_access',actor,{store,target_user:user.id,kind,enabled,reason:'Asignación ficticia M02'})
async function success(p,status=200){const r=await p;assert.equal(r.status,status,JSON.stringify(r.data));return r.data}
async function denied(p){const r=await p;assert.ok(r.status>=400&&r.status<500,JSON.stringify(r));return r}
async function stores(actor){return success(http('/rest/v1/stores?select=id',actor.token))}
let failure
try{
 const chain=await success(rpc('m02_save_chain',a.global,{target:null,chain_name:'Cadena ficticia M02',enabled:true,expected_version:null,operation_key:randomUUID(),reason:'Catálogo ficticio'}))
 await denied(rpc('m02_save_chain',a.zonalA,{target:null,chain_name:'Prohibida',enabled:true,expected_version:null,operation_key:randomUUID(),reason:'Intento'}))
 await denied(rpc('m02_save_chain',a.global,{target:null,chain_name:'  CADENA   FICTICIA M02 ',enabled:true,expected_version:null,operation_key:randomUUID(),reason:'Duplicada'}))
 const sa=await success(save(a.global,za,data(),{chain})),sb=await success(save(a.global,zb,data('PDV otra zona','Calle B'))),other=await success(save(a.zonalA,za,data('PDV vecino','Calle A 2')))
 assert.equal((await stores(a.global)).length,3);assert.equal((await stores(a.zonalA)).length,2);assert.equal((await stores(a.zonalB)).length,1);assert.equal((await stores(a.fieldA)).length,0)
 await denied(save(a.zonalA,zb));await denied(save(a.supervisorA,za));await denied(save(a.fieldA,za))
 for(const actor of Object.values(a)){await denied(http('/rest/v1/stores',actor.token,{zone_id:za,name:'Directo',address:'No'},'POST'));await denied(http('/rest/v1/stores?id=eq.'+sa,actor.token,{active:false},'PATCH'));await denied(http('/rest/v1/stores?id=eq.'+sa,actor.token,undefined,'DELETE'))}
 ok('Catálogos globales, PDV zonales y bloqueo DML directo para todos los roles')
 await success(grant(a.global,sa,a.supervisorA,'supervisor'),204);await success(grant(a.global,sa,a.fieldA,'field'),204)
 assert.deepEqual((await stores(a.supervisorA)).map(s=>s.id),[sa]);assert.deepEqual((await stores(a.fieldA)).map(s=>s.id),[sa]);assert.equal((await stores(a.fieldOther)).length,0)
 for(const actor of [a.zonalA,a.supervisorA,a.fieldA])await denied(grant(actor,other,actor,actor.role==='supervisor'?'supervisor':'field'))
 await denied(grant(a.global,sa,a.fieldB,'field'));await denied(rpc('m02_assignment_candidates',a.zonalA,{zone:za}))
 assert.equal((await success(rpc('m02_store_candidates',a.fieldOther,{zone:za,data:data(),excluding:null}))).length,0)
 await denied(rpc('m02_store_candidates',a.zonalA,{zone:zb,data:data(),excluding:null}))
 await denied(rpc('admin_set_user_access',a.fieldA,{target_user:a.fieldA.id,new_role:'admin',new_scope:'global',enabled:true,zone_ids:[],reason:'Escalar'}))
 ok('Responsabilidades y concesiones explícitas; sin autoasignación, filtración ni escalamiento')
 await denied(save(a.global,za,{...data('Malas coordenadas'),latitude:10}));await denied(save(a.global,za,{...data('Fuera de rango'),latitude:91,longitude:1}));await denied(save(a.global,za,{...data('Campo extra'),role:'admin'}))
 await denied(save(a.global,za,data()));const duplicate=await success(save(a.global,za,data(),{duplicate_reason:'Dos unidades legítimas en el mismo edificio'}));assert.notEqual(duplicate,sa)
 const similar=await success(save(a.global,za,data('PDV ficticio sucursal','Calle distinta 50')));assert.ok(similar)
 ok('Duplicados y validaciones de payload');const key=randomUUID(),idem=await success(save(a.global,za,data('Idempotente','Calle 8'),{operation_key:key}));assert.equal(await success(save(a.global,za,data('Idempotente','Calle 8'),{operation_key:key})),idem)
 await denied(save(a.global,za,data('Otro','Calle 8'),{operation_key:key}))
 ok('Creación idempotente verificada');const updated=()=>save(a.global,za,data('PDV editado'),{target:sa,expected_version:1,chain,enabled:false})
 await success(updated());ok('Actualización de PDV verificada');await denied(updated());assert.equal((await stores(a.fieldA)).length,1)
 assert.equal(sql(`SELECT active,row_version FROM public.stores WHERE id=${literal(sa)};`).trim(),'f|2')
 await denied(save(a.global,zb,data('Cambio territorial'),{target:sa,expected_version:2}));await denied(save(a.zonalB,zb,data('Robo'),{target:sa,expected_version:2}))
 await success(grant(a.global,sa,a.fieldA,'field',false),204);assert.equal((await stores(a.fieldA)).length,0)
 assert.equal(sql(`SELECT count(*) FROM private.store_access_grants WHERE store_id=${literal(sa)} AND revoked_at IS NOT NULL;`).trim(),'1')
 ok('Validaciones, duplicados justificados, idempotencia, versiones y desactivación con historial')
 const rk=randomUUID(),r=await success(request(a.fieldOther,za,data('Solicitud nueva','Calle solicitud'),rk));assert.equal(await success(request(a.fieldOther,za,data('Solicitud nueva','Calle solicitud'),rk)),r)
 await denied(request(a.fieldOther,za,data('Distinta','Calle solicitud'),rk));await denied(request(a.fieldA,zb))
 assert.equal((await success(http('/rest/v1/store_requests?select=id',a.fieldA.token))).length,0)
 await denied(decide(a.supervisorA,r));await denied(decide(a.zonalB,r));await denied(decide(a.zonalA,r,'rejected',{reason:''}))
 const own=await success(request(a.zonalA,za,data('Solicitud propia','Calle propia')));await denied(decide(a.zonalA,own))
 const decisionKey=randomUUID(),approved=await success(decide(a.zonalA,r,'approved',{operation_key:decisionKey}));assert.equal(await success(decide(a.zonalA,r,'approved',{operation_key:decisionKey})),approved);await denied(decide(a.global,r))
 assert.equal((await stores(a.fieldOther)).length,0,'Aprobar no concede acceso');assert.equal(sql(`SELECT status,store_id FROM public.store_requests WHERE id=${literal(r)};`).trim(),`approved|${approved}`)
 const reject=await success(request(a.supervisorA,za,data('Rechazar','Calle R')));await success(decide(a.zonalA,reject,'rejected'));assert.equal(sql(`SELECT status,reason IS NOT NULL FROM public.store_requests WHERE id=${literal(reject)};`).trim(),'rejected|t')
 const link=await success(request(a.fieldOther,za,data('PDV vecino','Calle A 2')));await denied(decide(a.zonalA,link,'approved',{existing_store:sb}));assert.equal(await success(decide(a.zonalA,link,'approved',{existing_store:other})),other)
 const race=await success(request(a.supervisorA,za,data('Concurrente','Calle C')));const results=await Promise.all([decide(a.global,race),decide(a.zonalA,race,'rejected')]);assert.equal(results.filter(r=>r.status===200).length,1);assert.equal(results.filter(r=>r.status===409).length,1)
 ok('Solicitudes: ámbito, autoría, aprobación/rechazo, vínculo existente y concurrencia sin doble creación')
 const history=await success(rpc('m02_store_history',a.global,{store:sa}));assert.ok(history.some(h=>h.reason&&h.changes));const limited=await success(rpc('m02_store_history',a.supervisorA,{store:sa}));assert.ok(limited.every(h=>!h.reason&&!h.changes));await denied(rpc('m02_store_history',a.fieldB,{store:sa}))
 assert.equal(sql("SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relname IN ('chains','stores','store_requests','supervisor_stores','store_access_grants') AND n.nspname IN ('private','public') AND c.relrowsecurity AND c.relforcerowsecurity;").trim(),'5')
 assert.equal(sql("SELECT rolcanlogin OR rolbypassrls OR rolcreaterole OR rolsuper FROM pg_roles WHERE rolname='mapeo_catalog_writer';").trim(),'f')
 const listing=await success(rpc('m02_list_stores',a.zonalB,{search_text:'',zone_filter:null,chain_filter:null,independent:false,status_filter:'all',page:0}));assert.equal(listing.total,1);assert.equal(listing.rows[0].id,sb)
 sql(`UPDATE private.user_access SET active=false WHERE user_id=${literal(a.supervisorA.id)};`);assert.equal((await stores(a.supervisorA)).length,0);await denied(request(a.supervisorA,za))
 ok('Auditoría, historial limitado, RLS forzada, paginación autorizada e inactividad administrativa')
 await denied(http('/rest/v1/stores?select=id'))
 const filtered=await success(rpc('m02_list_stores',a.global,{search_text:'PDV vecino',zone_filter:za,chain_filter:null,independent:true,status_filter:'active',page:0}));assert.equal(filtered.total,1);assert.equal(filtered.rows[0].id,other)
 await success(grant(a.global,other,a.fieldA,'field'),204)
 sql(`UPDATE private.store_access_grants SET assigned_at=statement_timestamp()-interval '2 days',expires_at=statement_timestamp()-interval '1 day' WHERE store_id=${literal(other)} AND user_id=${literal(a.fieldA.id)} AND revoked_at IS NULL;`)
 assert.equal((await stores(a.fieldA)).length,0)
 await success(grant(a.global,other,a.fieldA,'field'),204);assert.equal((await stores(a.fieldA)).length,1);await success(grant(a.global,other,a.fieldA,'field',false),204)
 await success(rpc('m02_save_chain',a.global,{target:chain,chain_name:'Cadena ficticia M02',enabled:false,expected_version:1,operation_key:randomUUID(),reason:'Desactivación de cadena ficticia'}))
 await denied(save(a.global,za,data('Cadena inactiva','Calle nueva'),{chain}))
 sql(`DO $test$ BEGIN
  BEGIN INSERT INTO public.stores(zone_id,name,address,created_by,creation_key) VALUES('${randomUUID()}','FK ficticia','Calle',${literal(a.global.id)},'${randomUUID()}');RAISE EXCEPTION 'FK no protegida';EXCEPTION WHEN foreign_key_violation THEN NULL;END;
  BEGIN INSERT INTO public.stores(zone_id,name,address,latitude,created_by,creation_key) VALUES(${literal(za)},'Parcial ficticia','Calle',1,${literal(a.global.id)},'${randomUUID()}');RAISE EXCEPTION 'Coordenadas sin constraint';EXCEPTION WHEN check_violation THEN NULL;END;
  BEGIN DELETE FROM public.zones WHERE id=${literal(za)};RAISE EXCEPTION 'Territorio borrado';EXCEPTION WHEN foreign_key_violation THEN NULL;END;
 END;$test$;`)
 ok('Anon denegado, filtros, expiración/reconcesión, cadena inactiva, FK y constraints SQL')

}catch(e){failure=e;console.error(e.stack)}finally{try{await f.cleanup();ok('Limpieza: cero cuentas y sesiones ficticias activas')}catch(e){failure||=e;console.error(e.stack)}}
writeFileSync('docs/fase-2/M02_RESULTADOS.json',JSON.stringify({verified_at:new Date().toISOString(),passed:!failure,groups:passed,failure:failure?.message},null,2)+'\n');if(failure)process.exitCode=1
