import type {SupabaseClient} from '@supabase/supabase-js'
import type {PlanningRepository,Template,Stop,Assignment} from './types'
function check(error:{code?:string;message?:string}|null){if(!error)return;if(error.code==='42501')throw Error('Sin autorización: revisa zona, equipo, responsabilidad y vigencia.');if(error.code==='PT409')throw Error(error.message||'Los datos cambiaron o existe un conflicto. Recarga.');if(['22023','23514','22P02','22007','22008'].includes(error.code||''))throw Error(error.message||'Revisa los campos.');throw Error('No se pudo completar la operación. Revisa la conexión y vuelve a intentar.')}
export function createPlanningRepository(client:SupabaseClient):PlanningRepository{
 async function rpc<T>(name:string,args:Record<string,unknown>={}):Promise<T>{const r=await client.rpc(name,args);check(r.error);return r.data as T}
 return {
 options:()=>rpc('m03_options'),async agenda(f){const page=await rpc<{rows:Assignment[];total:number}>('m03_agenda',{date_from:f.from,date_to:f.to,worker_filter:f.worker||null,zone_filter:f.zone||null,status_filter:f.status,page:f.page});if(!page.rows.length)return page;const visits=await client.from('visits').select('assignment_id,state').in('assignment_id',page.rows.map(a=>a.id));check(visits.error);return {...page,rows:page.rows.map(a=>({...a,execution_state:visits.data?.find(v=>v.assignment_id===a.id)?.state??null}))}},
 save:i=>rpc('m03_save_assignment',{target:i.id,worker:i.worker,store:i.store,service_date:i.date,start_local:i.start,end_local:i.end,activities:i.activities,notes:i.notes,exception_reason:i.exception,expected_version:i.version,operation_key:i.key,reason:i.reason}),
 async cancel(target,expected_version,operation_key,reason){await rpc('m03_cancel_assignment',{target,expected_version,operation_key,reason})},
 async templates(){const r=await client.from('route_templates').select('id,name,field_user_id,weekdays,active,row_version,supersedes_id,route_template_stops(store_id,start_local,end_local,activity_types,notes,sequence)').order('created_at',{ascending:false});check(r.error);return (r.data??[]).map(t=>({...t,stops:[...t.route_template_stops].sort((a,b)=>a.sequence-b.sequence).map(s=>({store:s.store_id,start:s.start_local.slice(0,5),end:s.end_local.slice(0,5),activities:s.activity_types,notes:s.notes}) as Stop)})) as Template[]},
 saveTemplate:t=>rpc('m03_save_template',{target:t.id,worker:t.field_user_id,template_name:t.name,days:t.weekdays,stops:t.stops,enabled:t.active,expected_version:t.version,operation_key:t.key,reason:t.reason}),
 generate:(template,date_from,date_to,operation_key,reason)=>rpc('m03_generate',{template,date_from,date_to,operation_key,reason}),
 context:assignment=>rpc('m03_visit_context',{assignment}),history:assignment=>rpc('m03_history',{assignment}),
 }
}
