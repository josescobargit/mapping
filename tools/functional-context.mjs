/* global process */
import{readFileSync}from'node:fs'
import{command,literal,root}from'../supabase/scripts/operator-context.mjs'
export{literal}
export function trialContext(project){
 if(project!=='mapeo-functional-20261103'||process.env.DOCKER_HOST||process.env.DOCKER_CONTEXT)throw Error('Sólo ensayo local identificado.')
 const marker=JSON.parse(readFileSync(root+'infra/mobile/.local/'+project+'/identity.json','utf8'));if(marker.project!==project||marker.kind!=='functional-local'||marker.origin!=='http://127.0.0.1:5203')throw Error('Identidad del ensayo inválida.')
 const dc=JSON.parse(command(['docker','context','inspect']))[0];if(!dc.Endpoints.docker.Host.startsWith('unix://'))throw Error('Motor no local.')
 const ids=command(['docker','ps','-q','--filter','label=com.docker.compose.project='+project]).trim().split(/\s+/)
 const peers=JSON.parse(command(['docker','inspect',...ids]));if(peers.length!==10||peers.some(p=>p.State.Health?.Status!=='healthy'))throw Error('Ensayo incompleto.')
 for(const p of peers){const service=p.Config.Labels['com.docker.compose.service'],bindings=Object.values(p.NetworkSettings.Ports).flat().filter(Boolean);const configured=Object.values(p.HostConfig.PortBindings||{}).flat().filter(Boolean),expected=service==='edge'?[{HostIp:'127.0.0.1',HostPort:'5203'}]:[];if(JSON.stringify(bindings)!==JSON.stringify(expected)||JSON.stringify(configured)!==JSON.stringify(expected)||p.Mounts.some(m=>m.Type==='volume'&&!m.Name.startsWith(project+'_')))throw Error('Aislamiento incorrecto.')}
 const nets=[...new Set(peers.flatMap(p=>Object.keys(p.NetworkSettings.Networks)))];if(JSON.parse(command(['docker','network','inspect',...nets])).some(n=>!n.Internal&&n.Name!==project+'_front'))throw Error('La red debe ser interna.')
 const config=JSON.parse(readFileSync(root+'infra/mobile/.local/'+project+'/compose.json','utf8'))
 for(const peer of peers){
  const service=peer.Config.Labels['com.docker.compose.service'],declared=new Map(config.services[service].volumes?.map(v=>[v.target,v])??[])
  for(const mount of peer.Mounts){const expected=declared.get(mount.Destination);if(!expected||expected.type!==mount.Type)throw Error('Montaje no declarado.');if(mount.Type==='volume'&&mount.Name!==config.volumes[expected.source].name)throw Error('Volumen distinto del manifiesto.');if(mount.Type==='bind'&&(!expected.source.startsWith(root+'infra/mobile/.local/'+project+'/')||![expected.source,'/host_mnt'+expected.source].includes(mount.Source)))throw Error('Bind distinto del manifiesto.')}
 }
 const db=peers.find(p=>p.Config.Labels['com.docker.compose.service']==='db'),storage=peers.find(p=>p.Config.Labels['com.docker.compose.service']==='storage'),env=Object.fromEntries(storage.Config.Env.map(x=>{const i=x.indexOf('=');return[x.slice(0,i),x.slice(i+1)]}))
 function query(text){return command(['docker','exec','-i',db.Id,'psql','-X','-qAt','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1'],text).trim()}
 async function request(path,token=env.ANON_KEY,body,method=body===undefined?'GET':'POST'){
  if(!/^\/(auth|rest|storage)\/v1\//.test(path))throw Error('Ruta interna no autorizada.')
  const spec={path,token,key:token===env.SERVICE_KEY?env.SERVICE_KEY:env.ANON_KEY,body,method}
  const code=`const s=${JSON.stringify(spec)};const r=await fetch('http://api-gw:8000'+s.path,{method:s.method,redirect:'error',headers:{apikey:s.key,Authorization:'Bearer '+s.token,'Content-Type':'application/json'},body:s.body===undefined?undefined:JSON.stringify(s.body),signal:AbortSignal.timeout(20000)});const text=await r.text();let data;try{data=JSON.parse(text)}catch{data=null}process.stdout.write(JSON.stringify({status:r.status,data}));`
  return JSON.parse(command(['docker','exec','-i',storage.Id,'node','--input-type=module'],code))
 }
 async function ok(...args){const r=await request(...args);if(r.status<200||r.status>=300)throw Error('Operación interna denegada ('+r.status+').');return r.data}
 return{project,fingerprint:project+':'+db.Id,db,storage,peers,query,request,ok,publicKey:env.ANON_KEY,serviceKey:env.SERVICE_KEY,rpc:(name,token,body={})=>ok('/rest/v1/rpc/'+name,token,body)}
}
