/* global process,console,Buffer */
import{mkdirSync,readFileSync,writeFileSync,openSync,closeSync,lstatSync,renameSync,unlinkSync,existsSync}from'node:fs'
import{randomUUID,randomBytes}from'node:crypto'
import{pathToFileURL}from'node:url'
import{context,root,literal}from'./operator-context.mjs'
function readPrivate(file){const s=lstatSync(file);if(!s.isFile()||s.isSymbolicLink()||(s.mode&0o077)||s.uid!==process.getuid())throw Error('Se requiere archivo privado propio 0600.');return JSON.parse(readFileSync(file,'utf8'))}
function directory(path){mkdirSync(path,{recursive:true,mode:0o700});const s=lstatSync(path);if(!s.isDirectory()||s.isSymbolicLink()||(s.mode&0o077)||s.uid!==process.getuid())throw Error('Directorio privado no seguro.');return path}
function save(file,value,replace=false){const tmp=replace?file+'.'+randomUUID()+'.tmp':file,fd=openSync(tmp,'wx',0o600);try{writeFileSync(fd,JSON.stringify(value,null,2)+'\n')}finally{closeSync(fd)}if(replace)renameSync(tmp,file);return file}
export function validateRequest(r){if(!r||Object.keys(r).some(k=>!['kind','payload','operation_key','reason'].includes(k))||!['create','code','city','zone','access','supervision','revoke-supervision','cancel','recover-global'].includes(r.kind)||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(r.operation_key)||typeof r.reason!=='string'||!r.reason.trim()||r.reason.length>500||!r.payload||typeof r.payload!=='object'||Array.isArray(r.payload))throw Error('Solicitud inválida; conserva UUID y motivo para reintentos.');return r}
export class Operator{
 constructor(ctx){this.ctx=ctx;this.folder=directory(root+'supabase/.local/operator/'+ctx.project)}
 async login(codeFile){const source=readPrivate(codeFile);if(source.project&&source.project!==this.ctx.project)throw Error('Código de otro entorno.');if(!source.project&&this.ctx.project!=='app-mapeo-compose')throw Error('Código sin contexto no permitido en ensayo.');const session=await this.ctx.ok('/auth/v1/verify',this.ctx.publicKey,{token_hash:source.code,type:'magiclink'});await this.ctx.rpc('start_session',session.access_token);const access=await this.ctx.rpc('my_access',session.access_token);if(access.status!=='active'||access.role!=='admin'||access.scope_mode!=='global'){await this.ctx.ok('/auth/v1/logout?scope=local',session.access_token,{}).catch(()=>{});throw Error('La herramienta requiere administrador global vigente.')}return save(this.folder+'/session-'+randomUUID()+'.json',{project:this.ctx.project,fingerprint:this.ctx.fingerprint,access_token:session.access_token,refresh_token:session.refresh_token,user:session.user.id})}
 async authorize(file){const session=readPrivate(file);if(session.project!==this.ctx.project||session.fingerprint!==this.ctx.fingerprint)throw Error('Sesión de otro entorno o instancia.');let claims;try{claims=JSON.parse(Buffer.from(session.access_token.split('.')[1],'base64url'))}catch{throw Error('Sesión local inválida.')}
  if(claims.exp*1000<Date.now()+30000){const fresh=await this.ctx.ok('/auth/v1/token?grant_type=refresh_token',this.ctx.publicKey,{refresh_token:session.refresh_token});session.access_token=fresh.access_token;session.refresh_token=fresh.refresh_token;save(file,session,true)}
  const access=await this.ctx.rpc('my_access',session.access_token);if(access.status!=='active'||access.role!=='admin'||access.scope_mode!=='global')throw Error('Global no vigente; no se autoriza la operación.');await this.ctx.rpc('touch_session',session.access_token);return session
 }
 async status(sessionFile){const s=await this.authorize(sessionFile),data=await this.ctx.rpc('operator_status',s.access_token);const byId=new Map(data.users.map(u=>[u.id,u]));data.supervision=data.supervision.map(link=>{const sup=byId.get(link.supervisor_id),worker=byId.get(link.worker_id);return{...link,usable:!link.revoked_at&&!!sup?.active&&!!worker?.active&&sup.role==='supervisor'&&worker.role==='field'&&sup.zones.some(z=>worker.zones.includes(z))}});return save(this.folder+'/status-'+randomUUID()+'.json',data)}
 async apply(sessionFile,request){const r=validateRequest(request);if(r.kind==='recover-global')throw Error('Usa la recuperación técnica explícita, sin cambios de permisos.');const session=await this.authorize(sessionFile);return this.perform(r,session.access_token)}
 async recover(request){const r=validateRequest(request);if(r.kind!=='recover-global'||Object.keys(r.payload).some(k=>k!=='alias'))throw Error('Recuperación sólo del global activo existente.');return this.perform(r,null)}
 async perform(r,token){
  const journalFile=this.folder+'/'+r.operation_key+'.journal.json',lock=this.folder+'/'+r.operation_key+'.lock';let fd
  try{fd=openSync(lock,'wx',0o600);writeFileSync(fd,JSON.stringify({pid:process.pid}));closeSync(fd)}catch{throw Error('Operación ocupada. Revisa el proceso/lock privado; no fuerces otro envío.')}
  let journal=existsSync(journalFile)?readPrivate(journalFile):null
  try{
   if(journal&&JSON.stringify(journal.request)!==JSON.stringify(r))throw Error('UUID local con otro contenido.')
   if(!journal){journal={request:r,project:this.ctx.project,phase:'planned'};save(journalFile,journal)}
   const persist=()=>save(journalFile,journal,true)
   const technical=(complete=false)=>{const result=this.ctx.query(`SELECT private.operator_recover_global(${literal(r.payload.alias)},${literal(r.operation_key)}::uuid,${literal(r.reason)},${complete});`);return JSON.parse(result)}
   if(r.kind==='cancel'){const result=await this.ctx.rpc('operator_cancel',token,{operation_key:r.payload.operation,reason:r.reason});journal.phase='completed';persist();return{operation:r.operation_key,state:result.state}}
   const job=r.kind==='recover-global'?technical():await this.ctx.rpc('operator_apply',token,{kind:r.kind,payload:r.payload,operation_key:r.operation_key,reason:r.reason})
   if(!['create','code','recover-global'].includes(r.kind)){journal.phase='completed';journal.result=job;persist();return job}
   if(job.state==='cancelled')throw Error('Operación cancelada; no se reabre.')
   if(r.kind==='create'){
    if(job.state!=='completed'){
     const existing=await this.ctx.request('/auth/v1/admin/users/'+job.user,this.ctx.serviceKey)
     if(existing.status===404){journal.phase='auth_started';persist();await this.ctx.ok('/auth/v1/admin/users',this.ctx.serviceKey,{id:job.user,email:r.payload.alias,email_confirm:true,password:randomBytes(48).toString('base64url')})}
     else if(existing.status!==200||existing.data.id!==job.user||existing.data.email!==r.payload.alias)throw Error('Alta Auth no coincide; requiere intervención.')
     await this.ctx.rpc('operator_complete',token,{operation_key:r.operation_key,reason:r.reason,cancel:false})
    }
    journal.phase='completed';persist();return{operation:r.operation_key,user:job.user,state:'completed',initial_state:{active:false,role:null}}
   }
   if(!journal.code){
    if(journal.phase==='auth_started'||job.state==='completed'||(job.replayed&&journal.phase==='planned'))throw Error('No se conoce la entrega del código. Cancela la intención pendiente y regenera con UUID nuevo; no reintentes a ciegas.')
    journal.phase='auth_started';persist()
    const response=await this.ctx.ok('/auth/v1/admin/generate_link',this.ctx.serviceKey,{type:'magiclink',email:r.payload.alias});journal.code=response.hashed_token||response.properties?.hashed_token;if(!journal.code)throw Error('Código no confirmado.');journal.phase='code_saved';persist()
   }
   if(r.kind==='recover-global')technical(true);else await this.ctx.rpc('operator_complete',token,{operation_key:r.operation_key,reason:r.reason,cancel:false})
   const file=this.folder+'/'+r.operation_key+'.code.json',data={project:this.ctx.project,email:r.payload.alias,code:journal.code,type:'magiclink',operation:r.operation_key,created_at:new Date().toISOString()}
   if(existsSync(file)){const old=readPrivate(file);if(old.code!==journal.code||old.project!==this.ctx.project)throw Error('Archivo de entrega distinto.')}else save(file,data)
   journal.phase='completed';persist();return{operation:r.operation_key,state:'completed',code_file:file}
  }catch(error){if(journal){journal.error={code:error.code||'LOCAL_OR_NETWORK',at:new Date().toISOString()};save(journalFile,journal,true)}throw error}
  finally{unlinkSync(lock)}
 }
 async logout(sessionFile){const s=readPrivate(sessionFile);if(s.project!==this.ctx.project||s.fingerprint!==this.ctx.fingerprint)throw Error('Sesión de otro entorno.');let remote=true;try{await this.ctx.rpc('end_session',s.access_token)}catch{remote=false}try{await this.ctx.ok('/auth/v1/logout?scope=local',s.access_token,{})}catch{remote=false}finally{save(sessionFile,{project:this.ctx.project,fingerprint:this.ctx.fingerprint,closed:true},true)}return{closed:true,remote_confirmed:remote}}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(process.argv.includes('--help')){console.log('Uso: node supabase/scripts/operator.mjs [--context mapeo-recovery-ID] login CODIGO_PRIVADO | status SESION_PRIVADA | apply SESION_PRIVADA SOLICITUD_PRIVADA | recover-global SOLICITUD_PRIVADA | logout SESION_PRIVADA\nProcedimiento: docs/fase-2/APROVISIONAMIENTO_OPERATIVO.md. Nunca pases códigos, JWT o claves como argumentos.');process.exit(0)}
 try{const args=process.argv.slice(2);let project='app-mapeo-compose';if(args[0]==='--context'){project=args[1];args.splice(0,2)}const[action,a,b,...extra]=args;if(extra.length||!['login','status','apply','recover-global','logout'].includes(action)||!a||(action==='apply'&&!b))throw Error('Uso: operator.mjs [--context PROYECTO] login CODIGO | status SESION | apply SESION SOLICITUD | recover-global SOLICITUD | logout SESION');const op=new Operator(context(project));let result;if(action==='login')result={session_file:await op.login(a)};else if(action==='status')result={status_file:await op.status(a)};else if(action==='apply')result=await op.apply(a,readPrivate(b));else if(action==='recover-global')result=await op.recover(readPrivate(a));else result=await op.logout(a);console.log(JSON.stringify(result))}
 catch(error){console.error('Operación no completada. '+(error.code?'Código '+error.code+'. ':'')+'Consulta el estado/journal privado; no hay cambios automáticos de rol por mantenimiento.');process.exitCode=1}
}
