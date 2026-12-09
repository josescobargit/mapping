export type AuthEnvironment = { kind:'local' } | { kind:'mobile-trial'; origin:string; browserOrigin:string } | { kind:'cloud'; origin:string; browserOrigin:string }
export function authTarget(url:string,environment:AuthEnvironment={kind:'local'}):string {
  const parsed=new URL(url)
  if(parsed.pathname!=='/'||parsed.search||parsed.hash||parsed.username||parsed.password)throw Error('Origen de API inválido.')
  if(environment.kind==='local') {
    if(parsed.origin!=='http://127.0.0.1:54321')throw Error('Se requiere Supabase local en 127.0.0.1:54321.')
  } else if(environment.kind==='mobile-trial') {
    const trusted=new URL(environment.origin)
    if(trusted.protocol!=='https:'||trusted.port||trusted.pathname!=='/'||trusted.search||trusted.hash||trusted.username||trusted.password||trusted.hostname==='localhost'||/^\d|:/.test(trusted.hostname)||parsed.origin!==trusted.origin||environment.browserOrigin!==trusted.origin)throw Error('Ensayo móvil requiere el origen HTTPS compilado y API del mismo origen.')
  } else if(environment.kind==='cloud') {
    // Nube: solo el proyecto Supabase compilado (https://<ref>.supabase.co) y una app servida por https.
    const trusted=new URL(environment.origin)
    if(trusted.protocol!=='https:'||!/^[a-z0-9]{20}\.supabase\.co$/.test(trusted.hostname)||trusted.port||trusted.pathname!=='/'||parsed.origin!==trusted.origin||!environment.browserOrigin.startsWith('https://'))throw Error('La app en la nube requiere https y el proyecto Supabase compilado.')
  } else throw Error('Entorno autenticado desconocido.')
  return parsed.origin
}
export function buildEnvironment(kind:string,origin:string,browserOrigin:string):AuthEnvironment {
  if(kind==='supabase')return {kind:'local'}
  if(kind==='mobile-trial')return {kind:'mobile-trial',origin,browserOrigin}
  if(kind==='nube')return {kind:'cloud',origin,browserOrigin}
  throw Error('Modo autenticado no permitido.')
}
