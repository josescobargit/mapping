import type{ActivityType}from'../../types/domain'
export type GPS={availability:'ok'|'denied'|'unavailable'|'timeout';latitude?:number;longitude?:number;accuracy?:number}
export type Outcome='pending'|'complete'|'partial'|'not_done'
export type FormField={key:string;label:string;kind:'text'|'number'|'checkbox'|'select'|'signature';required_for:Exclude<Outcome,'pending'>[];options?:string[]}
export type Line={kind:'product'|'material';reference:string;label:string;unit:string;planned:number}
export type Definition={fields:FormField[];lines:Line[];min_before:number;min_after:number}
export const blankDefinition:Definition={fields:[{key:'observations',label:'Observaciones',kind:'text',required_for:['complete','partial']}],lines:[],min_before:0,min_after:0}
export type Evidence={id:string;object_path:string;kind:'before'|'after'|'other'|'signature';mime_type:string;byte_size:number;state:'pending'|'ready'|'failed'}
export type Quantity=Line&{id:string;actual:number|null;reason:string}
export type Activity={id:string;visit_id:string;activity_type:ActivityType;form_version_id:string;version_number:number;form_definition:Definition;outcome:Outcome;answers:Record<string,unknown>;reason:string;row_version:number;quantities:Quantity[];evidence:Evidence[]}
export type Visit={id:string;assignment_id:string;worker_id:string;zone_id:string;store_id:string;plan_snapshot:{name:string;address:string;radius:number;window_start:string;window_end:string;notes:string;exceptional:boolean};state:'checked_in'|'finished';row_version:number;checkin_at:string;checkout_at:string|null}
export type GPSEvent={id:string;kind:string;accuracy_m:number|null;distance_m:number|null;availability:string;verified:boolean;recorded_at:string;exception:{id:string;reason:string;status:'pending'|'approved'|'rejected';decision_reason:string|null}|null}
export type Detail={visit:Visit|null;can_start?:boolean;can_write?:boolean;can_close?:boolean;can_review?:boolean;window_start?:string;window_end?:string;activities:Activity[]|ActivityType[];gps?:GPSEvent[];incidents?:{id:string;description:string;created_at:string}[];history?:{at:string;reason:string;action:string}[]}
export type ExecutionRow=Visit&{worker_name:string;done_count:number;task_count:number;partial:boolean;incident_count:number;gps_state:string}
export type Version={id:string;version_number:number;definition:Definition;published_at:string}
export type FormTemplate={id:string;activity_type:ActivityType;name:string;form_versions:Version[]}
export interface ExecutionRepository{
 list(from:string,to:string,state:string,page:number):Promise<{rows:ExecutionRow[];total:number}>
 detail(assignment:string):Promise<Detail>
 checkin(assignment:string,gps:GPS,reason:string|null,key:string):Promise<string>
 checkout(visit:string,gps:GPS,reason:string|null,version:number,key:string):Promise<void>
 save(activity:Activity,outcome:Exclude<Outcome,'pending'>,answers:Record<string,unknown>,quantities:Quantity[],reason:string,key:string):Promise<void>
 incident(visit:string,description:string,key:string):Promise<string>
 review(id:string,decision:'approved'|'rejected',reason:string,key:string):Promise<void>
 forms():Promise<FormTemplate[]>
 publish(type:ActivityType,name:string,definition:Definition,reason:string,key:string):Promise<string>
 radius(store:string,radius:number,reason:string,key:string):Promise<void>
 upload(activity:string,kind:Evidence['kind'],file:File,status:(text:string)=>void):Promise<{id:string;path:string}>
 confirm(evidence:string):Promise<void>
 discard(evidence:Evidence):Promise<void>
 download(evidence:Evidence):Promise<Blob>
}
export const outcomeLabels:Record<Outcome,string>={pending:'Pendiente',complete:'Completa',partial:'Parcial',not_done:'No realizada'}
export const gpsLabels:Record<string,string>={verified:'GPS verificado',exception_pending:'Excepción GPS pendiente',exception_approved:'Excepción GPS aprobada · ubicación no verificada',exception_rejected:'Excepción GPS rechazada · ubicación no verificada'}
export function validateImage(file:{type:string;size:number}){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<1||file.size>10485760)throw Error('Usa JPEG, PNG o WebP de hasta 10 MiB.')}
export function readGPS(geolocation:Pick<Geolocation,'getCurrentPosition'>|undefined):Promise<GPS>{return new Promise(resolve=>{if(!geolocation){resolve({availability:'unavailable'});return}try{geolocation.getCurrentPosition(p=>resolve({availability:'ok',latitude:p.coords.latitude,longitude:p.coords.longitude,accuracy:p.coords.accuracy}),e=>resolve({availability:e.code===1?'denied':e.code===3?'timeout':'unavailable'}),{enableHighAccuracy:true,maximumAge:0,timeout:12000})}catch{resolve({availability:'unavailable'})}})}
