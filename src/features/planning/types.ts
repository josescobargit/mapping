import type {ActivityType} from '../../types/domain'
export const taskLabels:Record<ActivityType,string>={implementation:'Implementación',restocking:'Reposición',audit:'Auditoría de PDV',promotion:'Impulsación',supervision:'Supervisión'}
export type Pair={worker:string;worker_name:string;store:string;store_name:string;zone:string;zone_name:string;city_name:string;permanent:boolean}
export type Assignment={execution_state?:'checked_in'|'finished'|null;id:string;route_run_id:string;field_user_id:string;worker_name:string;store_id:string;store_name:string;zone_id:string;service_date:string;window_start:string;window_end:string;status:'planned'|'cancelled';exceptional:boolean;exception_reason:string|null;row_version:number;notes:string;activities:ActivityType[];context_allowed:boolean}
export type Stop={store:string;start:string;end:string;activities:ActivityType[];notes:string}
export type Template={id:string;name:string;field_user_id:string;weekdays:number[];active:boolean;row_version:number;supersedes_id:string|null;stops:Stop[]}
export type Filters={from:string;to:string;worker:string;zone:string;status:string;page:number}
export type PlanInput={id:string|null;worker:string;store:string;date:string;start:string;end:string;activities:ActivityType[];notes:string;exception:string|null;version:number|null;key:string;reason:string}
export interface PlanningRepository{
 options():Promise<{pairs:Pair[]}>
 agenda(f:Filters):Promise<{rows:Assignment[];total:number}>
 save(i:PlanInput):Promise<string>
 cancel(id:string,version:number,key:string,reason:string):Promise<void>
 templates():Promise<Template[]>
 saveTemplate(t:Omit<Template,'supersedes_id'|'row_version'|'id'>&{id:string|null;version:number|null;key:string;reason:string}):Promise<string>
 generate(template:string,from:string,to:string,key:string,reason:string):Promise<string[]>
 context(id:string):Promise<{name:string;address:string;latitude:number|null;longitude:number|null}>
 history(id:string):Promise<{at:string;action:string;reason:string}[]>
}
export function localDate(now=new Date()){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Guayaquil',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)}
export function localTime(iso:string){return new Intl.DateTimeFormat('en-GB',{timeZone:'America/Guayaquil',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(iso))}
export function validateWindow(date:string,start:string,end:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date+'T12:00:00Z'))||new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date||!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(end)||start>=end)throw Error('Indica una fecha y una ventana válida dentro del mismo día.')}
