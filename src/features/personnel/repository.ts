import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchWithDeadline } from '../auth/fetch'
import type { Change,Personnel,PersonnelRepository } from './types'
export function createPersonnelRepository(client:SupabaseClient,origin:string,publicKey:string):PersonnelRepository {
 async function rpc<T>(name:string,body:Record<string,unknown>={}){const{data,error}=await client.rpc(name,body);if(error)throw Error(error.code==='42501'?'Administración de personal no autorizada.':'No se confirmó el cambio. Revisa los datos y la auditoría.');return data as T}
 return {
  load:()=>rpc<Personnel>('m08_personnel'),
  audit:()=>rpc('m08_personnel_audit'),
  async label(id,label,reason){await rpc('m08_set_label',{target:id,label,reason})},
  async apply(change:Change){
   if(!['create','code'].includes(change.kind))return rpc('operator_apply',change)
   const {data,error}=await client.auth.getSession();if(error||!data.session)throw Error('Vuelve a iniciar sesión.')
   const response=await fetchWithDeadline(origin+'/admin/v1/operations',{method:'POST',credentials:'omit',redirect:'error',headers:{'content-type':'application/json',apikey:publicKey,authorization:'Bearer '+data.session.access_token},body:JSON.stringify(change)})
   const result=await response.json().catch(()=>null)
   if(!response.ok)throw Error(result?.error||'No se confirmó la operación; revisa la auditoría antes de reintentar.')
   return result
  },
 }
}
