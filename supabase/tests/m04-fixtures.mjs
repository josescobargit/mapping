/* global process,fetch,Buffer */
import assert from 'node:assert/strict'
import {randomUUID}from'node:crypto'
import{deflateSync}from'node:zlib'
import{cleanupReviewFixtures}from'./m05-cleanup.mjs'
import{planningFixtures}from'./m03-fixtures.mjs'
import{sql,literal,api,localKeys}from'../scripts/local-db.mjs'
export const definition={fields:[{key:'observations',label:'Observaciones',kind:'text',required_for:['complete','partial']}],lines:[{kind:'product',reference:'FICTICIO-01',label:'Producto ficticio',unit:'unidad',planned:2},{kind:'material',reference:'MAT-FICTICIO',label:'Material ficticio',unit:'pieza',planned:1}],min_before:1,min_after:1}
function pngChunk(type,data){const tag=Buffer.from(type),length=Buffer.alloc(4);length.writeUInt32BE(data.length);let crc=0xffffffff;for(const byte of Buffer.concat([tag,data])){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}const end=Buffer.alloc(4);end.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([length,tag,data,end])}
const header=Buffer.alloc(13);header.writeUInt32BE(32,0);header.writeUInt32BE(32,4);header[8]=8;header[9]=6
const pixels=Buffer.alloc(32*(1+32*4));for(let y=0;y<32;y++)for(let x=0;x<32;x++){const offset=y*(1+32*4)+1+x*4;pixels[offset]=220;pixels[offset+1]=225;pixels[offset+2]=230;pixels[offset+3]=255}
export const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),pngChunk('IHDR',header),pngChunk('IDAT',deflateSync(pixels)),pngChunk('IEND',Buffer.alloc(0))])

export async function executionFixtures(){
 if(process.env.MAPEO_M04_ALLOW_FIXTURES!=='LOCAL_DESECHABLE_AUTORIZADO')throw Error('Autoriza fixtures M04 locales.')
 const old=process.env.MAPEO_M03_ALLOW_FIXTURES;process.env.MAPEO_M03_ALLOW_FIXTURES='LOCAL_DESECHABLE_AUTORIZADO';const f=await planningFixtures();if(old===undefined)delete process.env.MAPEO_M03_ALLOW_FIXTURES;else process.env.MAPEO_M03_ALLOW_FIXTURES=old
 const ids=Object.values(f.actors).map(x=>x.id),arr=`ARRAY[${ids.map(literal)}]::uuid[]`,keys=localKeys(),created=[]
 async function storage(path,actor,body,method='POST',mime='application/json'){const r=await fetch(api+'/storage/v1/'+path,{method,headers:{apikey:keys.public,Authorization:`Bearer ${actor.token}`,'Content-Type':mime},body:body===undefined?undefined:mime==='application/json'?JSON.stringify(body):body});return{status:r.status,data:await r.text()}}
 async function cleanup(){
 await cleanupReviewFixtures(ids)
 const paths=JSON.parse(sql(`SELECT coalesce(json_agg(e.object_path),'[]') FROM public.evidence e JOIN public.activity_executions a ON a.id=e.activity_id JOIN public.visits v ON v.id=a.visit_id WHERE v.worker_id=ANY(${arr})`));if(paths.length){const r=await fetch(api+'/storage/v1/object/mapeo-evidence',{method:'DELETE',headers:{apikey:keys.service,Authorization:`Bearer ${keys.service}`,'Content-Type':'application/json'},body:JSON.stringify({prefixes:paths})});assert.equal(r.status,200)}
 sql(`BEGIN;CREATE TEMP TABLE m04_cleanup_ids ON COMMIT DROP AS SELECT id::text FROM public.visits WHERE worker_id=ANY(${arr}) UNION SELECT a.id::text FROM public.activity_executions a JOIN public.visits v ON v.id=a.visit_id WHERE v.worker_id=ANY(${arr}) UNION SELECT id::text FROM public.form_versions WHERE created_by=ANY(${arr})
 UNION SELECT t.id::text FROM public.form_templates t JOIN public.form_versions fv ON fv.template_id=t.id WHERE fv.created_by=ANY(${arr})
 UNION SELECT g.id::text FROM public.gps_events g JOIN public.visits v ON v.id=g.visit_id WHERE v.worker_id=ANY(${arr})
 UNION SELECT e.id::text FROM public.gps_exceptions e JOIN public.gps_events g ON g.id=e.gps_event_id JOIN public.visits v ON v.id=g.visit_id WHERE v.worker_id=ANY(${arr})
 UNION SELECT e.id::text FROM public.evidence e WHERE e.uploaded_by=ANY(${arr})
 UNION SELECT q.id::text FROM public.activity_quantities q JOIN public.activity_executions a ON a.id=q.activity_id JOIN public.visits v ON v.id=a.visit_id WHERE v.worker_id=ANY(${arr})
 UNION SELECT id::text FROM public.execution_incidents WHERE created_by=ANY(${arr});
 DELETE FROM private.execution_operations WHERE actor_id=ANY(${arr});DELETE FROM public.gps_exceptions WHERE gps_event_id IN(SELECT g.id FROM public.gps_events g JOIN public.visits v ON v.id=g.visit_id WHERE v.worker_id=ANY(${arr}));DELETE FROM public.gps_events WHERE visit_id IN(SELECT id FROM public.visits WHERE worker_id=ANY(${arr}));DELETE FROM public.execution_incidents WHERE visit_id IN(SELECT id FROM public.visits WHERE worker_id=ANY(${arr}));DELETE FROM public.evidence WHERE uploaded_by=ANY(${arr});DELETE FROM public.activity_quantities WHERE activity_id IN(SELECT a.id FROM public.activity_executions a JOIN public.visits v ON v.id=a.visit_id WHERE v.worker_id=ANY(${arr}));DELETE FROM public.activity_executions WHERE visit_id IN(SELECT id FROM public.visits WHERE worker_id=ANY(${arr}));DELETE FROM public.visits WHERE worker_id=ANY(${arr});DELETE FROM public.form_versions WHERE created_by=ANY(${arr});DELETE FROM public.form_templates WHERE NOT EXISTS(SELECT 1 FROM public.form_versions WHERE template_id=form_templates.id);DELETE FROM private.audit_events WHERE entity_id IN(SELECT id FROM m04_cleanup_ids) OR actor_id=ANY(${arr});COMMIT;`)
 await f.cleanup()
 }
 try{
 for(const type of ['audit','promotion']){const r=await f.rpc('m04_publish',f.actors.global,{activity_type:type,form_name:'Formulario ficticio '+type,definition,operation_key:randomUUID(),reason:'Fixture M04'});assert.equal(r.status,200,JSON.stringify(r.data))}
 for(const store of f.stores){const r=await f.rpc('m02_save_store',f.actors.global,{target:store,zone:store===f.stores[2]?f.zones[1]:f.zones[0],chain:null,data:{name:'PDV ejecución ficticio '+store.slice(0,4),address:'Calle ficticia',business_reference:null,latitude:-0.2,longitude:-78.5},enabled:true,expected_version:1,operation_key:randomUUID(),reason:'Coordenadas ficticias M04',duplicate_reason:null});assert.equal(r.status,200,JSON.stringify(r.data))}
 const today=sql("SELECT (statement_timestamp() AT TIME ZONE 'America/Guayaquil')::date").trim()
 for(const [actor,worker,store,exception]of [[f.actors.global,f.actors.fieldA,f.stores[0],null],[f.actors.global,f.actors.fieldB,f.stores[2],null],[f.actors.supervisorA,f.actors.fieldOther,f.stores[1],'Apoyo M03 ficticio']]){
 const r=await f.rpc('m03_save_assignment',actor,{target:null,worker:worker.id,store,service_date:today,start_local:'00:00',end_local:'23:59',activities:['audit'],notes:'Plan ficticio M04',exception_reason:exception,expected_version:null,operation_key:randomUUID(),reason:'Plan de prueba M04'});assert.equal(r.status,200,JSON.stringify(r.data));created.push(r.data)}
 return{...f,assignments:created,storage,cleanup}
 }catch(e){await cleanup();throw e}
}
