export type Person = {id:string;label:string;alias:string|null;role:'admin'|'supervisor'|'field'|null;scope:'global'|'zones';active:boolean;zones:string[]}
export type Operation = {id:string;kind:string;payload:Record<string,unknown>;reason:string;state:string;created_at:string;expected_user:string|null;requested_by:string|null}
export type Personnel = {users:Person[];cities:{id:string;name:string;active:boolean}[];zones:{id:string;city_id:string;name:string;active:boolean}[];supervision:{id:string;supervisor_id:string;worker_id:string;revoked_at:string|null}[];operations:Operation[];issues:string[]}
export type Change = {kind:string;payload:Record<string,unknown>;operation_key:string;reason:string}
export interface PersonnelRepository {
 load():Promise<Personnel>
 audit():Promise<{id:string;actor_name:string|null;actor_id:string|null;entity_name:string;entity_id:string;action:string;reason:string|null;occurred_at:string}[]>
 apply(change:Change):Promise<{user?:string;code?:string;state:string;result?:{id:string}}>
 label(id:string,label:string,reason:string):Promise<void>
}
export const personnelRole = {admin:'Administrador',supervisor:'Supervisor',field:'Mercaderista'}
// Suspension preserves the territory; deactivation removes it. Both deny access immediately.
export function personnelState(person:Person){return person.active?'Activo':!person.role?'Pendiente de habilitación':person.zones.length?'Suspendido':'Desactivado'}
