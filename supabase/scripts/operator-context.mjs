/* global process,fetch,AbortSignal,URL */
import{spawnSync}from'node:child_process'
import{fileURLToPath}from'node:url'
export const root=fileURLToPath(new URL('../../',import.meta.url))
export const literal=value=>"'"+String(value).replaceAll("'","''")+"'"
export function command(args,input){const r=spawnSync(args[0],args.slice(1),{input,encoding:'utf8',maxBuffer:32*1024*1024});if(r.error||r.status!==0)throw Error('Comando local rechazado; no se imprimen argumentos, SQL ni stderr.');return r.stdout}
export function context(project='app-mapeo-compose'){
 if(process.env.DOCKER_HOST||process.env.DOCKER_CONTEXT)throw Error('No se admiten destinos Docker alternativos.')
 const dc=JSON.parse(command(['docker','context','inspect']))[0];if(!dc.Endpoints.docker.Host.startsWith('unix://'))throw Error('Se requiere motor local.')
 if(project!=='app-mapeo-compose'&&!/^mapeo-recovery-[a-f0-9]{10}$/.test(project))throw Error('Proyecto no permitido.')
 const ids=command(['docker','ps','-q','--filter','label=com.docker.compose.project='+project]).trim().split(/\s+/);if(!ids[0])throw Error('El proyecto debe estar operativo.')
 const peers=JSON.parse(command(['docker','inspect',...ids]));if(peers.length!==8||peers.some(p=>!p.State.Running||p.State.Health?.Status!=='healthy'))throw Error('Se requieren ocho servicios saludables.')
 const bindings=peers.flatMap(p=>Object.values(p.NetworkSettings.Ports).flat().filter(Boolean))
 if(project==='app-mapeo-compose'){if(bindings.length!==4||bindings.some(b=>b.HostIp!=='127.0.0.1'))throw Error('Se requieren publicaciones exclusivamente loopback.')}
 else{if(bindings.length||peers.some(p=>p.Mounts.some(m=>m.Type==='volume'&&!m.Name.startsWith(project+'_'))))throw Error('Recuperación no aislada.');const nets=[...new Set(peers.flatMap(p=>Object.keys(p.NetworkSettings.Networks)))];if(JSON.parse(command(['docker','network','inspect',...nets])).some(n=>!n.Internal))throw Error('Red de ensayo no interna.')}
 const db=peers.find(p=>p.Config.Labels['com.docker.compose.service']==='db'),storage=peers.find(p=>p.Config.Labels['com.docker.compose.service']==='storage'),env=Object.fromEntries(storage.Config.Env.map(x=>{const i=x.indexOf('=');return[x.slice(0,i),x.slice(i+1)]}))
 const database=project==='app-mapeo-compose'?'postgres':'mapeo_recovered',fingerprint=project+':'+db.Id
 function query(text){return command(['docker','exec','-i',db.Id,'psql','-X','-qAt','-U','postgres','-d',database,'-v','ON_ERROR_STOP=1'],text).trim()}
 async function request(path,token=env.ANON_KEY,body,method=body===undefined?'GET':'POST'){
  if(!/^\/(auth|rest|storage)\/v1\//.test(path))throw Error('Ruta local no permitida.')
  const spec={path,token,key:token===env.SERVICE_KEY?env.SERVICE_KEY:env.ANON_KEY,body,method}
  if(project==='app-mapeo-compose'){
   const r=await fetch('http://127.0.0.1:54321'+path,{method,redirect:'error',headers:{apikey:spec.key,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(20000)});const text=await r.text();let data;try{data=JSON.parse(text)}catch{data=null}return{status:r.status,data}
  }
  const code=`const s=${JSON.stringify(spec)};try{const r=await fetch('http://api-gw:8000'+s.path,{method:s.method,redirect:'error',headers:{apikey:s.key,Authorization:'Bearer '+s.token,'Content-Type':'application/json'},body:s.body===undefined?undefined:JSON.stringify(s.body),signal:AbortSignal.timeout(20000)});const t=await r.text();let data;try{data=JSON.parse(t)}catch{data=null}process.stdout.write(JSON.stringify({status:r.status,data}));}catch{process.exitCode=1}`
  return JSON.parse(command(['docker','exec','-i',storage.Id,'node','--input-type=module'],code))
 }
 async function ok(path,token,body,method){const r=await request(path,token,body,method);if(r.status<200||r.status>=300){const e=Error('Operación denegada o no confirmada ('+r.status+').');e.code=r.data?.code||String(r.status);throw e}return r.data}
 return{project,fingerprint,database,db,storage,peers,query,request,ok,publicKey:env.ANON_KEY,serviceKey:env.SERVICE_KEY,
  rpc:(name,token,body={})=>ok('/rest/v1/rpc/'+name,token,body)}
}
