import type{SupabaseClient}from'@supabase/supabase-js'
import type{ExecutionRepository,FormTemplate}from'./types'
import{validateImage}from'./types'
function check(e:{code?:string;message?:string}|null){if(!e)return;if(['42501'].includes(e.code||''))throw Error('Acceso denegado: revisa sesión, propiedad, zona, equipo y vigencia.');if(['PT409','22023','23514','23505','22P02'].includes(e.code||''))throw Error(e.message||'Revisa los datos o vuelve a cargar.');throw Error('No se pudo completar la operación. Revisa la conexión; no se ha cambiado a datos demo.')}
export function createExecutionRepository(client:SupabaseClient):ExecutionRepository{
 async function rpc<T>(name:string,args:Record<string,unknown>):Promise<T>{const r=await client.rpc(name,args);check(r.error);return r.data as T}
 return{
 list:(date_from,date_to,state_filter,page)=>rpc('m04_list',{date_from,date_to,state_filter,page}),detail:assignment=>rpc('m04_detail',{assignment}),checkin:(assignment,gps,exception_reason,operation_key)=>rpc('m04_checkin',{assignment,gps,exception_reason,operation_key}),
 async checkout(visit,gps,exception_reason,expected_version,operation_key){await rpc('m04_checkout',{visit,gps,exception_reason,expected_version,operation_key})},
 async save(a,outcome,answers,quantities,reason,operation_key){await rpc('m04_save_activity',{activity:a.id,outcome,answers,quantities:quantities.map(q=>({id:q.id,actual:q.actual,reason:q.reason})),reason,expected_version:a.row_version,operation_key})},
 incident:(visit,description,operation_key)=>rpc('m04_incident',{visit,activity:null,description,operation_key}),async review(exception,decision,reason,operation_key){await rpc('m04_review_exception',{exception,decision,reason,operation_key})},
 async forms(){const r=await client.from('form_templates').select('id,name,activity_type,form_versions(id,version_number,definition,published_at)').order('activity_type');check(r.error);return(r.data??[]) as FormTemplate[]},publish:(activity_type,form_name,definition,reason,operation_key)=>rpc('m04_publish',{activity_type,form_name,definition,reason,operation_key}),async radius(store,radius,reason,operation_key){await rpc('m04_set_radius',{store,radius,reason,operation_key})},
 async upload(activity,kind,file,status){validateImage(file);status('Reservando evidencia…');const e=await rpc<{id:string;path:string}>('m04_prepare_evidence',{activity,kind,mime:file.type,bytes:file.size,operation_key:crypto.randomUUID()});status('Cargando archivo privado…');const r=await client.storage.from('mapeo-evidence').upload(e.path,file,{upsert:false,contentType:file.type});if(r.error)throw Error('Carga incompleta. Revisa la reserva pendiente: puedes comprobarla o descartarla.');status('Verificando carga en servidor…');await rpc('m04_finish_upload',{evidence:e.id,complete:true});return e},
 async confirm(evidence){await rpc('m04_finish_upload',{evidence,complete:true})},async discard(e){const r=await client.storage.from('mapeo-evidence').remove([e.object_path]);if(r.error)throw Error('No se pudo eliminar la carga incompleta. Conservamos su reserva para reintentar.');await rpc('m04_finish_upload',{evidence:e.id,complete:false})},async download(e){const r=await client.storage.from('mapeo-evidence').download(e.object_path);if(r.error||!r.data)throw Error('Evidencia privada no disponible o sin autorización.');return r.data},
 }
}
// Decodifica sin dependencias; Safari puede carecer de createImageBitmap o rechazar un formato.
async function photoSource(file:File):Promise<{image:CanvasImageSource;width:number;height:number;close:()=>void}> {
 if(typeof createImageBitmap==='function')try{const bitmap=await createImageBitmap(file);return{image:bitmap,width:bitmap.width,height:bitmap.height,close:()=>bitmap.close()}}catch{/* Intenta el decodificador de imágenes del navegador. */}
 const url=URL.createObjectURL(file)
 try{const image=new Image();await new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=()=>reject(Error('No se pudo leer la fotografía. Selecciona otra imagen JPEG, PNG o WebP compatible.'));image.src=url});return{image,width:image.naturalWidth,height:image.naturalHeight,close:()=>URL.revokeObjectURL(url)}}catch(e){URL.revokeObjectURL(url);throw e}
}
export async function preparePhoto(file:File):Promise<File>{
 const heif=['image/heic','image/heif'].includes(file.type)||(file.type===''&&/\.(heic|heif)$/i.test(file.name))
 if(heif){if(file.size<1||file.size>10485760)throw Error('Usa una fotografía de hasta 10 MiB.')}else validateImage(file)
 let source:Awaited<ReturnType<typeof photoSource>>
 try{source=await photoSource(file)}catch(e){if(heif)throw Error('Este navegador no puede procesar HEIC/HEIF. Selecciona o exporta una copia JPEG de hasta 10 MiB.');throw e}
 try{if(!source.width||!source.height)throw Error('La fotografía no contiene una imagen válida.');const scale=Math.min(1,2048/Math.max(source.width,source.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(source.width*scale));canvas.height=Math.max(1,Math.round(source.height*scale));const ctx=canvas.getContext('2d');if(!ctx)throw Error('Este navegador no puede preparar fotografías. Conserva el trabajo y selecciona una imagen desde un navegador compatible.');ctx.drawImage(source.image,0,0,canvas.width,canvas.height);const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('No se pudo preparar la imagen. Vuelve a seleccionar la fotografía.')),'image/jpeg',0.9));const result=new File([blob],'evidencia.jpg',{type:'image/jpeg'});validateImage(result);return result}finally{source.close()}
}
