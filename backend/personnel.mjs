// Shared by the isolated Node adapter and the candidate Pages Worker.
// The service key is a server binding only. No Auth Admin route is proxied to clients.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const headers = { 'content-type':'application/json', 'cache-control':'no-store', 'pragma':'no-cache', 'x-content-type-options':'nosniff' }
const reply = (status, data) => new Response(JSON.stringify(data), { status, headers })
export async function personnelRequest(request, env) {
  if (new URL(request.url).pathname !== '/admin/v1/operations') return reply(404,{error:'Ruta no disponible.'})
  if (request.method !== 'POST') return reply(405,{error:'Método no autorizado.'})
  if (!env.APP_ORIGIN || request.headers.get('origin') !== env.APP_ORIGIN || request.headers.get('sec-fetch-site') === 'cross-site') return reply(403,{error:'Origen no autorizado.'})
  if (!request.headers.get('content-type')?.startsWith('application/json')) return reply(415,{error:'Se requiere JSON.'})
  if (Number(request.headers.get('content-length')||0)>8192) return reply(413,{error:'Solicitud demasiado grande.'})
  const bearer = request.headers.get('authorization')
  if (!/^Bearer [A-Za-z0-9_.-]+$/.test(bearer || '') || bearer === 'Bearer '+env.SUPABASE_SERVICE_KEY) return reply(401,{error:'Sesión requerida.'})
  const token = bearer.slice(7)
  if (!env.SUPABASE_SERVICE_KEY || !env.SUPABASE_PUBLIC_KEY || !env.SUPABASE_URL) return reply(503,{error:'Aprovisionamiento no configurado en el servidor.'})
  const upstream = async (path, body, privileged=false, method='POST') => {
    const response = await fetch(env.SUPABASE_URL+path,{method,redirect:'error',headers:{apikey:privileged?env.SUPABASE_SERVICE_KEY:env.SUPABASE_PUBLIC_KEY,authorization:'Bearer '+(privileged?env.SUPABASE_SERVICE_KEY:token),'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(20000)})
    const data=await response.json().catch(()=>null)
    return {status:response.status,ok:response.ok,data}
  }
  const rpc = (name,body={})=>upstream('/rest/v1/rpc/'+name,body)
  try {
    // Verify the JWT with Auth, then the current session/role with the existing RLS helpers.
    const identity=await upstream('/auth/v1/user',undefined,false,'GET')
    if(!identity.ok) return reply(401,{error:'Sesión inválida.'})
    const access=await rpc('my_access')
    if(!access.ok||access.data.status!=='active'||access.data.role!=='admin'||access.data.scope_mode!=='global') return reply(403,{error:'Sólo administrador global vigente.'})
    const reader=request.body?.getReader(),chunks=[];let size=0
    if(reader)for(;;){const next=await reader.read();if(next.done)break;size+=next.value.length;if(size>8192){await reader.cancel();return reply(413,{error:'Solicitud demasiado grande.'})}chunks.push(next.value)}
    const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
    let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{return reply(400,{error:'JSON inválido.'})}
    let input;try{input=JSON.parse(text)}catch{return reply(400,{error:'Solicitud inválida.'})}
    if(!input||Object.keys(input).some(k=>!['kind','payload','operation_key','reason'].includes(k))||!['create','code'].includes(input.kind)||!uuid.test(input.operation_key)||typeof input.reason!=='string'||!input.reason.trim()||input.reason.length>500||!input.payload||Array.isArray(input.payload)||typeof input.payload!=='object')return reply(400,{error:'Solicitud inválida.'})
    const {kind,payload,operation_key,reason}=input
    if(Object.keys(payload).some(k=>!(kind==='create'?['alias']:['alias','user']).includes(k))||typeof payload.alias!=='string'||!(/^[a-z0-9][a-z0-9._+-]{0,79}@[a-z0-9.-]+\.(invalid|test)$/).test(payload.alias)||payload.alias.length>180||(kind==='code'&&!uuid.test(payload.user)))return reply(400,{error:'En aceptación se requieren identidades ficticias .invalid o .test.'})
    const pending=await rpc('operator_apply',{kind,payload,operation_key,reason})
    if(!pending.ok)return reply(pending.status===401?401:409,{error:'Operación denegada. Revisa el estado y conserva el identificador para el reintento.'})
    const job=pending.data
    if(job.state==='cancelled')return reply(409,{error:'Operación cancelada.'})
    // A code is delivered once, never persisted in the journal or replayed from a response cache.
    if(kind==='code'&&job.replayed)return reply(409,{error:'No se vuelve a entregar un código. Renueva el acceso con otra operación.'})
    const again=await rpc('my_access')
    if(!again.ok||again.data.status!=='active'||again.data.role!=='admin'||again.data.scope_mode!=='global')return reply(403,{error:'Autorización revocada.'})
    let code
    if(kind==='create'&&job.state!=='completed') {
      const prior=await upstream('/auth/v1/admin/users/'+job.user,undefined,true,'GET')
      if(prior.status===404){
        // 64 random hex characters fit GoTrue's 72-byte bcrypt input limit.
        const bytes=new Uint8Array(32);crypto.getRandomValues(bytes)
        const password=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
        const created=await upstream('/auth/v1/admin/users',{id:job.user,email:payload.alias,email_confirm:true,password},true)
        if(!created.ok)return reply(409,{error:'Alta Auth pendiente. Consulta auditoría y reintenta con el mismo identificador.'})
      }else if(!prior.ok||prior.data.id!==job.user||prior.data.email!==payload.alias)return reply(409,{error:'Identidad inconsistente. Requiere revisión técnica.'})
    } else if(kind==='code') {
      const link=await upstream('/auth/v1/admin/generate_link',{type:'magiclink',email:payload.alias},true)
      code=link.data?.hashed_token||link.data?.properties?.hashed_token
      if(!link.ok||typeof code!=='string')return reply(409,{error:'Entrega no confirmada. Renueva con una nueva operación; no reutilices esta solicitud.'})
    }
    const completed=await rpc('operator_complete',{operation_key,reason,cancel:false})
    if(!completed.ok||completed.data.state!=='completed')return reply(409,{error:'Confirmación pendiente; no se entrega acceso. Revisa la auditoría.'})
    return reply(200,{operation:operation_key,user:job.user,state:'completed',...(code?{code}:{}),...(kind==='create'?{initial_state:{active:false,role:null}}:{})})
  }catch{return reply(503,{error:'No se confirmó la operación. Consulta la auditoría antes de reintentar.'})}
}
