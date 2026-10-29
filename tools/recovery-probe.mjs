/* global input,process,fetch,AbortSignal,Buffer */
// Se ejecuta únicamente por recovery-local.py dentro de un contenedor local.
import{createHash,randomUUID}from'node:crypto'
import{createConnection}from'node:net'
import assert from'node:assert/strict'
const api='http://api-gw:8000',hash=b=>createHash('sha256').update(b).digest('hex'),id=()=>randomUUID()
async function request(path,token=input.service,body,method=body===undefined?'GET':'POST',mime='application/json'){
 const response=await fetch(api+path,{method,headers:{apikey:input.public,Authorization:'Bearer '+token,'Content-Type':mime},body:body===undefined?undefined:mime==='application/json'?JSON.stringify(body):body,signal:AbortSignal.timeout(20000)}),text=await response.text()
 let data;try{data=JSON.parse(text)}catch{data=text}
 return{status:response.status,data}
}
async function ok(path,token,body,method,mime){const r=await request(path,token,body,method,mime);assert.ok(r.status>=200&&r.status<300,'Solicitud interna denegada: '+path.split('?')[0]+' '+r.status);return r.data}
const rpc=(name,actor,body={})=>ok('/rest/v1/rpc/'+name,actor.token,body)
async function login(actor){const link=await ok('/auth/v1/admin/generate_link',input.service,{type:'magiclink',email:actor.email}),token=link.hashed_token||link.properties?.hashed_token;assert.ok(token);const session=await ok('/auth/v1/verify',input.public,{type:'magiclink',token_hash:token});actor.token=session.access_token;await rpc('start_session',actor);return actor}
async function mail(){const r=await fetch('http://mail:8025/api/v1/messages?limit=1000',{signal:AbortSignal.timeout(10000)});assert.equal(r.status,200);const list=await r.json();assert.ok(list.total<=1000);const result=[];for(const m of list.messages){const r=await fetch('http://mail:8025/api/v1/message/'+m.ID+'/raw');assert.equal(r.status,200);result.push(Buffer.from(await r.arrayBuffer()).toString('base64'))}return result}
async function restoreMail(){assert.equal((await mail()).length,0);for(const raw of input.messages){await new Promise((resolve,reject)=>{const socket=createConnection({host:'mail',port:1025}),chunks=[];let step=0,buffer='';const commands=['EHLO recovery.local\r\n','MAIL FROM:<recovery@app-mapeo.invalid>\r\n','RCPT TO:<capture@app-mapeo.invalid>\r\n','DATA\r\n',Buffer.from(raw,'base64').toString().replace(/\r?\n/g,'\r\n').replace(/^\./gm,'..')+'\r\n.\r\n','QUIT\r\n'];socket.setTimeout(10000,()=>socket.destroy(Error('SMTP timeout')));socket.on('error',reject);socket.on('data',chunk=>{buffer+=chunk.toString();if(!/\r?\n$/.test(buffer))return;const lines=buffer.trim().split(/\r?\n/);if(!/^\d{3} /.test(lines.at(-1)))return;assert.ok(/^[23]/.test(lines.at(-1)),'SMTP rechazado');chunks.push(buffer);buffer='';if(step<commands.length)socket.write(commands[step++]);else{socket.end();resolve()}})})}assert.equal((await mail()).length,input.messages.length);return{restored_messages:input.messages.length}}
async function objects(){const buckets=await ok('/storage/v1/bucket'),result=[];for(const bucket of buckets){async function walk(prefix){let offset=0;for(;;){const rows=await ok('/storage/v1/object/list/'+encodeURIComponent(bucket.id),input.service,{prefix,limit:100,offset,sortBy:{column:'name',order:'asc'}});for(const row of rows){const name=prefix+row.name;if(!row.id){await walk(name+'/');continue}const response=await fetch(api+'/storage/v1/object/authenticated/'+encodeURIComponent(bucket.id)+'/'+name.split('/').map(encodeURIComponent).join('/'),{headers:{apikey:input.public,Authorization:'Bearer '+input.service},signal:AbortSignal.timeout(20000)});assert.equal(response.status,200);const bytes=Buffer.from(await response.arrayBuffer());assert.equal(bytes.length,Number(row.metadata.size));result.push({bucket:bucket.id,name,id:row.id,bytes:bytes.length,sha256:hash(bytes),private:bucket.public===false})}if(rows.length<100)break;offset+=100}}await walk('')}return result.sort((a,b)=>(a.bucket+'/'+a.name).localeCompare(b.bucket+'/'+b.name))}
async function seed(){const actors={},suffix=id(),city=id(),zones=[id(),id()];for(const name of['global','zonal','supervisor','worker','other']){const email='recovery-'+name+'-'+suffix+'@example.invalid',u=await ok('/auth/v1/admin/users',input.service,{email,email_confirm:true});actors[name]={id:u.id,email}}const q=v=>"'"+v.replaceAll("'","''")+"'";let sql="BEGIN;SET LOCAL app.audit_reason='Ensayo ficticio de recuperación aislado';SELECT pg_advisory_xact_lock(741923,1);INSERT INTO public.cities(id,code,name) VALUES("+q(city)+",'REC-"+suffix.slice(0,8).toUpperCase()+"','Ciudad ficticia recuperación');";zones.forEach((z,i)=>{sql+='INSERT INTO public.zones(id,city_id,code,name) VALUES('+q(z)+','+q(city)+",'REC-"+i+"','Zona ficticia "+i+"');"});for(const[name,a]of Object.entries(actors)){const role=name==='global'||name==='zonal'?'admin':name==='supervisor'?'supervisor':'field';sql+='UPDATE public.profiles SET full_name='+q('Recuperación ficticia '+name)+' WHERE id='+q(a.id)+';UPDATE private.user_access SET role_code='+q(role)+',scope_mode='+q(name==='global'?'global':'zones')+',active=true WHERE user_id='+q(a.id)+';';if(name!=='global')sql+='INSERT INTO private.user_zones(user_id,zone_id) VALUES('+q(a.id)+','+q(zones[name==='other'?1:0])+');'}sql+='INSERT INTO private.supervisor_workers(supervisor_id,worker_id) VALUES('+q(actors.supervisor.id)+','+q(actors.worker.id)+');COMMIT;';return{actors,city,zones,sql}}
async function exercise(){const{actors:a,zones}=input.seed;for(const actor of Object.values(a))await login(actor)
 const store=await rpc('m02_save_store',a.global,{target:null,zone:zones[0],chain:null,data:{name:'PDV ficticio recuperación',address:'Calle ficticia',business_reference:null,latitude:null,longitude:null},enabled:true,expected_version:null,operation_key:id(),reason:'Ensayo aislado recuperación',duplicate_reason:null})
 for(const[name,kind]of[['supervisor','supervisor'],['worker','field']])await rpc('m02_set_store_access',a.global,{store,target_user:a[name].id,kind,enabled:true,reason:'Ensayo aislado recuperación'})
 await rpc('m04_publish',a.global,{activity_type:'audit',form_name:'Recuperación ficticia',definition:{fields:[],lines:[],min_before:1,min_after:0},operation_key:id(),reason:'Ensayo aislado recuperación'})
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Guayaquil'}).format(new Date())
 const assignment=await rpc('m03_save_assignment',a.supervisor,{target:null,worker:a.worker.id,store,service_date:date,start_local:'00:00',end_local:'23:59:59',activities:['audit'],notes:'Ensayo ficticio recuperación',exception_reason:null,expected_version:null,operation_key:id(),reason:'Ensayo aislado recuperación'})
 const visit=await rpc('m04_checkin',a.worker,{assignment,gps:{availability:'unavailable'},exception_reason:'Ensayo aislado sin GPS real',operation_key:id()})
 const detail=await rpc('m04_detail',a.worker,{assignment}),activity=detail.activities[0]
 // PNG sintético mínimo: no fotografía personal/comercial.
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jhN8AAAAASUVORK5CYII=','base64')
 const evidence=await rpc('m04_prepare_evidence',a.worker,{activity:activity.id,kind:'before',mime:'image/png',bytes:png.length,operation_key:id()})
 await ok('/storage/v1/object/mapeo-evidence/'+evidence.path,a.worker.token,png,'POST','image/png');await rpc('m04_finish_upload',a.worker,{evidence:evidence.id,complete:true})
 await rpc('m04_save_activity',a.worker,{activity:activity.id,outcome:'complete',answers:{},quantities:[],reason:'Ensayo sintético',expected_version:activity.row_version,operation_key:id()})
 await rpc('m04_checkout',a.worker,{visit,gps:{availability:'unavailable'},exception_reason:'Ensayo sin GPS real',expected_version:detail.visit.row_version,operation_key:id()})
 return{store,assignment,visit,service_date:date,activity:activity.id,evidence:evidence.id,path:evidence.path,file_sha256:hash(png),file_bytes:png.length}
}
async function check(){const{actors:a}=input.seed,e=input.evidence;for(const actor of Object.values(a))await login(actor)
 const access={};for(const[name,actor]of Object.entries(a))access[name]=await rpc('my_access',actor)
 assert.equal(access.global.scope_mode,'global');assert.equal(access.zonal.scope_mode,'zones');assert.equal(access.worker.role,'field');assert.equal(access.supervisor.role,'supervisor')
 for(const name of['global','zonal','supervisor','worker']){const d=await rpc('m04_detail',a[name],{assignment:e.assignment});assert.equal(d.visit.state,'finished');assert.ok(d.activities.some(x=>x.id===e.activity))}
 const alien=await request('/rest/v1/rpc/m04_detail',a.other.token,{assignment:e.assignment});assert.equal(alien.status,403)
 const own=await fetch(api+'/storage/v1/object/authenticated/mapeo-evidence/'+e.path,{headers:{apikey:input.public,Authorization:'Bearer '+a.worker.token}});assert.equal(own.status,200);assert.equal(hash(Buffer.from(await own.arrayBuffer())),e.file_sha256)
 const denied=await fetch(api+'/storage/v1/object/authenticated/mapeo-evidence/'+e.path,{headers:{apikey:input.public,Authorization:'Bearer '+a.other.token}});assert.ok(denied.status>=400)
 const anon=await fetch(api+'/storage/v1/object/public/mapeo-evidence/'+e.path);assert.ok(anon.status>=400)
 const escalation=await request('/rest/v1/rpc/admin_set_user_access',a.worker.token,{target_user:a.worker.id,new_role:'admin',new_scope:'global',enabled:true,zone_ids:[],reason:'Intento de escalamiento ficticio'});assert.equal(escalation.status,403)
 const write=await request('/rest/v1/profiles?id=eq.'+a.worker.id,a.worker.token,{full_name:'Cambio ficticio denegado'},'PATCH');assert.ok(write.status>=400)
 const reference=await rpc('m04_detail',a.supervisor,{assignment:e.assignment}),reportDate=e.service_date||new Intl.DateTimeFormat('en-CA',{timeZone:'America/Guayaquil'}).format(new Date(reference.visit.plan_snapshot.window_start))
 const report=await rpc('m05_reports',a.supervisor,{filters:{from:reportDate,to:reportDate,state:'pending',page:0}});assert.ok(report.rows.length>=1)
 return{five_accounts_login:true,four_authorized_roles:true,other_zone_denied:true,privilege_escalation_denied:true,direct_dml_denied:true,private_evidence_download_matches:true,other_user_download_denied:true,public_download_denied:true,visit_activity_report_relations:true}
}
let result
if(input.mode==='mail')result=await mail()
else if(input.mode==='restore-mail')result=await restoreMail()
else if(input.mode==='objects')result=await objects()
else if(input.mode==='seed')result=await seed()
else if(input.mode==='exercise')result=await exercise()
else if(input.mode==='check')result=await check()
else throw Error('Modo no permitido')
process.stdout.write(JSON.stringify(result))
