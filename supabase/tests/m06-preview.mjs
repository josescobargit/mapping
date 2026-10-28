/* global process,console */
import{createInterface}from'node:readline'
import{unlinkSync}from'node:fs'
import{dashboardFixtures}from'./m06-fixtures.mjs'
import{generateCode,storeCode}from'../scripts/operator-auth.mjs'
const f=await dashboardFixtures(),files=[];let input
try{
 console.log('Laboratorio temporal M06: http://127.0.0.1:5174/ · Panorama / Mapa de supervisión / Mi jornada. Mantener esta terminal abierta.')
 console.log('fieldA y fieldOther: visitas ya finalizadas con reportes pendientes e incidencias. fieldB y zonalB: aislamiento territorial. supervisorA revisa ambos reportes.')
 console.log('Selecciona Desde '+f.dates.from+' y Hasta '+f.dates.to+'. Global: 6 visitas, 40% (2/5), 2 finalizadas, 1 en curso, 2 pendientes y 1 cancelada. Supervisor A: 5; zonal B: 1; fieldA: 4 sin mapa general. Hay PDV sin ubicación y una implementación parcial.')
 console.log('El mapa base está desactivado inicialmente. Su activación solicita teselas de OpenStreetMap por internet; los marcadores locales no requieren ese servicio.')
 for(const[name,a]of Object.entries(f.actors)){const file=storeCode(a.email,await generateCode(a.email));files.push(file);console.log(name+': código de un solo uso en '+file)}
 console.log('Copiar sólo code. No compartir archivos. Otro código: node supabase/scripts/operator-auth.mjs code ALIAS_DEL_ARCHIVO.')
 console.log('No uses información real. La cohorte M04/M05 es sintética; M06 no modifica evidencias ni inicia seguimiento GPS.')
 console.log('Enter o Ctrl+C limpia las evidencias, ejecuciones, planes, identidades, sesiones y códigos ficticios.')
 input=createInterface({input:process.stdin,output:process.stdout});await new Promise(resolve=>{input.once('line',resolve);input.once('SIGINT',resolve);input.once('close',resolve);process.once('SIGTERM',resolve)})
}finally{input?.close();for(const file of files)try{unlinkSync(file)}catch{/* consumido */}await f.cleanup();console.log('Laboratorio M06 eliminado; sin cuentas de prueba activas.')}
