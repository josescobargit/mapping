/* global process,console */
import{createInterface}from'node:readline'
import{unlinkSync,writeFileSync,mkdirSync}from'node:fs'
import{randomUUID}from'node:crypto'
import{root}from'../scripts/local-db.mjs'
import{reviewFixtures,png}from'./m05-fixtures.mjs'
import{generateCode,storeCode}from'../scripts/operator-auth.mjs'
const f=await reviewFixtures(),files=[];let input
try{
 console.log('Laboratorio temporal M05: http://127.0.0.1:5174/ · Reportes / Incidencias / Acciones. Mantener esta terminal abierta.')
 console.log('fieldA y fieldOther: visitas ya finalizadas con reportes pendientes e incidencias. fieldB y zonalB: aislamiento territorial. supervisorA revisa ambos reportes.')
 console.log('Primero entra como global en Incidencias y configura un plazo ficticio por prioridad. supervisorA puede observar un reporte; fieldA responde y adjunta la imagen sintética. Regresa como supervisorA para revisar y verificar la implementación parcial independientemente.')
 for(const[name,a]of Object.entries(f.actors)){const file=storeCode(a.email,await generateCode(a.email));files.push(file);console.log(name+': código de un solo uso en '+file)}
 console.log('Copiar sólo code. No compartir archivos. Otro código: node supabase/scripts/operator-auth.mjs code ALIAS_DEL_ARCHIVO.')
 mkdirSync(root+'supabase/.local',{recursive:true,mode:0o700});const photo=root+'supabase/.local/m05-photo-'+randomUUID()+'.png';writeFileSync(photo,png,{mode:0o600});files.push(photo);console.log('Imagen sintética para seleccionar en los formularios: '+photo)
 console.log('No uses ubicación ni imágenes reales. Los reportes originales contienen GPS y fotografías sintéticos. Una acción correctiva exige imagen de resolución y verificación por otro usuario autorizado.')
 console.log('Enter o Ctrl+C limpia las evidencias, ejecuciones, planes, identidades, sesiones y códigos ficticios.')
 input=createInterface({input:process.stdin,output:process.stdout});await new Promise(resolve=>{input.once('line',resolve);input.once('SIGINT',resolve);input.once('close',resolve);process.once('SIGTERM',resolve)})
}finally{input?.close();for(const file of files)try{unlinkSync(file)}catch{/* consumido */}await f.cleanup();console.log('Laboratorio M05 eliminado; sin cuentas de prueba activas.')}
