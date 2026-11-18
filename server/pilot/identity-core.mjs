const randomUUID=()=>crypto.randomUUID()
const byteLength=value=>new TextEncoder().encode(value).byteLength
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}
export const normalizeUsername=value=>typeof value==='string'?value.trim().toLowerCase():''
export function passwordProblem(value){return typeof value!=='string'||Array.from(value).length<12||byteLength(value)>72?'Usa al menos 12 caracteres y como máximo 72 bytes.':null}
function fault(status,message){return Object.assign(new Error(message),{status})}
export function identityService({origin,anonKey,serviceKey,authOrigin,rateStore,transport=fetch,clientFactory}) {
 const localFetch=(input,init)=>{const url=new URL(input);return transport(authOrigin&&url.origin===origin&&url.pathname.startsWith('/auth/v1/')?authOrigin+url.pathname.slice(8)+url.search:input,init)}
 const settings=headers=>({...options,global:{fetch:localFetch,headers}})
 const service=clientFactory(origin,serviceKey,settings()), failures=new Map(), busy=new Set()
 const userClient=token=>clientFactory(origin,anonKey,settings({Authorization:'Bearer '+token}))
 async function rpc(client,name,args){const r=await client.rpc(name,args);if(r.error)throw fault(r.error.code==='42501'?403:['23505','40001'].includes(r.error.code)?409:400,r.error.code==='42501'?'Acceso no autorizado.':r.error.code==='23505'?'El nombre o la operación ya existen.':'No se pudo validar la operación.');return r.data}
 async function requireUser(token,admin=false){if(!token)throw fault(401,'Ingresa de nuevo.');const c=userClient(token),u=await c.auth.getUser(token);if(u.error||!u.data.user)throw fault(401,'Ingresa de nuevo.');const access=await rpc(c,'my_access',{});if(access?.status!=='active'||admin&&(access.role!=='admin'||access.scope_mode!=='global'))throw fault(403,'Acceso no autorizado.');return {c,user:u.data.user}}
 async function rate(key,maximum=5){if(rateStore)return rateStore.check(key,maximum);const now=Date.now();for(const [k,v] of failures)if(v.until<=now)failures.delete(k);if(failures.size>5000)throw fault(429,'Espera un minuto e intenta nuevamente.');if((failures.get(key)?.count??0)>=maximum)throw fault(429,'Demasiados intentos. Espera un minuto e intenta nuevamente.')}
 async function failed(key){if(rateStore)return rateStore.failed(key);const old=failures.get(key);failures.set(key,{count:(old?.count??0)+1,until:old?.until??Date.now()+60000})}
 async function signIn(username,password){const resolved=await service.rpc('pilot_resolve_login',{username});if(resolved.error)throw fault(503,'No se pudo verificar el acceso. Reintenta.');const delay=(Number(resolved.data?.eligible_after??0)*1000+100)-Date.now();if(delay>0&&delay<2000)await new Promise(resolve=>setTimeout(resolve,delay));const c=clientFactory(origin,anonKey,settings());const r=await c.auth.signInWithPassword({email:resolved.data?.email??'unavailable@mapeo.invalid',password});if(r.error||!r.data.session||!resolved.data)throw fault(401,'Usuario o contraseña incorrectos, o cuenta no habilitada.');return {c,session:r.data.session}}
 async function locked(key,operation){if(busy.has(key))throw fault(409,'La operación está en curso. Reintenta.');busy.add(key);try{return await operation()}finally{busy.delete(key)}}
 return async function handle(path,body,{token,ip}) {
  if(!body||typeof body!=='object'||Array.isArray(body))throw fault(400,'Solicitud inválida.')
  if(path==='/pilot/auth/login'){
   const start=Date.now(),username=normalizeUsername(body.username),key=ip+'|'+username;await rate(ip,20);await rate(key)
   try{if(!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username)||typeof body.password!=='string'||byteLength(body.password)>72)throw fault(401,'Usuario o contraseña incorrectos, o cuenta no habilitada.');const {session}=await signIn(username,body.password);return {session}}
   catch(e){if(e.status===401){await failed(ip);await failed(key)}throw e}
   finally{const remaining=450-(Date.now()-start);if(remaining>0)await new Promise(resolve=>setTimeout(resolve,remaining))}
  }
  const {c,user}=await requireUser(token,path.startsWith('/pilot/admin/'))
  if(path==='/pilot/admin/accounts')return locked(normalizeUsername(body.username),async()=>{
   if(passwordProblem(body.password))throw fault(400,passwordProblem(body.password))
   const reserved=await rpc(c,'pilot_reserve_account',{operation_id:body.operation_id??randomUUID(),username:normalizeUsername(body.username),full_name:body.full_name,role_code:body.role})
   const attributes={id:reserved.id,email:reserved.username+'@mapeo.invalid',password:body.password,email_confirm:true}
   const created=await service.auth.admin.createUser(attributes)
   if(created.error){const existing=await service.auth.admin.getUserById(reserved.id);if(existing.error||existing.data.user.email!==attributes.email)throw fault(409,'No se completó el alta. La reserva se conserva para reintentar.');const retry=await service.auth.admin.updateUserById(reserved.id,{password:body.password});if(retry.error)throw fault(503,'No se completó el alta. Reintenta la misma reserva.')}
   await rpc(c,'pilot_complete_account',{operation_id:reserved.operation_id})
   return {id:reserved.id,username:reserved.username}
  })
  if(path==='/pilot/admin/reset')return locked('password:'+body.target,async()=>{
   if(passwordProblem(body.password))throw fault(400,passwordProblem(body.password))
   if(body.target===user.id)throw fault(400,'Para tu propia cuenta usa Mi cuenta.')
   await rpc(c,'pilot_invalidate_credentials',{target:body.target})
   const changed=await service.auth.admin.updateUserById(body.target,{password:body.password})
   if(changed.error)throw fault(503,'Sesiones cerradas. No se confirmó la nueva contraseña; reintenta la recuperación.')
   return {changed:true}
  })
  if(path==='/pilot/account/password')return locked('password:'+user.id,async()=>{
   if(passwordProblem(body.password))throw fault(400,passwordProblem(body.password));if(body.password===body.current_password)throw fault(400,'Elige una contraseña diferente.')
   const key=ip+'|password:'+user.id;await rate(key)
   const verified=await clientFactory(origin,anonKey,settings()).auth.signInWithPassword({email:user.email,password:body.current_password??''})
   if(verified.error||verified.data.user?.id!==user.id){await failed(key);throw fault(401,'La contraseña actual no coincide.')}
   // Invalidate all browser sessions BEFORE changing Auth. A partial failure is fail-closed.
   await rpc(c,'pilot_invalidate_credentials',{target:user.id})
   const fresh=clientFactory(origin,anonKey,settings());await fresh.auth.setSession(verified.data.session)
   const changed=await fresh.auth.updateUser({password:body.password,current_password:body.current_password})
   if(changed.error)throw fault(503,'Sesiones cerradas. No se confirmó el cambio; verifica el acceso con administración.')
   await fresh.auth.signOut({scope:'global'})
   return {changed:true,reauthenticate:true}
  })
  throw fault(404,'Operación no disponible.')
 }
}
