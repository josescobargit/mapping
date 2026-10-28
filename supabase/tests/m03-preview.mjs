/* global process,console */
import assert from 'node:assert/strict'
import {createInterface} from 'node:readline'
import {unlinkSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {planningFixtures} from './m03-fixtures.mjs'
import {generateCode,storeCode} from '../scripts/operator-auth.mjs'
import {sql} from '../scripts/local-db.mjs'
const f=await planningFixtures(),files=[];let input
try{
 const today=sql("SELECT (statement_timestamp() AT TIME ZONE 'America/Guayaquil')::date").trim()
 for(const [worker,store]of [[f.actors.fieldA,f.stores[0]],[f.actors.fieldB,f.stores[2]]]){const r=await f.rpc('m03_save_assignment',f.actors.global,{target:null,worker:worker.id,store,service_date:today,start_local:'09:00',end_local:'10:00',activities:['audit'],notes:'Actividad ficticia de laboratorio',exception_reason:null,expected_version:null,operation_key:randomUUID(),reason:'Laboratorio temporal M03'});assert.equal(r.status,200,JSON.stringify(r.data))}
 const hour=Number(sql("SELECT extract(hour FROM statement_timestamp() AT TIME ZONE 'America/Guayaquil')::integer").trim()),start=String(hour).padStart(2,'0')+':00',end=hour===23?'23:59':String(hour+1).padStart(2,'0')+':00'
 const ex=await f.rpc('m03_save_assignment',f.actors.supervisorA,{target:null,worker:f.actors.fieldOther.id,store:f.stores[1],service_date:today,start_local:start,end_local:end,activities:['promotion'],notes:'Actividad ficticia temporal',exception_reason:'Cobertura temporal ficticia del equipo',expected_version:null,operation_key:randomUUID(),reason:'Laboratorio temporal M03'});assert.equal(ex.status,200,JSON.stringify(ex.data))
 console.log('Laboratorio M03: http://127.0.0.1:5174/ · Agenda / Rutas · mantener abierta esta terminal.')
 console.log('fieldA y fieldB tienen planificación ordinaria en zonas distintas; fieldOther tiene una excepción en la hora actual, sin concesión permanente.')
 for(const [name,a]of Object.entries(f.actors)){const file=storeCode(a.email,await generateCode(a.email));files.push(file);console.log(name+': código de un solo uso en '+file)}
 console.log('Pega sólo code en el acceso. Para otro código: node supabase/scripts/operator-auth.mjs code ALIAS_DEL_ARCHIVO.')
 console.log('Enter o Ctrl+C elimina los datos, cuentas, sesiones y archivos ficticios del laboratorio.')
 input=createInterface({input:process.stdin,output:process.stdout});await new Promise(resolve=>{input.once('line',resolve);input.once('SIGINT',resolve);input.once('close',resolve);process.once('SIGTERM',resolve)})
}finally{input?.close();for(const path of files)try{unlinkSync(path)}catch{/* consumido */}await f.cleanup();console.log('Laboratorio M03 eliminado; sin cuentas de prueba activas.')}
