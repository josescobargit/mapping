import {Miniflare,convertV4MiniflareOptions} from 'miniflare'
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {describe,it,expect} from 'vitest'
const runtime='/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110'
const persistence=runtime+'/workerd-state-'+randomUUID()
const config=JSON.parse(readFileSync(runtime+'/workerd-config.json','utf8'))
const options={name:'cloud-pilot-runtime',modules:true,script:readFileSync(runtime+'/workerd/worker.js','utf8'),compatibilityDate:'2026-11-10',compatibilityFlags:['nodejs_compat'],durableObjects:{IDENTITY:{className:'IdentityCoordinator',useSQLite:true}},bindings:config.vars,outboundService:async request=>{
 const url=new URL(request.url)
 if(url.origin!==config.vars.SUPABASE_URL)throw Error('Unexpected outbound destination')
 if(url.pathname==='/rest/v1/rpc/pilot_resolve_login')return Response.json(null)
 if(url.pathname==='/auth/v1/token')return Response.json({code:'invalid_credentials',message:'Invalid login credentials'},{status:400})
 throw Error('Unexpected upstream route: '+url.pathname)
}}
const login=mf=>mf.dispatchFetch(config.vars.APP_ORIGIN+'/pilot/auth/login',{method:'POST',headers:{'content-type':'application/json','cf-connecting-ip':'192.0.2.42'},body:JSON.stringify({username:'ensayo.noexiste',password:'OnlyForNonfunctionalRuntimeTest'})})
describe('workerd real / SQLite Durable Object (Auth simulado, no nube)',()=>{
 it('mantiene el límite de intentos al reiniciar el runtime y serializa peticiones concurrentes',async()=>{
  let mf=new Miniflare({...convertV4MiniflareOptions(options),resourcePersistencePath:persistence})
  try{for(let i=0;i<5;i++){const result=await login(mf);expect({status:result.status,body:await result.text()}).toEqual({status:401,body:JSON.stringify({error:'Usuario o contraseña incorrectos, o cuenta no habilitada.'})})};expect((await login(mf)).status).toBe(429)}finally{await mf.dispose()}
  mf=new Miniflare({...convertV4MiniflareOptions(options),resourcePersistencePath:persistence})
  try{const results=await Promise.all([login(mf),login(mf),login(mf)]);expect(results.map(r=>r.status)).toEqual([429,429,429]);expect(await results[0].text()).not.toContain('OnlyForNonfunctionalRuntimeTest')}finally{await mf.dispose()}
 },30000)
})
