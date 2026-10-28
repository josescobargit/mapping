import type { SupabaseClient } from '@supabase/supabase-js'
import type { StoreRepository,Store,Chain,Zone,City,StoreRequest,Candidate,Assignment,Person,History } from './types'
function fail(error:{code?:string;message?:string}|null) {
 if(!error)return
 if(['40001','PT409'].includes(error.code||''))throw Error('Los datos cambiaron. Recarga antes de guardar o decidir.')
 if(error.code==='42501')throw Error('No tienes permiso para esta operación o el objeto ya no está disponible.')
 if(error.code==='23505')throw Error(error.message?.startsWith('Posible duplicado')?error.message:'Ya existe esa cadena o responsabilidad; revisa los datos.')
 if(['22023','23514','23502'].includes(error.code||''))throw Error(error.message||'Revisa los campos y sus relaciones.')
 throw Error('No se pudo completar la operación. Revisa la conexión y vuelve a intentar.')
}
function array<T>(data:unknown):T[]{if(!Array.isArray(data))throw Error('Respuesta de datos inválida.');return data as T[]}
export function createStoreRepository(client:SupabaseClient):StoreRepository {
 async function rpc<T>(name:string,args:Record<string,unknown>):Promise<T>{const {data,error}=await client.rpc(name,args);fail(error);return data as T}
 return {
  async catalogues(){const [cities,zones,chains]=await Promise.all([client.from('cities').select('id,name,active').order('name'),client.from('zones').select('id,name,city_id,active').order('name'),client.from('chains').select('id,name,active,row_version').order('name')]);for(const r of [cities,zones,chains])fail(r.error);return {cities:array<City>(cities.data),zones:array<Zone>(zones.data),chains:array<Chain>(chains.data)}},
  list:f=>rpc('m02_list_stores',{search_text:f.search,zone_filter:f.zone||null,chain_filter:f.chain||null,independent:f.independent,status_filter:f.status,page:f.page}),
  async get(id){const {data,error}=await client.from('stores').select('*').eq('id',id).maybeSingle();fail(error);return data as Store|null},
  save:i=>rpc('m02_save_store',{target:i.id,zone:i.zone,chain:i.chain,data:i.data,enabled:i.active,expected_version:i.version,operation_key:i.key,reason:i.reason,duplicate_reason:i.duplicateReason}),
  candidates:(zone,data,excluding)=>rpc<Candidate[]>('m02_store_candidates',{zone,data,excluding}),
  request:i=>rpc('m02_request_store',{zone:i.zone,chain:i.chain,data:i.data,operation_key:i.key}),
  async requests(status,page){let q=client.from('store_requests').select('*',{count:'exact'}).order('created_at',{ascending:false}).order('id').range(page*25,page*25+24);if(status!=='all')q=q.eq('status',status);const {data,error,count}=await q;fail(error);const session=await client.auth.getSession();return {rows:array<StoreRequest>(data),total:count??0,userId:session.data.session?.user.id??null}},
  decide:(request,decision,reason,existing_store,operation_key,duplicate_reason)=>rpc('m02_decide_request',{request,decision,reason,existing_store,operation_key,duplicate_reason}),
  saveChain:(target,chain_name,enabled,expected_version,operation_key,reason)=>rpc('m02_save_chain',{target,chain_name,enabled,expected_version,operation_key,reason}),
  people:zone=>rpc<Person[]>('m02_assignment_candidates',{zone}),assignments:store=>rpc<Assignment[]>('m02_store_access_info',{store}),
  async setAccess(store,target_user,kind,enabled,reason){await rpc('m02_set_store_access',{store,target_user,kind,enabled,reason})},
  history:store=>rpc<History[]>('m02_store_history',{store}),
 }
}
