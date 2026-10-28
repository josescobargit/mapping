import type{AuthPort}from'../auth/types'
import type{Lease,LocalStore,OfflineRepository,Operation}from'./types'
import{leaseValid}from'./types'
import{SyncError}from'./repository'
const group=(op:Operation)=>op.payload.assignment?'visit:'+String(op.payload.assignment):op.payload.report?'report:'+String(op.payload.report):'operation:'+op.id
export class OfflineCoordinator{
 private busy=false
 constructor(private store:LocalStore,private repo:OfflineRepository,private auth:Pick<AuthPort,'session'|'access'|'activity'>,private lease:()=>Lease|null,private now=()=>Date.now()){}
 private async verify(owner:string){const lease=this.lease();if(!leaseValid(lease,this.now())||lease?.owner!==owner)throw new SyncError('LOCAL_LOCK','Verifica de nuevo tu identidad antes de enviar.');const session=await this.auth.session();if(!session||session.userId!==owner)throw new SyncError('IDENTITY','No se enviará un borrador con otra identidad.');const access=await this.auth.access();if(access.status!=='active'||access.role!=='field')throw new SyncError('42501','La cuenta o sesión ya no permite sincronizar.');await this.auth.activity()}
 async receipts(owner:string){await this.verify(owner);return this.repo.receipts()}
 async prepare(owner:string,from:string,to:string){await this.verify(owner);const snapshot=await this.repo.snapshot(from,to);await this.store.putSnapshot(owner,snapshot);return snapshot}
 async sync(owner:string,changed:()=>void=()=>{}){
 if(this.busy)throw Error('Ya hay una sincronización en curso.');this.busy=true
 try{await this.verify(owner);const queue=await this.store.operations(owner),blocked=new Set(queue.filter(o=>['intervention','rejected'].includes(o.state)).map(group)),attempted=new Set<string>();let progress=true
 while(progress){progress=false;for(const op of queue){if(attempted.has(op.id)||!['queued','pending','sending'].includes(op.state)||blocked.has(group(op)))continue;if(this.lease()?.owner!==owner)return;if(op.dependency){const parent=(await this.store.operations(owner)).find(p=>p.id===op.dependency);if(parent?.state!=='accepted')continue}attempted.add(op.id)
 try{await this.verify(owner);await this.store.putOperation({...op,state:'sending',error:undefined});changed();const receipt=await this.repo.send(op);if(receipt?.confirmed!==true)throw new SyncError('NETWORK','Confirmación incompleta; conserva el borrador.');await this.store.putOperation({...op,state:'accepted',receipt,error:undefined});progress=true;changed()}
 catch(error){const code=error instanceof SyncError?error.code:'NETWORK';const state:Operation['state']=['42501','IDENTITY','LOCAL_LOCK','PGRST301'].includes(code)?'rejected':['PT409','23514','22023','23505','22P02','22007','22008','23502'].includes(code)?'intervention':'pending';await this.store.putOperation({...op,state,error:error instanceof Error?error.message:'No se conoce la confirmación.'});changed();blocked.add(group(op));if(state!=='intervention')return}
 }}
 }finally{this.busy=false}
 }
}
