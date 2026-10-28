/* global process */
import assert from'node:assert/strict'
import{randomUUID}from'node:crypto'
import{executionFixtures,definition,png}from'./m04-fixtures.mjs'
import{sql,literal}from'../scripts/local-db.mjs'
export{png}
export async function reviewFixtures(){
 if(process.env.MAPEO_M05_ALLOW_FIXTURES!=='LOCAL_DESECHABLE_AUTORIZADO')throw Error('Autoriza fixtures M05 locales explícitamente.')
 const old=process.env.MAPEO_M04_ALLOW_FIXTURES;process.env.MAPEO_M04_ALLOW_FIXTURES='LOCAL_DESECHABLE_AUTORIZADO';const f=await executionFixtures();if(old===undefined)delete process.env.MAPEO_M04_ALLOW_FIXTURES;else process.env.MAPEO_M04_ALLOW_FIXTURES=old
 const a=f.actors,gps={latitude:-0.2,longitude:-78.5,accuracy:5,availability:'ok'}
 async function yes(p,status=200){const r=await p;assert.equal(r.status,status,JSON.stringify(r.data));return r.data}
 try{
 await yes(f.rpc('m04_publish',a.global,{activity_type:'implementation',form_name:'Implementación ficticia M05',definition,operation_key:randomUUID(),reason:'Fixture M05'}))
 await yes(f.rpc('m03_save_assignment',a.global,{target:f.assignments[0],worker:a.fieldA.id,store:f.stores[0],service_date:sql("SELECT (statement_timestamp() AT TIME ZONE 'America/Guayaquil')::date").trim(),start_local:'00:00',end_local:'23:59',activities:['audit','implementation'],notes:'Plan ficticio M05',exception_reason:null,expected_version:1,operation_key:randomUUID(),reason:'Fixture M05'}))
 for(const[index,actor]of[[0,a.fieldA],[2,a.fieldOther]]){
  const visit=await yes(f.rpc('m04_checkin',actor,{assignment:f.assignments[index],gps:index===0?gps:{availability:'unavailable'},exception_reason:index===0?null:'GPS ficticio pendiente',operation_key:randomUUID()}))
  const d=await yes(f.rpc('m04_detail',actor,{assignment:f.assignments[index]}))
  for(const activity of d.activities){const outcome=index===2?'not_done':activity.activity_type==='implementation'?'partial':'complete';await yes(f.rpc('m04_save_activity',actor,{activity:activity.id,outcome,answers:outcome==='not_done'?{}:{observations:'Contenido original ficticio M04'},quantities:activity.quantities.map(q=>({id:q.id,actual:outcome==='complete'?Number(q.planned):0,reason:outcome==='complete'?'':'Faltante ficticio'})),reason:outcome==='complete'?'':'Justificación original ficticia',expected_version:activity.row_version,operation_key:randomUUID()}),204)
   if(outcome!=='not_done')for(const kind of['before','after']){const e=await yes(f.rpc('m04_prepare_evidence',actor,{activity:activity.id,kind,mime:'image/png',bytes:png.length,operation_key:randomUUID()}));await yes(f.storage('object/mapeo-evidence/'+e.path,actor,png,'POST','image/png'));await yes(f.rpc('m04_finish_upload',actor,{evidence:e.id,complete:true}),204)}
  }
  if(index===0||index===2)await yes(f.rpc('m04_incident',actor,{visit,activity:null,description:'Incidencia original ficticia M04',operation_key:randomUUID()}))
  await yes(f.rpc('m04_checkout',actor,{visit,gps:index===0?gps:{availability:'unavailable'},exception_reason:index===0?null:'GPS ficticio pendiente de salida',expected_version:1,operation_key:randomUUID()}),204)
 }
 const reports=JSON.parse(sql(`SELECT json_agg(r ORDER BY v.worker_id) FROM public.reports r JOIN public.visits v ON v.id=r.visit_id WHERE v.worker_id IN(${literal(a.fieldA.id)},${literal(a.fieldOther.id)})`));const reportA=JSON.parse(sql(`SELECT row_to_json(r) FROM public.reports r JOIN public.visits v ON v.id=r.visit_id WHERE v.worker_id=${literal(a.fieldA.id)}`));const reportOther=reports.find(r=>r.id!==reportA.id);const cases=JSON.parse(sql(`SELECT json_agg(c) FROM public.incident_cases c JOIN public.execution_incidents i ON i.id=c.incident_id JOIN public.visits v ON v.id=i.visit_id WHERE v.worker_id=${literal(a.fieldA.id)}`))
 return{...f,reportA,reportOther,caseId:cases[0].id}
 }catch(e){await f.cleanup();throw e}
}
