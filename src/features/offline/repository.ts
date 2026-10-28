import type{SupabaseClient}from'@supabase/supabase-js'
import type{OfflineRepository,Operation,Receipt,Snapshot}from'./types'
export class SyncError extends Error{constructor(public code:string,message:string){super(message)}}
export function createOfflineRepository(client:SupabaseClient):OfflineRepository{
 async function rpc<T>(name:string,args:Record<string,unknown>={}):Promise<T>{const{data,error}=await client.rpc(name,args);if(error)throw new SyncError(error.code||'NETWORK',error.code==='42501'?'La sesión o el acceso ya no están autorizados.':error.code?error.message:'Conexión interrumpida: no se conoce todavía la confirmación.');return data as T}
 return{snapshot:(from_date,to_date)=>rpc<Snapshot>('m07_snapshot',{from_date,to_date}),send:(o:Operation)=>rpc<Receipt>('m07_apply',{expected_user:o.owner,device:o.device,operation:o.id,kind:o.kind,device_time:o.declaredAt,payload:o.payload}),receipts:()=>rpc('m07_receipts')}
}
