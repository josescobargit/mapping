/* global process,console */
import{createInterface}from'node:readline'
import{unlinkSync,writeFileSync,mkdirSync}from'node:fs'
import{randomUUID}from'node:crypto'
import{root}from'../scripts/local-db.mjs'
import{executionFixtures,png}from'./m04-fixtures.mjs'
import{generateCode,storeCode}from'../scripts/operator-auth.mjs'
const f=await executionFixtures(),files=[];let input
try{
 console.log('Laboratorio temporal M04: http://127.0.0.1:5174/ · Agenda → Ejecución. Mantener esta terminal abierta.')
 console.log('fieldA: visita ordinaria. fieldOther: visita excepcional M03 sin concesión permanente. fieldB: otra zona. Supervisores A/B y administradores para verificar aislamiento.')
 console.log('Las ventanas de prueba cubren el día local hasta 23:59. Formularios ficticios: fotografías antes/después, observaciones y cantidades.')
 for(const[name,a]of Object.entries(f.actors)){const file=storeCode(a.email,await generateCode(a.email));files.push(file);console.log(name+': código de un solo uso en '+file)}
 console.log('Copiar sólo code. No compartir archivos. Otro código: node supabase/scripts/operator-auth.mjs code ALIAS_DEL_ARCHIVO.')
 mkdirSync(root+'supabase/.local',{recursive:true,mode:0o700});const photo=root+'supabase/.local/m04-photo-'+randomUUID()+'.png';writeFileSync(photo,png,{mode:0o600});files.push(photo);console.log('Imagen sintética para seleccionar en los formularios: '+photo)
 console.log('En este laboratorio no uses ubicación ni imágenes reales: simula GPS explícitamente en DevTools o deniega el permiso y justifica una excepción ficticia.')
 console.log('Enter o Ctrl+C limpia las evidencias, ejecuciones, planes, identidades, sesiones y códigos ficticios.')
 input=createInterface({input:process.stdin,output:process.stdout});await new Promise(resolve=>{input.once('line',resolve);input.once('SIGINT',resolve);input.once('close',resolve);process.once('SIGTERM',resolve)})
}finally{input?.close();for(const file of files)try{unlinkSync(file)}catch{/* consumido */}await f.cleanup();console.log('Laboratorio M04 eliminado; sin cuentas de prueba activas.')}
