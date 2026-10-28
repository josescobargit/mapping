/* global process,console,setTimeout */
import assert from'node:assert/strict'
import{randomUUID}from'node:crypto'
import{writeFileSync,readFileSync,statSync}from'node:fs'
import{pathToFileURL}from'node:url'
import{context,literal}from'../scripts/operator-context.mjs'
import{Operator,validateRequest}from'../scripts/operator.mjs'
const project=process.env.MAPEO_OPERATOR_TEST_PROJECT
assert.match(project||'',/^mapeo-recovery-[a-f0-9]{10}$/,'Sólo recuperación aislada')
const ctx=context(project),op=new Operator(ctx),legacy=await import(pathToFileURL(process.env.MAPEO_OPERATOR_TEST_ADAPTER)),results=[]
assert.equal(ctx.query('SELECT count(*) FROM auth.users'),'0','Usar copia vacía, no borrar usuarios')
const key=()=>randomUUID(),suffix=key().slice(0,8),reason='Ensayo aislado de aprovisionamiento',request=(kind,payload)=>validateRequest({kind,payload,operation_key:key(),reason}),pause=()=>new Promise(r=>setTimeout(r,1300))
function privateFile(name,value){const p=op.folder+'/'+name+'-'+key()+'.json';writeFileSync(p,JSON.stringify(value),{mode:0o600});return p}
const read=p=>JSON.parse(readFileSync(p,'utf8')),pass=name=>{results.push(name);console.log('OK: '+name)}
const email='operator-global-'+suffix+'@example.invalid'
const globalId=await legacy.bootstrap(email)
await assert.rejects(legacy.bootstrap('other-'+suffix+'@example.invalid'))
const firstCode=privateFile('bootstrap',{project,email,code:await legacy.generateCode(email)})
let session=await op.login(firstCode),token=read(session).access_token
await assert.rejects(op.login(firstCode));pass('Bootstrap existente único, ingreso por código privado y consumo único')
const make=async(name)=>{const r=request('create',{alias:'op-'+name+'-'+suffix+'@example.invalid'}),a=await op.apply(session,r);assert.deepEqual(a.initial_state,{active:false,role:null});assert.equal(ctx.query(`SELECT active::text||':'||coalesce(role_code,'NULL') FROM private.user_access WHERE user_id=${literal(a.user)}`),'false:NULL');assert.equal((await op.apply(session,r)).user,a.user);return{id:a.user,alias:r.payload.alias,request:r}}
const zonal=await make('zonal'),supervisor=await make('supervisor'),worker=await make('worker'),other=await make('other'),second=await make('global2')
pass('Altas ficticias inactivas/sin rol; UUID estable y reintento sin duplicados')
const cityRequest=request('city',{code:'OP_'+suffix.toUpperCase(),name:'Ciudad ficticia operador'}),city=(await op.apply(session,cityRequest)).result.id
assert.equal((await op.apply(session,cityRequest)).result.id,city)
const zone=(await op.apply(session,request('zone',{city,code:'A',name:'Zona ficticia A'}))).result.id
const zoneB=(await op.apply(session,request('zone',{city,code:'B',name:'Zona ficticia B'}))).result.id
await assert.rejects(op.apply(session,request('city',{code:'minúscula',name:'Inválida'})))
await assert.rejects(op.apply(session,{...cityRequest,payload:{...cityRequest.payload,name:'Otro contenido'}}))
await assert.rejects(op.apply(session,request('zone',{city:key(),code:'X',name:'Sin ciudad'})))
pass('Ciudades/zonas válidas e idempotentes; constraints y reutilización de UUID con otro payload denegados')
const access=(u,role,scope='zones',active=true,zones=[zone],confirm_global=false)=>request('access',{user:u.id,role,scope,active,zones,confirm_global})
for(const[u,role,zones]of[[zonal,'admin',[zone]],[supervisor,'supervisor',[zone]],[worker,'field',[zone]],[other,'field',[zoneB]]])await op.apply(session,access(u,role,'zones',true,zones))
await assert.rejects(op.apply(session,access({id:globalId},'admin','global',false,[])))
await assert.rejects(op.apply(session,access(second,'admin','global',true,[])))
await op.apply(session,access(second,'admin','global',true,[],true));pass('Roles por M01: promoción global explícita y protección del último administrador')
const linkRequest=request('supervision',{supervisor:supervisor.id,worker:worker.id}),link=(await op.apply(session,linkRequest)).result.id
assert.equal((await op.apply(session,linkRequest)).result.id,link)
await assert.rejects(op.apply(session,request('supervision',{supervisor:supervisor.id,worker:other.id})))
await op.apply(session,request('revoke-supervision',{link}));assert.ok(ctx.query(`SELECT revoked_at IS NOT NULL FROM private.supervisor_workers WHERE id=${literal(link)}`)==='t')
await op.apply(session,request('supervision',{supervisor:supervisor.id,worker:worker.id}))
await op.apply(session,access(worker,'field','zones',true,[zoneB]));assert.equal(ctx.query(`SELECT count(*) FROM private.supervisor_workers WHERE worker_id=${literal(worker.id)} AND revoked_at IS NULL`),'0')
await op.apply(session,access(worker,'field','zones',true,[zone]));await op.apply(session,request('supervision',{supervisor:supervisor.id,worker:worker.id}));pass('Equipo asignado/revocado, zonas incompatibles denegadas y cambio territorial cierra vínculo incoherente')
await pause()
const codeRequest=request('code',{user:worker.id,alias:worker.alias}),delivery=await op.apply(session,codeRequest)
assert.equal(statSync(delivery.code_file).mode&0o077,0);assert.equal((await op.apply(session,codeRequest)).code_file,delivery.code_file)
let issued=await ctx.ok('/auth/v1/verify',ctx.publicKey,{token_hash:read(delivery.code_file).code,type:'magiclink'});await ctx.rpc('start_session',issued.access_token)
assert.ok((await ctx.request('/auth/v1/verify',ctx.publicKey,{token_hash:read(delivery.code_file).code,type:'magiclink'})).status>=400)
const workerToken=issued.access_token
assert.equal((await ctx.rpc('my_access',workerToken)).role,'field')
const denied=await ctx.request('/rest/v1/rpc/operator_apply',workerToken,{kind:'access',payload:access(worker,'admin','global',true,[],true).payload,operation_key:key(),reason});assert.equal(denied.status,403)
assert.equal((await ctx.request('/rest/v1/rpc/operator_status',workerToken,{})).status,403)
const zc=await op.apply(session,request('code',{user:zonal.id,alias:zonal.alias}));await assert.rejects(op.login(zc.code_file))
assert.equal((await ctx.request('/rest/v1/rpc/operator_apply',ctx.serviceKey,{kind:'city',payload:{code:'SERVICE',name:'No autorizado'},operation_key:key(),reason})).status,403)
pass('Códigos privados/reutilización del archivo, consumo único y denegación a campo/zonal/service_role')
await op.apply(session,access(worker,'field','zones',false,[zone]));assert.equal((await ctx.rpc('my_access',workerToken)).status,'denied')
await assert.rejects(op.apply(session,codeRequest));await assert.rejects(op.apply(session,request('code',{user:worker.id,alias:worker.alias})))
await op.apply(session,access(worker,'field','zones',true,[zone]));assert.equal((await ctx.rpc('my_access',workerToken)).status,'denied')
await pause();const newDelivery=await op.apply(session,request('code',{user:worker.id,alias:worker.alias}));const fresh=await ctx.ok('/auth/v1/verify',ctx.publicKey,{token_hash:read(newDelivery.code_file).code,type:'magiclink'});await ctx.rpc('start_session',fresh.access_token);assert.equal((await ctx.rpc('my_access',fresh.access_token)).status,'active');pass('Baja revoca autorización de sesiones; reactivación no rehabilita JWT anterior; nuevo ingreso controlado')
let failCreate=true
const uncertain=new Operator({...ctx,async ok(path,...args){const value=await ctx.ok(path,...args);if(path==='/auth/v1/admin/users'&&failCreate){failCreate=false;throw Error('Respuesta perdida simulada')}return value}})
const partial=request('create',{alias:'op-partial-'+suffix+'@example.invalid'})
await assert.rejects(uncertain.apply(session,partial));const recovered=await op.apply(session,partial);assert.ok(recovered.user);assert.equal(ctx.query(`SELECT count(*) FROM auth.users WHERE email=${literal(partial.payload.alias)}`),'1')
let calls=0
const uncertainCode=new Operator({...ctx,async ok(path,...args){const value=await ctx.ok(path,...args);if(path==='/auth/v1/admin/generate_link'){calls++;throw Error('Respuesta de código perdida simulada')}return value}})
const missingCode=request('code',{user:worker.id,alias:worker.alias});await assert.rejects(uncertainCode.apply(session,missingCode));await assert.rejects(uncertainCode.apply(session,missingCode));assert.equal(calls,1)
await op.apply(session,request('cancel',{operation:missingCode.operation_key}));const replacement=await op.apply(session,request('code',{user:worker.id,alias:worker.alias}));assert.ok(replacement.code_file)
const conflicts=request('create',{alias:worker.alias});await assert.rejects(op.apply(session,conflicts));await op.apply(session,request('cancel',{operation:conflicts.operation_key}));assert.equal(ctx.query(`SELECT active FROM private.user_access WHERE user_id=(SELECT expected_user FROM private.operator_operations WHERE id=${literal(conflicts.operation_key)})`),'')
pass('Auth creado con respuesta perdida se recupera por UUID; código de resultado incierto no se reenvía; conflicto de alias no adopta identidad ajena')
const uncertainRecovery=request('recover-global',{alias:email});await assert.rejects(uncertainCode.recover(uncertainRecovery));const canceled=await op.apply(session,request('cancel',{operation:uncertainRecovery.operation_key}));assert.equal(canceled.state,'cancelled');await assert.rejects(op.recover(uncertainRecovery));pass('Intención incierta de recuperación cancelable por global; no se entrega un código cancelado')
const statePath=await op.status(session),status=read(statePath);assert.equal(status.issues.length,0);assert.ok(status.supervision.some(x=>x.usable));assert.ok(status.operations.some(x=>x.id===partial.operation_key&&x.state==='completed'))
assert.equal(ctx.query("SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE oid='private.operator_operations'::regclass"),'t')
assert.equal(ctx.query("SELECT has_table_privilege('authenticated','private.operator_operations','SELECT')"),'f')
assert.ok(Number(ctx.query("SELECT count(*) FROM private.audit_events WHERE entity_name='operator_operations' AND reason IS NOT NULL"))>20)
assert.equal(ctx.query("SELECT count(*) FROM private.audit_events WHERE entity_name='operator_operations' AND (changes::text LIKE '%access_token%' OR changes::text LIKE '%token_hash%' OR changes::text LIKE '%refresh_token%')"),'0')
pass('Estado coherente, historial administrativo con motivos y RLS forzada sin tokens/códigos en auditoría')
await assert.rejects(op.recover(request('recover-global',{alias:worker.alias})))
await op.logout(session);assert.equal((await ctx.rpc('my_access',token)).status,'denied')
const accessBefore=ctx.query("SELECT md5(jsonb_agg(a ORDER BY user_id)::text) FROM private.user_access a")
const recovery=await op.recover(request('recover-global',{alias:email}));session=await op.login(recovery.code_file)
assert.equal(ctx.query("SELECT md5(jsonb_agg(a ORDER BY user_id)::text) FROM private.user_access a"),accessBefore)
assert.equal((await ctx.rpc('my_access',token)).status,'denied')
assert.equal((await ctx.rpc('my_access',read(session).access_token)).scope_mode,'global')
pass('Recuperación técnica limitada al global existente, auditada, sin cambiar permisos ni revivir la sesión cerrada')
await op.logout(session)
writeFileSync('operator-results.json',JSON.stringify({passed:true,groups:results,accounts:Number(ctx.query('SELECT count(*) FROM auth.users')),operations:Number(ctx.query('SELECT count(*) FROM private.operator_operations')),original_touched:false},null,2)+'\n',{mode:0o600})
