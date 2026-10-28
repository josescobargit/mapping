/* global console, process, fetch, AbortSignal, setTimeout */
import { mkdirSync, openSync, writeFileSync, closeSync } from 'node:fs'
import { randomBytes, randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { verifyLocal,localKeys,sql,literal,api,root } from './local-db.mjs'

export async function authAdmin(path, body) {
  const {service}=localKeys()
  const r=await fetch(api+'/auth/v1/'+path,{method:'POST',redirect:'error',headers:{apikey:service,Authorization:`Bearer ${service}`,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)})
  if(!r.ok)throw Error(`Auth local rechazó la operación (${r.status}); no se imprimen datos sensibles.`)
  return r.json()
}
function validateEmail(email) {
  if(typeof email!=='string'||! /^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.(invalid|test)$/.test(email))throw Error('Proporciona explícitamente un alias ficticio terminado en .invalid o .test.')
}
export async function bootstrap(email) {
  validateEmail(email);verifyLocal()
  if(sql("SELECT count(*) FROM private.user_access WHERE role_code='admin' AND scope_mode='global' AND active;").trim()!=='0')throw Error('Ya existe un global activo; bootstrap bloqueado.')
  const user=await authAdmin('admin/users',{email,email_confirm:true,password:randomBytes(48).toString('base64url')})
  try {
    sql(`BEGIN; SELECT pg_advisory_xact_lock(741923,1); SET LOCAL app.audit_reason='Bootstrap inicial explícito del administrador global local';
      DO $guard$ BEGIN
        IF EXISTS(SELECT 1 FROM private.user_access WHERE role_code='admin' AND scope_mode='global' AND active) THEN RAISE EXCEPTION 'Ya existe administrador global'; END IF;
        IF NOT EXISTS(SELECT 1 FROM private.user_access WHERE user_id=${literal(user.id)} AND NOT active AND role_code IS NULL) THEN RAISE EXCEPTION 'Identidad no es un alta inactiva nueva'; END IF;
      END $guard$;
      UPDATE private.user_access SET role_code='admin',scope_mode='global',active=true WHERE user_id=${literal(user.id)}; COMMIT;`)
  } catch(error) {
    // Sólo compensar el alta propia si no llegó a activarse, nunca borrar terceros.
    if(sql(`SELECT active FROM private.user_access WHERE user_id=${literal(user.id)};`).trim()==='f'){
      sql(`BEGIN; DELETE FROM private.user_access WHERE user_id=${literal(user.id)}; DELETE FROM public.profiles WHERE id=${literal(user.id)}; DELETE FROM private.audit_events WHERE entity_id=${literal(user.id)}; COMMIT;`)
      const k=localKeys();await fetch(api+'/auth/v1/admin/users/'+user.id,{method:'DELETE',headers:{apikey:k.service,Authorization:`Bearer ${k.service}`}})
    }
    throw error
  }
  await new Promise(resolve=>setTimeout(resolve,1200))
  return user.id
}
export async function generateCode(email) {
  validateEmail(email);verifyLocal()
  // No aprovisiona implícitamente ni activa: sólo identidades existentes autorizadas.
  if(sql(`SELECT count(*) FROM auth.users u JOIN private.user_access a ON a.user_id=u.id WHERE u.email=${literal(email)} AND a.active AND a.role_code IS NOT NULL;`).trim()!=='1')throw Error('No existe una identidad activa autorizada con ese alias.')
  const result=await authAdmin('admin/generate_link',{type:'magiclink',email})
  const code=result.hashed_token||result.properties?.hashed_token
  if(!code)throw Error('Auth no devolvió un código.')
  return code
}
export function storeCode(email,code) {
  const folder=root+'supabase/.local/codes';mkdirSync(folder,{recursive:true,mode:0o700})
  const file=folder+'/'+randomUUID()+'.json'
  const descriptor=openSync(file,'wx',0o600)
  try{writeFileSync(descriptor,JSON.stringify({email,code,type:'magiclink',created_at:new Date().toISOString()},null,2)+'\n')}finally{closeSync(descriptor)}
  return file
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [operation,email,...extra]=process.argv.slice(2)
  if(extra.length||!['bootstrap','code'].includes(operation))throw Error('Uso: node supabase/scripts/operator-auth.mjs bootstrap|code ALIAS_FICTICIO')
  if(operation==='bootstrap')await bootstrap(email)
  const file=storeCode(email,await generateCode(email))
  console.log('Código de un solo uso guardado con permisos 0600 en: '+file)
  console.log('Pégalo en el acceso local y elimina el archivo al consumirlo. No compartir ni subir a Git.')
}
