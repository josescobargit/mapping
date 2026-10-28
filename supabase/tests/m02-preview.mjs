/* global process,console */
// Laboratorio temporal para revisión manual; no es aprovisionamiento de cuentas definitivas.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { unlinkSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { fixtures } from './m02-fixtures.mjs'
import { generateCode,storeCode } from '../scripts/operator-auth.mjs'
if(process.env.MAPEO_M02_ALLOW_FIXTURES!=='LOCAL_DESECHABLE_AUTORIZADO')throw Error('Se requiere autorización explícita de fixtures locales.')
const f=await fixtures(),files=[];let input
try{
 const chain=await f.rpc('m02_save_chain',f.actors.global,{target:null,chain_name:'Cadena ficticia de laboratorio',enabled:true,expected_version:null,operation_key:randomUUID(),reason:'Laboratorio temporal M02'});assert.equal(chain.status,200)
 for(const [i,zone]of f.zones.entries()){
  const r=await f.rpc('m02_save_store',f.actors.global,{target:null,zone,chain:i===0?chain.data:null,data:{name:`PDV ficticio ${i===0?'A':'B'}`,address:`Calle ficticia ${i+1}`,business_reference:null,latitude:null,longitude:null},enabled:true,expected_version:null,operation_key:randomUUID(),reason:'Laboratorio temporal M02',duplicate_reason:null});assert.equal(r.status,200)
  for(const kind of ['supervisor','field']){const actor=f.actors[kind+(i===0?'A':'B')];assert.equal((await f.rpc('m02_set_store_access',f.actors.global,{store:r.data,target_user:actor.id,kind,enabled:true,reason:'Laboratorio temporal M02'})).status,204)}
 }
 console.log('Laboratorio ficticio en http://127.0.0.1:5174/; mantener esta terminal abierta.')
 for(const [name,actor]of Object.entries(f.actors)){const file=storeCode(actor.email,await generateCode(actor.email));files.push(file);console.log(`${name}: código de un solo uso en ${file}`)}
 console.log('Pegar sólo el campo code del archivo en el acceso local. Cada código se consume una vez.')
 console.log('Para emitir otro: node supabase/scripts/operator-auth.mjs code ALIAS_DEL_ARCHIVO')
 console.log('Pulsa Enter o Ctrl+C para eliminar las identidades, sesiones, códigos y registros ficticios de este laboratorio.')
 input=createInterface({input:process.stdin,output:process.stdout})
 await new Promise(resolve=>{input.once('line',resolve);input.once('SIGINT',resolve);input.once('close',resolve);process.once('SIGTERM',resolve)})
}finally{input?.close();for(const file of files)try{unlinkSync(file)}catch{/* consumido/borrado manualmente */}await f.cleanup();console.log('Laboratorio eliminado; cero cuentas o sesiones ficticias activas.')}
