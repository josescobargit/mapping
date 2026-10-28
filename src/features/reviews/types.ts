import type{Detail,Evidence}from'../execution/types'
export type State='pending'|'approved'|'observed'
export type Decision={id:string;reviewer_id:string;reviewer_name?:string;decision:string;reason:string;reviewed_at:string}
export type Revision={id:string;report_id:string;revision_number:number;previous_id:string|null;author_id:string;author_name:string;kind:'original'|'clarification'|'correction_proposal';statement:string;reason:string;created_at:string;submitted_at:string|null;abandoned_at:string|null;evidence:Evidence[];reviews:Decision[]}
export type Report={id:string;visit_id:string;state:State;current_revision_id:string;version:number}
export type ReportRow=Report&{worker_id:string;worker_name:string;store_id:string;store_name:string;zone_id:string;zone_name:string;checkout_at:string;implementation_pending:boolean;gps_pending:boolean}
export type Verification={id:string;activity_id:string;report_id:string;revision_id:string;state:'pending'|'verified'|'observed';version:number;reviews:Decision[]}
export type History={at:string;action:string;reason:string;actor_id:string|null}
export type ReportDetail={report:Report;can_decide:boolean;can_respond:boolean;execution:Detail;revisions:Revision[];implementations:Verification[];history:History[]}
export type Named={id:string;name?:string;full_name?:string}
export type Options={workers:Named[];supervisors:Named[];stores:Named[];zones:Named[]}
export type Filters={from:string;to:string;worker:string;supervisor:string;zone:string;store:string;activity:string;state:string;page:number}
export type Priority={id:string;code:'low'|'normal'|'high'|'critical';label:string;due_hours:number;created_at:string}
export type Case={id:string;incident_id:string;classification:string;priority_id:string|null;owner_id:string|null;due_at:string|null;state:'open'|'in_progress'|'resolved_pending_verification'|'closed';version:number;closed_by:string|null;closed_at:string|null;close_reason:string|null}
export type CaseRow=Case&{description:string;store_name:string;zone_name:string;owner_name:string|null;priority_label:string|null;overdue:boolean}
export type Action={id:string;case_id:string;assignee_id:string;instructions:string;due_at:string;state:'assigned'|'in_progress'|'resolved_pending'|'observed'|'closed'|'cancelled';current_submission_id:string|null;version:number;created_by:string;assignee_name?:string;store_name?:string;overdue?:boolean}
export type Submission={id:string;action_id:string;previous_id:string|null;author_id:string;author_name:string;statement:string;reason:string;created_at:string;submitted_at:string|null;abandoned_at:string|null;evidence:Evidence[];reviews:Decision[]}
export type CaseDetail={case:Case;incident:{id:string;description:string;created_at:string;visit_id:string};store_name:string;can_manage:boolean;can_close:boolean;people:Named[];priorities:Priority[];actions:Action[];history:History[]}
export type ActionDetail={action:Action;store_name:string;classification:string;can_manage:boolean;can_verify:boolean;can_work:boolean;can_read_case:boolean;submissions:Submission[];history:History[]}
export interface ReviewRepository{
 reports(f:Filters):Promise<{rows:ReportRow[];total:number}>
 options():Promise<Options>
 report(id:string):Promise<ReportDetail>
 review(report:string,revision:string,decision:'approved'|'observed',reason:string,key:string):Promise<void>
 prepareResponse(report:string,revision:string,kind:'clarification'|'correction_proposal',statement:string,reason:string,key:string):Promise<string>
 submit(kind:'report'|'action',id:string,key:string):Promise<void>
 abandon(kind:'report'|'action',id:string,key:string):Promise<void>
 verify(id:string,revision:string,decision:'verified'|'observed',reason:string,key:string):Promise<void>
 cases(state:string,overdue:boolean,page:number):Promise<{rows:CaseRow[];total:number}>
 case(id:string):Promise<CaseDetail>
 priority(code:string,label:string,hours:number,reason:string,key:string):Promise<string>
 triage(c:Case,classification:string,priority:string,owner:string,reason:string,key:string):Promise<void>
 saveAction(id:string|null,caseId:string,assignee:string,instructions:string,version:number|null,reason:string,key:string):Promise<string>
 actions(state:string,overdue:boolean,page:number):Promise<{rows:Action[];total:number}>
 action(id:string):Promise<ActionDetail>
 actionResponse(action:string,statement:string,reason:string,key:string):Promise<string>
 decideAction(a:Action,decision:'closed'|'observed'|'cancelled',reason:string,key:string):Promise<void>
 closeCase(c:Case,reason:string,key:string):Promise<void>
 upload(kind:'report'|'action',parent:string,file:File,status:(text:string)=>void):Promise<void>
 confirm(evidence:string):Promise<void>
 discard(evidence:Evidence):Promise<void>
}
export const reportLabels:Record<State,string>={pending:'Pendiente',approved:'Aprobado',observed:'Observado'}
export const caseLabels:Record<Case['state'],string>={open:'Abierta',in_progress:'En atención',resolved_pending_verification:'Resolución pendiente de verificar',closed:'Cerrada'}
export const actionLabels:Record<Action['state'],string>={assigned:'Asignada',in_progress:'En curso',resolved_pending:'Resolución presentada',observed:'Observada',closed:'Cierre verificado',cancelled:'Cancelada'}
export function dateTime(value:string|null){return value?new Date(value).toLocaleString('es',{timeZone:'America/Guayaquil'}):'Sin definir'}
