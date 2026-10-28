/* global process,console */
import{createInterface}from'node:readline'
import{unlinkSync}from'node:fs'
import{offlineFixtures}from'./m07-fixtures.mjs'
import{generateCode,storeCode}from'../scripts/operator-auth.mjs'
const f=await offlineFixtures(),files=[];let input
try{
 console.log('Laboratorio temporal M07: http://127.0.0.1:5175/ · Mi jornada → Trabajo sin conexión. Mantener esta terminal abierta.')
 console.log('fieldA: visita ordinaria sin iniciar. fieldOther: visita excepcional en el equipo A; fieldB: otra zona. Sin ejecuciones precargadas. Usa únicamente GPS sintético o Preparar sin GPS.')
 for(const[name,a]of Object.entries(f.actors)){const file=storeCode(a.email,await generateCode(a.email));files.push(file);console.log(name+': código de un solo uso en '+file)}
 console.log('Copiar sólo code. No compartir archivos. Otro código: node supabase/scripts/operator-auth.mjs code ALIAS_DEL_ARCHIVO.')
 console.log('Primero Guarda copia autorizada con conexión. Desconecta en DevTools, prepara llegada, actividad e incidencia, guarda y recarga. Restablece conexión y pulsa Verificar y sincronizar. Para cerrar sin fotos de prueba puedes declarar No realizada con cantidades 0 y motivo ficticio; no inventes una ejecución real.')
 console.log('El laboratorio borra sólo sus filas de servidor. Al terminar usa Eliminar mis datos locales en este origen o borra el almacenamiento del perfil de prueba; no dejes borradores ficticios en un teléfono compartido.')
 console.log('Enter o Ctrl+C limpia las evidencias, ejecuciones, planes, identidades, sesiones y códigos ficticios.')
 input=createInterface({input:process.stdin,output:process.stdout});await new Promise(resolve=>{input.once('line',resolve);input.once('SIGINT',resolve);input.once('close',resolve);process.once('SIGTERM',resolve)})
}finally{input?.close();for(const file of files)try{unlinkSync(file)}catch{/* consumido */}await f.cleanup();console.log('Laboratorio M07 eliminado; sin cuentas de prueba activas.')}
