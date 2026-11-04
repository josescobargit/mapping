/* global process, console, fetch, AbortSignal, Buffer */
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { randomUUID, createHash } from 'node:crypto'
import { trialContext } from './functional-context.mjs'
import { bootstrapTrial } from './functional-operator.mjs'
import { Operator } from '../supabase/scripts/operator.mjs'
const project='mapeo-functional-20261103',base='infra/mobile/.local/'+project,origin='http://127.0.0.1:5203'
const reason='Preparación autorizada del ensayo funcional aislado; sin datos ni GPS de terreno'
const id=()=>randomUUID(),checks=[],ctx=trialContext(project),op=new Operator(ctx)
const save=(name,data)=>writeFileSync(base+'/'+name,JSON.stringify(data,null,2)+'\n',{mode:0o600})
let state=existsSync(base+'/functional-state.json')?JSON.parse(readFileSync(base+'/functional-state.json','utf8')):null
async function request(path,token,body,method=body===undefined?'GET':'POST',mime='application/json') {
 const response=await fetch(origin+path,{method,redirect:'error',headers:{apikey:ctx.publicKey,Authorization:'Bearer '+token,Origin:origin,'Content-Type':mime},body:body===undefined?undefined:mime==='application/json'?JSON.stringify(body):body,signal:AbortSignal.timeout(20000)})
 const raw=await response.text();let data;try{data=JSON.parse(raw)}catch{data=raw}
 if(!response.ok)throw Error('Operación funcional denegada: '+path.split('?')[0]+' HTTP '+response.status+' '+(data?.code??''))
 return data
}
const rpc=(name,actor,body={})=>request('/rest/v1/rpc/'+name,actor.token,body)
function check(name,value){assert.ok(value,name);checks.push({name,passed:true})}
async function login(name){const actor=state.actors[name],r=await op.apply(state.operatorSession,{kind:'code',payload:{user:actor.id,alias:actor.email},operation_key:id(),reason});const code=JSON.parse(readFileSync(r.code_file,'utf8')).code;const session=await request('/auth/v1/verify',ctx.publicKey,{type:'magiclink',token_hash:code});await request('/rest/v1/rpc/start_session',session.access_token,{});return {...actor,token:session.access_token}}
async function setup(){
 assert.equal(ctx.query('SELECT count(*) FROM auth.users'),'0','No repetir altas en un entorno con datos')
 const alias='administrador@ensayo-mapeo.invalid',code=await bootstrapTrial(ctx,alias),session=await op.login(code)
 const admin=JSON.parse(readFileSync(session,'utf8')).user
 state={project,origin,operatorSession:session,actors:{admin:{id:admin,email:alias}}};save('functional-state.json',state)
 const apply=(kind,payload)=>op.apply(session,{kind,payload,operation_key:id(),reason})
 state.city=(await apply('city',{code:'GUAYAQUIL_ENSAYO',name:'Guayaquil · Ensayo funcional'})).result.id
 state.zone=(await apply('zone',{city:state.city,code:'CENTRO',name:'Centro de Guayaquil · Ensayo'})).result.id
 save('functional-state.json',state)
 for(const[name,role]of[['supervisor','supervisor'],['mercaderista','field']]){
  const email=name+'@ensayo-mapeo.invalid',user=(await apply('create',{alias:email})).user
  await apply('access',{user,role,scope:'zones',active:true,zones:[state.zone],confirm_global:false})
  state.actors[name]={id:user,email};save('functional-state.json',state)
 }
 await apply('supervision',{supervisor:state.actors.supervisor.id,worker:state.actors.mercaderista.id})
 check('exactly_three_accounts',ctx.query('SELECT count(*) FROM auth.users')==='3')
 const actors={};for(const name of Object.keys(state.actors)){actors[name]=await login(name);const access=await rpc('my_access',actors[name]);check('login_'+name,access.status==='active'&&access.role===(name==='admin'?'admin':name==='supervisor'?'supervisor':'field'))}
 const definition={fields:[{key:'observations',label:'Observaciones de la exhibición',kind:'text',required_for:['complete','partial']},{key:'checked',label:'Exhibición revisada',kind:'checkbox',required_for:['complete']}],lines:[{kind:'product',reference:'PRUEBA-001',label:'Unidades de prueba',unit:'unidad',planned:3}],min_before:1,min_after:1}
 state.form=await rpc('m04_publish',actors.admin,{activity_type:'implementation',form_name:'Exhibición · Ensayo funcional',definition,operation_key:id(),reason})
 for(const[name,title,lat,lng]of[['technical','PDV técnico · Centro de Guayaquil',-2.19415,-79.88425],['personal','PDV recorrido personal · Centro',-2.19065,-79.88715]]){
  const store=await rpc('m02_save_store',actors.admin,{target:null,zone:state.zone,chain:null,data:{name:title,address:'Centro de Guayaquil · Registro de ensayo, sin actividad comercial real',business_reference:null,latitude:lat,longitude:lng},enabled:true,expected_version:null,operation_key:id(),reason,duplicate_reason:null})
  state[name+'Store']=store;save('functional-state.json',state)
  for(const[who,kind]of[['supervisor','supervisor'],['mercaderista','field']])await rpc('m02_set_store_access',actors.admin,{store,target_user:actors[who].id,kind,enabled:true,reason})
 }
 const now=new Date(),parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Guayaquil',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now),part=key=>parts.find(p=>p.type===key).value
 state.date=part('year')+'-'+part('month')+'-'+part('day')
 const minute=Number(part('hour'))*60+Number(part('minute'))+3
 assert.ok(minute<1438,'Preparar ensayo en una jornada nueva; no cruzar medianoche')
 state.personalStart=String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0')
 state.technicalAssignment=await rpc('m03_save_assignment',actors.supervisor,{target:null,worker:actors.mercaderista.id,store:state.technicalStore,service_date:state.date,start_local:'00:00',end_local:state.personalStart,activities:['implementation'],notes:'Comprobación técnica persistente; GPS no verificado',exception_reason:null,expected_version:null,operation_key:id(),reason})
 save('functional-state.json',state)
 const f={from:state.date,to:state.date,city:'',zone:state.zone,chain:'',store:state.technicalStore,worker:'',supervisor:'',state:'all',activity:''}
 let dashboard=await rpc('m06_dashboard',actors.supervisor,{filters:f,alert_page:0,map_page:0,missing_page:0})
 check('planned_in_dashboard',dashboard.metrics.planned===1&&dashboard.map.rows.some(p=>p.id===state.technicalStore&&p.planned===1))
 const gps={availability:'unavailable'},gpsReason='Banco técnico en Mac sin lectura GPS física; no declara presencia verificada'
 state.visit=await rpc('m04_checkin',actors.mercaderista,{assignment:state.technicalAssignment,gps,exception_reason:gpsReason,operation_key:id()});save('functional-state.json',state)
 let detail=await rpc('m04_detail',actors.mercaderista,{assignment:state.technicalAssignment}),activity=detail.activities[0]
 const { pwaIcon }=await import('./pwa-icons.ts')
 state.evidence=[]
 for(const[kind,size]of[['before',192],['after',512]]){
  const png=pwaIcon(size),e=await rpc('m04_prepare_evidence',actors.mercaderista,{activity:activity.id,kind,mime:'image/png',bytes:png.length,operation_key:id()})
  await request('/storage/v1/object/mapeo-evidence/'+e.path,actors.mercaderista.token,png,'POST','image/png')
  await rpc('m04_finish_upload',actors.mercaderista,{evidence:e.id,complete:true})
  state.evidence.push({id:e.id,path:e.path,bytes:png.length,sha256:createHash('sha256').update(png).digest('hex'),kind,description:'PNG técnico generado, no fotografía de campo'})
 }
 save('functional-state.json',state)
 await rpc('m04_save_activity',actors.mercaderista,{activity:activity.id,outcome:'complete',answers:{observations:'Prueba técnica persistida de formulario y evidencias; sin visita física declarada',checked:true},quantities:activity.quantities.map(q=>({id:q.id,actual:3,reason:''})),reason:'Datos de ensayo técnico',expected_version:activity.row_version,operation_key:id()})
 await rpc('m04_incident',actors.mercaderista,{visit:state.visit,activity:null,description:'Incidencia de ensayo: revisar material de exhibición. No corresponde a un cliente real.',operation_key:id()})
 detail=await rpc('m04_detail',actors.mercaderista,{assignment:state.technicalAssignment})
 await rpc('m04_checkout',actors.mercaderista,{visit:state.visit,gps,exception_reason:gpsReason,expected_version:detail.visit.row_version,operation_key:id()})
 const reports=await rpc('m05_reports',actors.supervisor,{filters:{from:state.date,to:state.date,state:'pending',page:0}})
 state.report=reports.rows.find(r=>r.visit_id===state.visit).id;save('functional-state.json',state)
 let report=await rpc('m05_report_detail',actors.supervisor,{report:state.report})
 await rpc('m05_review',actors.supervisor,{report:state.report,expected_revision:report.report.current_revision_id,decision:'observed',reason:'Prueba técnica de devolución: añadir aclaración del ensayo',operation_key:id()})
 report=await rpc('m05_report_detail',actors.mercaderista,{report:state.report})
 check('report_observed',report.report.state==='observed')
 const revision=await rpc('m05_prepare_response',actors.mercaderista,{report:state.report,expected_revision:report.report.current_revision_id,kind:'clarification',statement:'Aclaración del ensayo: evidencias técnicas y GPS no disponible; no acreditan trabajo físico.',reason:'Respuesta a observación técnica',operation_key:id()})
 await rpc('m05_submit_response',actors.mercaderista,{revision,operation_key:id()})
 report=await rpc('m05_report_detail',actors.supervisor,{report:state.report})
 check('report_resubmitted',report.report.state==='pending')
 await rpc('m05_review',actors.supervisor,{report:state.report,expected_revision:report.report.current_revision_id,decision:'approved',reason:'Prueba documental del ensayo completada; no acredita presencia física',operation_key:id()})
 report=await rpc('m05_report_detail',actors.supervisor,{report:state.report})
 for(const v of report.implementations)await rpc('m05_verify_implementation',actors.supervisor,{verification:v.id,expected_revision:report.report.current_revision_id,decision:'verified',reason:'Verificación documental técnica, sin constatación física',operation_key:id()})
 check('report_approved_history_preserved',report.report.state==='approved'&&report.revisions.length===2)
 detail=await rpc('m04_detail',actors.supervisor,{assignment:state.technicalAssignment})
 check('gps_not_falsely_verified',detail.gps.length===2&&detail.gps.every(g=>g.verified===false&&g.availability==='unavailable'))
 check('form_and_evidence_persisted',detail.activities[0].answers.checked===true&&detail.activities[0].evidence.filter(e=>e.state==='ready').length===2)
 for(const e of state.evidence){const response=await fetch(origin+'/storage/v1/object/authenticated/mapeo-evidence/'+e.path,{headers:{apikey:ctx.publicKey,Authorization:'Bearer '+actors.supervisor.token,Origin:origin}});check('private_download_'+e.kind,response.ok&&createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex')===e.sha256)}
 dashboard=await rpc('m06_dashboard',actors.supervisor,{filters:f,alert_page:0,map_page:0,missing_page:0})
 check('dashboard_and_map_real_final_state',dashboard.metrics.finished===1&&dashboard.metrics.reports_approved===1&&dashboard.map.rows.some(p=>p.id===state.technicalStore&&p.finished===1&&p.incidents===1))
 state.personalAssignment=await rpc('m03_save_assignment',actors.supervisor,{target:null,worker:actors.mercaderista.id,store:state.personalStore,service_date:state.date,start_local:state.personalStart,end_local:'23:59:59',activities:['implementation'],notes:'Recorrido personal listo: completar formulario y cargar fotografías de prueba',exception_reason:null,expected_version:null,operation_key:id(),reason})
 state.ready=true;save('functional-state.json',state)
 for(const actor of Object.values(actors)){await rpc('end_session',actor);await request('/auth/v1/logout?scope=local',actor.token,{})}
 writeFileSync('evidence/functional/technical-results.json',JSON.stringify({project,origin,passed:true,checks,date:state.date,technicalAssignment:state.technicalAssignment,report:state.report,personalAssignment:state.personalAssignment,personalStart:state.personalStart,accounts:3,gps:'unavailable; verified=false; exceptions retained',evidence:'two generated technical PNG files; not field photographs',dashboard:dashboard.metrics},null,2))
 console.log(JSON.stringify({project,passed:true,checks:checks.length,accounts:3,date:state.date,personalStart:state.personalStart}))
}
try{if(state)throw Error('El ensayo ya contiene preparación; no repetir altas ni sobrescribir datos.');await setup()}catch(error){save('setup-failure.json',{at:new Date().toISOString(),message:error.message});console.error('Preparación detenida; diagnóstico privado guardado. No se borraron datos ni se imprimieron credenciales.');process.exitCode=1}
