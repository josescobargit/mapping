import type{Definition,GPS,Outcome}from'../execution/types'
export type CachedForm={activity_type:string;form_version_id:string;version_number:number;definition:Definition;execution_version:number|null;outcome:Outcome|null;answers:Record<string,unknown>|null;reason:string|null;quantities:{kind:string;reference:string;label:string;unit:string;planned:number;actual:number|null;reason:string}[]}
export type CachedAssignment={id:string;route_run_id:string;service_date:string;window_start:string;window_end:string;status:string;exceptional:boolean;row_version:number;context_allowed:boolean;name:string;address:string;notes:string;visit:{id:string;state:string;row_version:number}|null;forms:CachedForm[]}
export type CachedReport={id:string;assignment_id:string;revision_id:string;state:string;observations:string[]}
export type Snapshot={local_saved_at?:number;user_id:string;as_of:string;total:number;assignments:CachedAssignment[];reports:CachedReport[]}
export type Kind='arrival'|'activity'|'incident'|'departure'|'response'
export type Receipt={confirmed:true;result:Record<string,unknown>;declared_at:string;received_at:string;delta_seconds:number}
export type Operation={id:string;owner:string;device:string;kind:Kind;declaredAt:string;payload:Record<string,unknown>;label:string;draftId?:string;createdAt:number;state:'queued'|'sending'|'pending'|'accepted'|'rejected'|'intervention'|'abandoned';error?:string;receipt?:Receipt;dependency?:string}
export type Draft={id:string;owner:string;label:string;data:Record<string,unknown>;savedAt:number}
export interface LocalStore{snapshot(owner:string):Promise<Snapshot|null>;putSnapshot(owner:string,snapshot:Snapshot):Promise<void>;operations(owner:string):Promise<Operation[]>;putOperation(operation:Operation):Promise<void>;drafts(owner:string):Promise<Draft[]>;putDraft(draft:Draft):Promise<void>;device():Promise<string>;clear(owner:string,includeDrafts:boolean):Promise<void>}
export type ReceiptLog={operation_id:string;device_id:string;kind:Kind;declared_at:string;received_at:string;delta_seconds:number;result:Record<string,unknown>}
export interface OfflineRepository{snapshot(from:string,to:string):Promise<Snapshot>;send(operation:Operation):Promise<Receipt>;receipts():Promise<ReceiptLog[]>}
export type Lease={owner:string;confirmedAt:number;expiresAt:number}
export const LEASE_KEY='mapeo.offline.lease.v1'
export const labels:Record<Kind,string>={arrival:'Llegada preparada',activity:'Actividad preparada',incident:'Incidencia preparada',departure:'Salida preparada',response:'Respuesta preparada'}
export function leaseValid(lease:Lease|null,now=Date.now()){return !!lease&&/^[0-9a-f-]{36}$/i.test(lease.owner)&&Number.isFinite(lease.confirmedAt)&&now>=lease.confirmedAt&&now<lease.expiresAt&&lease.expiresAt<=lease.confirmedAt+86400000}
export function readLease(storage:Pick<Storage,'getItem'>):Lease|null{try{const value=JSON.parse(storage.getItem(LEASE_KEY)||'null') as Lease|null;return leaseValid(value)?value:null}catch{return null}}
export function gpsPayload(gps:GPS){return{...gps}}

export function cacheFresh(snapshot:Snapshot,now:number){return Number.isFinite(snapshot.local_saved_at)&&now>=snapshot.local_saved_at!&&now-snapshot.local_saved_at!<86400000}

export function pendingWork(operations:Operation[]) {
  const pending=operations.filter(o=>!['accepted','abandoned'].includes(o.state))
  return {pending:pending.length,attention:pending.filter(o=>['pending','rejected','intervention'].includes(o.state)).length}
}
