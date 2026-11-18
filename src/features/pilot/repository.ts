import type { SupabaseClient } from '@supabase/supabase-js'
import { fetchWithDeadline } from '../auth/fetch'
import type { CatalogueItem, PilotRepository } from './types'
export function createPilotRepository(client:SupabaseClient,origin:string):PilotRepository {
 async function rpc<T>(name:string,args:Record<string,unknown>):Promise<T>{const r=await client.rpc(name,args);if(r.error)throw Error(r.error.code==='42501'?'Tu acceso no permite esta operación. Verifica la sesión.':['23505','40001'].includes(r.error.code)?'Ya existe el nombre o la operación con otro contenido.':'No se pudieron validar los datos. Revisa los campos y la conexión.');return r.data as T}
 async function post(path:string,body:unknown){const {data}=await client.auth.getSession();if(!data.session)throw Error('Ingresa de nuevo.');const response=await fetchWithDeadline(origin+path,{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify(body)});const result=await response.json();if(!response.ok)throw Error(typeof result.error==='string'?result.error:'No se confirmó la operación. Reintenta.');return result}
 return {
  accounts:(search,after='')=>rpc('pilot_accounts_page',{search,after_username:after}),
  async create(input){await post('/pilot/admin/accounts',input)},
  async reset(target,password){await post('/pilot/admin/reset',{target,password})},
  async active(target,enabled){await rpc('pilot_set_account_active',{target,enabled})},
  async password(current_password,password){await post('/pilot/account/password',{current_password,password})},
  catalogue:(kind,search,after)=>rpc('pilot_catalogue_page',{kind,search,after_name:after?.name.toLowerCase()??'',...(after?{after_id:after.id}:{})}),
  async save(kind,item){const cleaned:CatalogueItem={id:item.id,name:item.name,active:item.active};if(kind==='products'){if('flavor_id'in item)cleaned.flavor_id=item.flavor_id;if('presentation_id'in item)cleaned.presentation_id=item.presentation_id}await rpc('pilot_catalogue_save',{kind,item:cleaned})},
  check:(kind,items)=>rpc('pilot_catalogue_check',{kind,items}),
  import:(kind,items,operation_id,source)=>rpc('pilot_catalogue_import',{kind,items,operation_id,source}),
 }
}
