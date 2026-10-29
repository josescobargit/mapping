/* global process,console,fetch,setTimeout */
import assert from'node:assert/strict'
import{Buffer}from'node:buffer'
import{readFileSync,writeFileSync}from'node:fs'
import{randomUUID}from'node:crypto'
import{trialContext}from'./mobile-trial-context.mjs'
import{bootstrapTrial}from'./mobile-operator.mjs'
import{Operator}from'../supabase/scripts/operator.mjs'
const project=process.argv[2],ctx=trialContext(project),op=new Operator(ctx),base='infra/mobile/.local/'+project,reason='Ensayo móvil ficticio local sin exposición',id=()=>randomUUID()
// Reutiliza el ejercicio de negocio existente, sin su seed técnico. Las altas/roles fueron RPC autorizadas.
const probe=readFileSync('tools/recovery-probe.mjs','utf8')
async function execute(payload){const input={...payload,public:ctx.publicKey,service:ctx.serviceKey};const {spawnSync}=await import('node:child_process');const r=spawnSync('docker',['exec','-i',ctx.storage.Id,'node','--input-type=module'],{input:'const input='+JSON.stringify(input)+';\n'+probe,encoding:'utf8',maxBuffer:16*1024*1024});if(r.status!==0){writeFileSync(base+'/check-error.log',r.stderr,{mode:0o600});throw Error('Ejercicio interno no completado; diagnóstico privado')}return JSON.parse(r.stdout)}
await new Promise(resolve=>setTimeout(resolve,1300))
let sample,session
if(process.argv[3]==='--resume'){
 sample=JSON.parse(readFileSync(base+'/sample.json','utf8'))
 const {readdirSync}=await import('node:fs');const name=readdirSync(op.folder).find(n=>n.startsWith('session-')&&n.endsWith('.json'));assert.ok(name);session=op.folder+'/'+name;await op.authorize(session)
}else{
assert.equal(ctx.query('SELECT count(*) FROM auth.users'),'0','No repetir sobre datos existentes')
const code=await bootstrapTrial(ctx,'mobile-global-'+id().slice(0,8)+'@example.invalid'),sessionFile=await op.login(code),globalId=JSON.parse(readFileSync(sessionFile,'utf8')).user
await assert.rejects(op.login(code));await assert.rejects(bootstrapTrial(ctx,'second@example.invalid'))
const apply=(kind,payload)=>op.apply(sessionFile,{kind,payload,operation_key:id(),reason})
const city=(await apply('city',{code:'MOB_'+id().slice(0,8).toUpperCase(),name:'Ciudad ficticia ensayo móvil'})).result.id
const zones=[];for(const name of['A','B'])zones.push((await apply('zone',{city,code:name,name:'Zona ficticia '+name})).result.id)
const actors={global:{id:globalId,email:JSON.parse(readFileSync(code,'utf8')).email}}
for(const [name,role,zone]of[['zonal','admin',zones[0]],['supervisor','supervisor',zones[0]],['worker','field',zones[0]],['other','field',zones[1]]]){const email='mobile-'+name+'-'+id().slice(0,8)+'@example.invalid',user=(await apply('create',{alias:email})).user;await apply('access',{user,role,scope:'zones',active:true,zones:[zone],confirm_global:false});actors[name]={id:user,email}}
await apply('supervision',{supervisor:actors.supervisor.id,worker:actors.worker.id})

 session=sessionFile;const seed={actors,city,zones},evidence=await execute({mode:'exercise',seed});sample={seed,evidence};writeFileSync(base+'/sample.json',JSON.stringify(sample),{mode:0o600})
}
const {seed,evidence}=sample,checks=await execute({mode:'check',seed,evidence})
// Verificar la puerta real, no únicamente el gateway interno.
const key=ctx.publicKey,origin=JSON.parse(readFileSync(base+'/identity.json')).origin
const local=async(path,method='GET',headers={},body)=>fetch('http://127.0.0.1:5180'+path,{method,redirect:'error',headers,body})
assert.equal((await local('/')).status,200)
for(const path of ['/auth/v1/admin/users','/auth/v1/signup','/storage/v1/bucket','/storage/v1/object/public/mapeo-evidence/x','/rest/v1/profiles','/rest/v1/rpc/admin_set_user_access','/pg','/.env','/api/platform/profile'])assert.equal((await local(path)).status,404,path)
assert.equal((await local('/', 'GET',{Origin:'https://foreign.invalid'})).status,403)
assert.equal((await local('/auth/v1/health','GET',{apikey:key,Authorization:'Bearer '+key,Origin:origin})).status,200)
assert.ok((await local('/rest/v1/rpc/my_access','POST',{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Origin:origin},'{}')).status>=400)
const token=JSON.parse(readFileSync(session,'utf8')).access_token
assert.equal((await local('/rest/v1/rpc/my_access','POST',{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json',Origin:origin},'{}')).status,200)
const codeDelivery=await op.apply(session,{kind:'code',payload:{user:seed.actors.worker.id,alias:seed.actors.worker.email},operation_key:id(),reason})
const oneUse=JSON.parse(readFileSync(codeDelivery.code_file,'utf8')).code
const jsonHeaders={apikey:key,'Content-Type':'application/json',Origin:origin}
const verified=await local('/auth/v1/verify','POST',jsonHeaders,JSON.stringify({type:'magiclink',token_hash:oneUse}));assert.equal(verified.status,200);const signed=await verified.json(),workerHeaders={...jsonHeaders,Authorization:'Bearer '+signed.access_token}
assert.ok((await local('/auth/v1/verify','POST',jsonHeaders,JSON.stringify({type:'magiclink',token_hash:oneUse}))).status>=400)
assert.ok([200,204].includes((await local('/rest/v1/rpc/start_session','POST',workerHeaders,'{}')).status))
const ownAccess=await local('/rest/v1/rpc/my_access','POST',workerHeaders,'{}');assert.equal((await ownAccess.json()).role,'field')
const downloaded=await local('/storage/v1/object/authenticated/mapeo-evidence/'+evidence.path,'GET',workerHeaders);assert.equal(downloaded.status,200)
const{createHash}=await import('node:crypto');assert.equal(createHash('sha256').update(Buffer.from(await downloaded.arrayBuffer())).digest('hex'),evidence.file_sha256)
assert.ok([200,204].includes((await local('/rest/v1/rpc/end_session','POST',workerHeaders,'{}')).status))
const closed=await local('/rest/v1/rpc/my_access','POST',workerHeaders,'{}');assert.equal((await closed.json()).status,'denied')
assert.ok([200,204].includes((await local('/auth/v1/logout?scope=local','POST',workerHeaders,'{}')).status))
const denied=await local('/storage/v1/object/authenticated/mapeo-evidence/'+evidence.path,'GET',{apikey:key,Authorization:'Bearer '+key,Origin:origin});assert.ok(denied.status>=400)
const rls=ctx.query("SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('public','private') AND c.relrowsecurity")
writeFileSync(base+'/sample.json',JSON.stringify({seed,evidence}),{mode:0o600})
writeFileSync(base+'/checks.json',JSON.stringify({passed:true,checks,rls_tables:Number(rls),operator_rpc:true,one_use_code:true,second_bootstrap_denied:true,edge_allowlist:true,edge_otp_login_logout:true,edge_private_storage_download_matches:true,foreign_origin_denied:true,anonymous_storage_denied:true}),{mode:0o600})
console.log('Aprobado: aprovisionamiento RPC, Auth, consumo único, RLS entre zonas, Storage privado y puerta local cerrada por defecto. Muestra ficticia sólo en ensayo.')
