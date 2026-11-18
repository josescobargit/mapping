export type AuthEnvironment = { kind:'pilot-cloud'|'pilot-lab'; origin:string; browserOrigin:string; allowedOrigins:string[] } | { kind:'local' } | { kind:'commercial-office-lab'; origin:string; browserOrigin:string } | { kind:'commercial-lab'; origin:string; browserOrigin:string } | { kind:'functional-trial'; origin:string; browserOrigin:string } | { kind:'operational'; origin:string; browserOrigin:string } | { kind:'mobile-trial'; origin:string; browserOrigin:string }
export function authTarget(url:string,environment:AuthEnvironment={kind:'local'}):string {
  const parsed=new URL(url)
  if(parsed.pathname!=='/'||parsed.search||parsed.hash||parsed.username||parsed.password)throw Error('Origen de API inválido.')
  if(environment.kind==='pilot-cloud'){const trusted=new URL(environment.origin);if(trusted.protocol!=='https:'||trusted.port||trusted.hostname==='localhost'||/^\d|:/.test(trusted.hostname)||parsed.origin!==trusted.origin||environment.browserOrigin!==trusted.origin)throw Error('El piloto online requiere su origen HTTPS compilado.')} else if(environment.kind==='pilot-lab') {
    if(!environment.allowedOrigins.includes(parsed.origin)||environment.browserOrigin!==parsed.origin||!(parsed.protocol==='https:'||parsed.origin==='http://127.0.0.1:5231'||parsed.origin==='http://127.0.0.1:5232'||parsed.origin==='http://127.0.0.1:5241'||parsed.origin==='http://127.0.0.1:5251'))throw Error('El piloto requiere un origen aislado HTTPS permitido y API del mismo origen.')
  } else if(environment.kind==='local') {
    if(parsed.origin!=='http://127.0.0.1:54321')throw Error('Se requiere Supabase local en 127.0.0.1:54321.')
  } else if(environment.kind==='commercial-office-lab') {
    if(environment.origin!=='http://127.0.0.1:5221'||parsed.origin!==environment.origin||environment.browserOrigin!==environment.origin)throw Error('Laboratorio nacional requiere su origen loopback independiente exacto.')
  } else if(environment.kind==='commercial-lab') {
    if(environment.origin!=='http://127.0.0.1:5211'||parsed.origin!==environment.origin||environment.browserOrigin!==environment.origin)throw Error('Laboratorio comercial requiere su origen loopback independiente exacto.')
  } else if(environment.kind==='functional-trial') {
    if(environment.origin!=='http://127.0.0.1:5203'||parsed.origin!==environment.origin||environment.browserOrigin!==environment.origin)throw Error('Ensayo funcional requiere su origen loopback exacto y API del mismo origen.')
  } else if(environment.kind==='mobile-trial'||environment.kind==='operational') {
    const trusted=new URL(environment.origin)
    if(trusted.protocol!=='https:'||trusted.port||trusted.pathname!=='/'||trusted.search||trusted.hash||trusted.username||trusted.password||trusted.hostname==='localhost'||/^\d|:/.test(trusted.hostname)||parsed.origin!==trusted.origin||environment.browserOrigin!==trusted.origin)throw Error('Ensayo móvil requiere el origen HTTPS compilado y API del mismo origen.')
  } else throw Error('Entorno autenticado desconocido.')
  return parsed.origin
}
export function buildEnvironment(kind:string,origin:string,browserOrigin:string,allowedOrigins:string[]=[]):AuthEnvironment {
  if(kind==='pilot-cloud')return {kind:'pilot-cloud',origin,browserOrigin,allowedOrigins:[origin]}
  if(kind==='pilot-lab')return {kind:'pilot-lab',origin,browserOrigin,allowedOrigins}
  if(kind==='operational')return {kind:'operational',origin,browserOrigin}
  if(kind==='supabase')return {kind:'local'}
  if(kind==='commercial-office-lab')return {kind:'commercial-office-lab',origin,browserOrigin}
  if(kind==='commercial-lab')return {kind:'commercial-lab',origin,browserOrigin}
  if(kind==='functional-trial')return {kind:'functional-trial',origin,browserOrigin}
  if(kind==='mobile-trial')return {kind:'mobile-trial',origin,browserOrigin}
  throw Error('Modo autenticado no permitido.')
}
