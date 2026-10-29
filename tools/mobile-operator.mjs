/* global process,console,setTimeout */
// Adaptador de transporte de ensayo: las operaciones siguen usando Operator y RPC M01.
import{randomBytes,randomUUID}from'node:crypto'
import{mkdirSync,openSync,writeFileSync,closeSync,readFileSync,lstatSync}from'node:fs'
import{pathToFileURL}from'node:url'
import{Operator,validateRequest}from'../supabase/scripts/operator.mjs'
import{trialContext,literal}from'./mobile-trial-context.mjs'
export function privateJSON(folder,value){mkdirSync(folder,{recursive:true,mode:0o700});const file=folder+'/'+randomUUID()+'.json',fd=openSync(file,'wx',0o600);try{writeFileSync(fd,JSON.stringify(value)+'\n')}finally{closeSync(fd)}return file}
export async function bootstrapTrial(ctx,alias){
 if(!/^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.(invalid|test)$/.test(alias))throw Error('Sólo alias ficticio explícito.')
 if(ctx.query('SELECT count(*) FROM auth.users')!=='0'||ctx.query("SELECT count(*) FROM private.user_access WHERE active AND role_code='admin' AND scope_mode='global'")!=='0')throw Error('Bootstrap requiere ensayo completamente vacío; no crea administradores adicionales.')
 const user=await ctx.ok('/auth/v1/admin/users',ctx.serviceKey,{email:alias,email_confirm:true,password:randomBytes(48).toString('base64url')})
 ctx.query(`BEGIN;SELECT pg_advisory_xact_lock(741923,1);SET LOCAL app.audit_reason='Bootstrap inicial explícito de ensayo ficticio aislado';DO $g$ BEGIN IF EXISTS(SELECT 1 FROM private.user_access WHERE role_code='admin' AND scope_mode='global' AND active) OR (SELECT count(*) FROM auth.users)<>1 THEN RAISE EXCEPTION 'Ensayo ya aprovisionado'; END IF; END $g$;UPDATE private.user_access SET role_code='admin',scope_mode='global',active=true WHERE user_id=${literal(user.id)} AND NOT active AND role_code IS NULL;COMMIT;`)
 await new Promise(resolve=>setTimeout(resolve,1300))
 const link=await ctx.ok('/auth/v1/admin/generate_link',ctx.serviceKey,{type:'magiclink',email:alias}),code=link.hashed_token||link.properties?.hashed_token
 if(!code)throw Error('No se obtuvo código; no se regenera automáticamente.')
 const op=new Operator(ctx);return privateJSON(op.folder,{project:ctx.project,email:alias,code,type:'magiclink'})
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const[project,action,a,b,...extra]=process.argv.slice(2);if(extra.length||!['bootstrap','login','status','apply','logout'].includes(action))throw Error('Uso inválido');const ctx=trialContext(project),op=new Operator(ctx);let result
 if(action==='bootstrap')result={code_file:await bootstrapTrial(ctx,a)}
 else if(action==='login')result={session_file:await op.login(a)}
 else if(action==='status')result={status_file:await op.status(a)}
 else if(action==='logout')result=await op.logout(a)
 else{const stat=lstatSync(b);if(!stat.isFile()||stat.isSymbolicLink()||(stat.mode&0o077))throw Error('Solicitud debe ser privada');result=await op.apply(a,validateRequest(JSON.parse(readFileSync(b,'utf8'))))}
 console.log(JSON.stringify(result))
 }catch{console.error('Operación no completada; revisa archivos privados del ensayo. No se imprimen códigos ni tokens.');process.exitCode=1}
}
