/* global process,console */
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {writeFileSync} from 'node:fs'
import {planningFixtures} from './m03-fixtures.mjs'
import {sql,literal} from '../scripts/local-db.mjs'
const f=await planningFixtures(),{actors:a,stores:[s0,s1],rpc,http}=f,groups=[]
const pass=x=>{groups.push(x);console.log('OK: '+x)}
async function yes(p,status=200){const r=await p;assert.equal(r.status,status,JSON.stringify(r.data));return r.data}
async function no(p){const r=await p;assert.ok(r.status>=400&&r.status<500,JSON.stringify(r));return r}
const body=(extra={})=>({target:null,worker:a.fieldA.id,store:s0,service_date:'2026-11-02',start_local:'09:00',end_local:'10:00',activities:['audit'],notes:'Tarea ficticia',exception_reason:null,expected_version:null,operation_key:randomUUID(),reason:'Planificación ficticia',...extra})
const save=(actor,extra={})=>rpc('m03_save_assignment',actor,body(extra))
const agenda=(actor,extra={})=>rpc('m03_agenda',actor,{date_from:'2026-11-01',date_to:'2026-11-30',worker_filter:null,zone_filter:null,status_filter:'all',page:0,...extra})
const stop=(store=s0,start='09:00',end='10:00')=>({store,start,end,activities:['audit'],notes:''})
const tpl=(extra={})=>({target:null,worker:a.fieldA.id,template_name:'Ruta recurrente ficticia',days:[1,3],stops:[stop()],enabled:true,expected_version:null,operation_key:randomUUID(),reason:'Plantilla ficticia',...extra})
let failure
try{
 const input=body(),id=await yes(rpc('m03_save_assignment',a.global,input));assert.equal(await yes(rpc('m03_save_assignment',a.global,input)),id)
 assert.equal((await yes(agenda(a.fieldA))).total,1);assert.equal((await yes(agenda(a.fieldOther))).total,0);assert.equal((await yes(agenda(a.zonalB))).total,0);assert.equal((await yes(agenda(a.supervisorA))).total,1);await no(save(a.fieldA));await no(save(a.zonalB));await no(save(a.supervisorB))
 await no(http('/rest/v1/assignments',a.global.token,{route_run_id:randomUUID()},'POST'));await no(http('/rest/v1/assignments?id=eq.'+id,a.fieldA.token,{status:'cancelled'},'PATCH'));await no(rpc('m03_options',a.fieldA))
 pass('Creación idempotente; RLS por zona/equipo/propietario y sin escritura de campo')
 const bid=await yes(save(a.zonalB,{worker:a.fieldB.id,store:f.stores[2]}));await no(save(a.zonalA,{target:bid,worker:a.fieldB.id,store:f.stores[2],expected_version:1}));assert.equal((await yes(agenda(a.fieldB))).total,1)
 const context=await yes(rpc('m03_visit_context',a.fieldB,{assignment:bid}));assert.equal(context.name,'PDV planificación ficticio 2')
 pass('Zonal planifica en su zona; campo B sólo consulta su propia ruta')
 await no(save(a.global,{store:s1,start_local:'09:30',end_local:'10:30',exception_reason:'Intento admin sin supervisor'}));await no(save(a.supervisorA,{store:s1,start_local:'09:30',end_local:'10:30',exception_reason:'Apoyo temporal'}));await no(save(a.global,{start_local:'10:30',end_local:'11:00'}))
 await no(save(a.global,{start_local:'11:00',end_local:'10:00'}));await no(save(a.global,{start_local:'23:00',end_local:'24:00'}));await no(save(a.supervisorA,{worker:a.fieldB.id,store:s0}));await no(save(a.global,{worker:a.fieldB.id,store:s0}));await no(save(a.supervisorA,{store:s1}))
 const moved=body({target:id,service_date:'2026-11-03',expected_version:1,activities:['audit','promotion']});await yes(rpc('m03_save_assignment',a.supervisorA,moved));await no(save(a.global,{target:id,expected_version:1}));await yes(save(a.supervisorA,{target:id,service_date:'2026-11-03',expected_version:2,activities:['audit']}));const cancelled={target:id,expected_version:3,operation_key:randomUUID(),reason:'Cancelación ficticia'};await yes(rpc('m03_cancel_assignment',a.zonalA,cancelled),204);await yes(rpc('m03_cancel_assignment',a.zonalA,cancelled),204);await no(save(a.global,{target:id,expected_version:4}));assert.equal(sql(`SELECT status,row_version FROM public.assignments WHERE id=${literal(id)}`).trim(),'cancelled|4')
 pass('Ventanas, duplicados, reprogramación con versión y cancelación auditada')
 const today=sql("SELECT (statement_timestamp() AT TIME ZONE 'America/Guayaquil')::date").trim();const ex=await yes(save(a.supervisorA,{store:s1,service_date:today,exception_reason:'Cobertura temporal ficticia'}));await no(rpc('m03_visit_context',a.fieldA,{assignment:ex}));assert.deepEqual(await yes(http('/rest/v1/stores?id=eq.'+s1,a.fieldA.token)),[])
 const grants=sql(`SELECT count(*) FROM private.store_access_grants WHERE store_id=${literal(s1)}`).trim();assert.equal(grants,'0')
 sql(`UPDATE public.assignments SET window_start=statement_timestamp()-interval '10 minutes',window_end=statement_timestamp()+interval '10 minutes' WHERE id=${literal(ex)}`)
 assert.equal((await yes(rpc('m03_visit_context',a.fieldA,{assignment:ex}))).name,'PDV planificación ficticio 1');await no(rpc('m03_visit_context',a.fieldOther,{assignment:ex}));await no(rpc('m03_visit_context',a.fieldA,{assignment:id}))
 await yes(rpc('m02_set_store_access',a.global,{store:s1,target_user:a.supervisorA.id,kind:'supervisor',enabled:false,reason:'Revocación ficticia'}),204);await no(rpc('m03_visit_context',a.fieldA,{assignment:ex}));await yes(rpc('m02_set_store_access',a.global,{store:s1,target_user:a.supervisorA.id,kind:'supervisor',enabled:true,reason:'Restauración ficticia'}),204)
 sql(`UPDATE private.supervisor_workers SET revoked_at=statement_timestamp() WHERE worker_id=${literal(a.fieldA.id)} AND revoked_at IS NULL`);await no(rpc('m03_visit_context',a.fieldA,{assignment:ex}));assert.equal((await yes(agenda(a.supervisorA))).total,0)
 sql(`INSERT INTO private.supervisor_workers(supervisor_id,worker_id) VALUES(${literal(a.supervisorA.id)},${literal(a.fieldA.id)})`)
 await yes(rpc('m03_cancel_assignment',a.global,{target:ex,expected_version:1,operation_key:randomUUID(),reason:'Fin de apoyo ficticio'}),204);await no(rpc('m03_visit_context',a.fieldA,{assignment:ex}))
 pass('Excepción sólo por visita/ventana; sin concesión permanente; revocación de equipo y responsabilidad efectiva')
 const template=await yes(rpc('m03_save_template',a.supervisorA,tpl()));await no(rpc('m03_save_template',a.supervisorA,tpl({stops:[stop(s1)]})));await no(rpc('m03_save_template',a.global,tpl({days:[0]})))
 const generation={template,date_from:'2026-11-09',date_to:'2026-11-15',operation_key:randomUUID(),reason:'Generación ficticia'};const generated=await yes(rpc('m03_generate',a.supervisorA,generation));assert.equal(generated.length,2);assert.deepEqual(await yes(rpc('m03_generate',a.supervisorA,{...generation,operation_key:randomUUID()})),generated)
 const modified=await yes(rpc('m03_save_template',a.supervisorA,tpl({target:template,expected_version:1,stops:[stop(s0,'11:00','12:00')]})));assert.notEqual(modified,template);assert.equal(sql(`SELECT active FROM public.route_templates WHERE id=${literal(template)}`).trim(),'f');assert.equal(sql(`SELECT (window_start AT TIME ZONE 'America/Guayaquil')::time FROM public.assignments WHERE id=${literal(generated[0])}`).trim(),'09:00:00')
 const race=await Promise.all([save(a.global,{service_date:'2026-11-20'}),save(a.supervisorA,{service_date:'2026-11-20'})]);assert.equal(race.filter(r=>r.status===200).length,1);assert.equal(race.filter(r=>r.status===409).length,1)
 await yes(rpc('m02_set_store_access',a.global,{store:s0,target_user:a.fieldA.id,kind:'field',enabled:false,reason:'Revocar concesión ficticia'}),204);await no(rpc('m03_generate',a.supervisorA,{...generation,template:modified,date_from:'2026-11-23',date_to:'2026-11-29',operation_key:randomUUID()}));await no(rpc('m03_visit_context',a.fieldA,{assignment:generated[0]}))
 await yes(rpc('m02_set_store_access',a.global,{store:s0,target_user:a.fieldOther.id,kind:'field',enabled:true,reason:'Reasignación ficticia'}),204)
 const reassigned=await yes(save(a.supervisorA,{worker:a.fieldOther.id,service_date:'2026-11-22'}));await yes(save(a.global,{target:reassigned,worker:a.fieldB.id,store:f.stores[2],service_date:'2026-11-22',expected_version:1}))
 assert.equal((await yes(agenda(a.fieldOther,{date_from:'2026-11-22',date_to:'2026-11-22'}))).total,0);assert.equal((await yes(agenda(a.fieldB,{date_from:'2026-11-22',date_to:'2026-11-22'}))).total,1)
 for(const table of ['assignments','assignment_items','route_runs','route_templates','route_template_stops']){const denied=await http('/rest/v1/'+table,a.fieldA.token,{},'POST');assert.equal(denied.status,403);assert.equal(denied.data.code,'42501')}
 pass('Reasignación entre trabajador/PDV y DML directo denegado en todas las tablas públicas')
 const history=await yes(rpc('m03_history',a.fieldA,{assignment:id}));assert.ok(history.some(x=>x.reason==='Cancelación ficticia'));await no(rpc('m03_history',a.fieldB,{assignment:id}));assert.equal(sql("SELECT count(*) FROM pg_class WHERE relname IN('assignments','assignment_items','route_runs','route_templates','route_template_stops','planning_operations') AND relrowsecurity AND relforcerowsecurity").trim(),'6')
 pass('Rutas diarias/recurrentes, versiones de plantilla, generación idempotente, concurrencia y auditoría')
 await no(http('/rest/v1/assignments?select=id'))
 assert.deepEqual(await yes(http('/rest/v1/route_templates?select=id',a.fieldA.token)),[])
 const before=sql('SELECT count(*) FROM public.assignments').trim()
 await no(rpc('m03_generate',a.global,{...generation,template:modified,date_from:'2026-11-01',date_to:'2026-12-31',operation_key:randomUUID()}));assert.equal(sql('SELECT count(*) FROM public.assignments').trim(),before)
 // Una ventana inválida falla incluso en escritura directa de mantenimiento (constraint de servidor).
 sql(`DO $test$ BEGIN BEGIN UPDATE public.assignments SET window_end=window_end+interval '1 day' WHERE id=${literal(generated[0])};RAISE EXCEPTION 'Ventana sin protección';EXCEPTION WHEN check_violation THEN NULL;END;END;$test$;`)
 // Un PDV no se mueve de zona con planificación o plantilla vigente.
 sql(`DO $test$ BEGIN BEGIN UPDATE public.stores SET zone_id=${literal(f.zones[1])} WHERE id=${literal(s0)};RAISE EXCEPTION 'Territorio alterado';EXCEPTION WHEN check_violation THEN NULL;END;END;$test$;`)
 // Reasignar el trabajador a otro supervisor no transfiere la excepción histórica.
 const reex=await yes(save(a.supervisorA,{store:s1,service_date:today,worker:a.fieldOther.id,exception_reason:'Apoyo de otra persona'}))
 sql(`UPDATE public.assignments SET window_start=statement_timestamp()-interval '1 minute',window_end=statement_timestamp()+interval '1 minute' WHERE id=${literal(reex)};UPDATE private.supervisor_workers SET revoked_at=statement_timestamp() WHERE worker_id=${literal(a.fieldOther.id)} AND revoked_at IS NULL;INSERT INTO private.user_zones(user_id,zone_id) VALUES(${literal(a.supervisorB.id)},${literal(f.zones[0])});INSERT INTO private.supervisor_workers(supervisor_id,worker_id) VALUES(${literal(a.supervisorB.id)},${literal(a.fieldOther.id)});`)
 await no(rpc('m03_visit_context',a.fieldOther,{assignment:reex}));await no(save(a.supervisorA,{worker:a.fieldOther.id,store:s1,exception_reason:'Intento tras cambio de equipo'}))
 pass('Anon, plantillas privadas, límites, ventana/territorio protegidos y cambio real de supervisor')

}catch(e){failure=e;console.error(e.stack)}finally{try{await f.cleanup();pass('Limpieza completa de planificación, cuentas y sesiones ficticias')}catch(e){failure||=e;console.error(e.stack)}}
writeFileSync('docs/fase-2/M03_RESULTADOS.json',JSON.stringify({at:new Date().toISOString(),passed:!failure,groups,failure:failure?.message},null,2)+'\n');if(failure)process.exitCode=1
