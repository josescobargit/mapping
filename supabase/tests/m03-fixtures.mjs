/* global process */
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {fixtures} from './m02-fixtures.mjs'
import {sql,literal} from '../scripts/local-db.mjs'
export async function planningFixtures(){
 if(process.env.MAPEO_M03_ALLOW_FIXTURES!=='LOCAL_DESECHABLE_AUTORIZADO')throw Error('Autoriza fixtures locales explícitamente.')
 const f=await fixtures(),a=f.actors,ids=Object.values(a).map(x=>x.id),arr=`ARRAY[${ids.map(literal)}]::uuid[]`
 const cleanup=async()=>{
  sql(`BEGIN;CREATE TEMP TABLE m03_cleanup_ids ON COMMIT DROP AS SELECT id::text FROM public.assignments WHERE assigned_by=ANY(${arr}) UNION SELECT i.id::text FROM public.assignment_items i JOIN public.assignments a ON a.id=i.assignment_id WHERE a.assigned_by=ANY(${arr}) UNION SELECT id::text FROM public.route_runs WHERE field_user_id=ANY(${arr}) UNION SELECT id::text FROM public.route_templates WHERE field_user_id=ANY(${arr}) UNION SELECT s.id::text FROM public.route_template_stops s JOIN public.route_templates t ON t.id=s.template_id WHERE t.field_user_id=ANY(${arr});
  DELETE FROM private.planning_operations WHERE actor_id=ANY(${arr});DELETE FROM public.assignment_items WHERE assignment_id IN(SELECT id FROM public.assignments WHERE assigned_by=ANY(${arr}));DELETE FROM public.assignments WHERE assigned_by=ANY(${arr});DELETE FROM public.route_runs WHERE field_user_id=ANY(${arr});DELETE FROM public.route_template_stops WHERE template_id IN(SELECT id FROM public.route_templates WHERE field_user_id=ANY(${arr}));UPDATE public.route_templates SET supersedes_id=NULL WHERE field_user_id=ANY(${arr});DELETE FROM public.route_templates WHERE field_user_id=ANY(${arr});DELETE FROM private.audit_events WHERE entity_id IN(SELECT id FROM m03_cleanup_ids);COMMIT;`)
  await f.cleanup()
 }
 try{
 sql(`BEGIN;SET LOCAL app.audit_reason='Equipo ficticio M03';INSERT INTO private.supervisor_workers(supervisor_id,worker_id) VALUES(${literal(a.supervisorA.id)},${literal(a.fieldA.id)}),(${literal(a.supervisorB.id)},${literal(a.fieldB.id)}),(${literal(a.supervisorA.id)},${literal(a.fieldOther.id)});COMMIT;`)
 const stores=[]
 for(const [i,zone]of [[0,f.zones[0]],[1,f.zones[0]],[2,f.zones[1]]]){
  const r=await f.rpc('m02_save_store',a.global,{target:null,zone,chain:null,data:{name:'PDV planificación ficticio '+i,address:'Calle ficticia '+i,business_reference:null,latitude:null,longitude:null},enabled:true,expected_version:null,operation_key:randomUUID(),reason:'Fixture M03',duplicate_reason:null});assert.equal(r.status,200,JSON.stringify(r.data));stores.push(r.data)
  const sup=i===2?a.supervisorB:a.supervisorA;assert.equal((await f.rpc('m02_set_store_access',a.global,{store:r.data,target_user:sup.id,kind:'supervisor',enabled:true,reason:'Fixture M03'})).status,204)
  if(i!==1)assert.equal((await f.rpc('m02_set_store_access',a.global,{store:r.data,target_user:(i===2?a.fieldB:a.fieldA).id,kind:'field',enabled:true,reason:'Fixture M03'})).status,204)
 }
 return {...f,stores,cleanup}
 }catch(e){await cleanup();throw e}
}
