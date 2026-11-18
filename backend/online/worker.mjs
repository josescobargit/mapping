import { GoTrueClient } from '@supabase/auth-js'
import { PostgrestClient } from '@supabase/postgrest-js'
import { DurableObject } from 'cloudflare:workers'
import { identityService } from '../../server/pilot/identity-core.mjs'
import { boundedBody,bearer } from './gateway.mjs'
export { default } from './gateway.mjs'

// A single isolated Durable Object serializes identity operations across PoPs/evictions.
// Commercial queries/uploads bypass this object. Credentials and request bodies are never persisted.
export class IdentityCoordinator extends DurableObject {
 constructor(state,env){super(state,env);this.state=state;this.env=env;this.tail=Promise.resolve();this.pending=0
  state.storage.sql.exec('CREATE TABLE IF NOT EXISTS failures (key TEXT PRIMARY KEY,count INTEGER NOT NULL,until_ms INTEGER NOT NULL)')
  const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).map(x=>x.toString(16).padStart(2,'0')).join('')
  const clientFactory=(origin,key,settings)=>{const headers={apikey:key,Authorization:'Bearer '+key,...settings.global.headers};const rest=new PostgrestClient(origin+'/rest/v1',{headers,fetch:settings.global.fetch});return {rpc:(...args)=>rest.rpc(...args),auth:new GoTrueClient({...settings.auth,url:origin+'/auth/v1',headers,fetch:settings.global.fetch})}}
  const rateStore={check:async(key,maximum)=>{const sql=state.storage.sql,now=Date.now();sql.exec('DELETE FROM failures WHERE until_ms<=?',now);const rows=Array.from(sql.exec('SELECT count FROM failures WHERE key=?',await hash(key)));if((rows[0]?.count??0)>=maximum||Array.from(sql.exec('SELECT count(*) AS total FROM failures'))[0].total>=5000)throw Object.assign(Error('Demasiados intentos. Espera un minuto e intenta nuevamente.'),{status:429})},failed:async key=>{state.storage.sql.exec('INSERT INTO failures(key,count,until_ms) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1',await hash(key),Date.now()+60000);await state.storage.setAlarm(Date.now()+61000)}}
  this.handle=identityService({origin:env.SUPABASE_URL,anonKey:env.SUPABASE_PUBLIC_KEY,serviceKey:env.SUPABASE_SERVICE_KEY,rateStore,clientFactory,transport:async(input,init)=>{const response=await fetch(input,{...init,redirect:'manual',signal:AbortSignal.timeout(10000)});if(response.status>=300&&response.status<400)throw Error('Redirección de Auth bloqueada.');return response}})
 }
 async alarm(){this.state.storage.sql.exec('DELETE FROM failures WHERE until_ms<=?',Date.now())}
 async fetch(request){if(this.pending>=24)return Response.json({error:'El acceso está ocupado. Reintenta.'},{status:429});this.pending++
  const operation=this.tail.then(async()=>{try{const body=JSON.parse(new TextDecoder().decode(await boundedBody(request,16384)));return Response.json(await this.handle(new URL(request.url).pathname,body,{token:bearer(request),ip:request.headers.get('x-client-ip')??'unknown'}))}catch(error){return Response.json({error:error.status?error.message:'Solicitud no disponible. Reintenta.'},{status:error.status??503})}})
  this.tail=operation.then(()=>{},()=>{});try{return await operation}finally{this.pending--}
 }
}
