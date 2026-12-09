import type { SupabaseClient } from '@supabase/supabase-js'
import type { Directory, UserRepository } from './types'
import { codeFrom } from './types'
function fail(error:{code?:string;message?:string}|null){
  if(!error)return
  if(error.code==='42501')throw Error('No tienes permiso para esta operación.')
  if(['22023','23505','23514','PT409'].includes(error.code||''))throw Error(error.message||'Revisa los datos.')
  throw Error('No se pudo completar la operación. Revisa la conexión y vuelve a intentar.')
}
export function createUserRepository(client:SupabaseClient):UserRepository{
  async function rpc<T>(name:string,args:Record<string,unknown>={}):Promise<T>{const {data,error}=await client.rpc(name,args);fail(error);return data as T}
  return {
    list:()=>rpc<Directory>('admin_list_users'),
    create:i=>rpc<string>('admin_create_user',{username:i.username.trim().toLowerCase(),full_name:i.full_name.trim(),password:i.password,new_role:i.role,new_scope:i.scope,zone_ids:i.scope==='global'?[]:i.zones}),
    setPassword:(user,password)=>rpc('admin_set_password',{target_user:user,password}),
    setAccess:(user,c)=>rpc('admin_set_user_access',{target_user:user.id,new_role:c.role,new_scope:c.scope,enabled:c.active,zone_ids:c.scope==='global'?[]:c.zones,reason:c.active?'Actualización de acceso':'Desactivación de usuario'}),
    async createCity(name){await rpc('operator_apply',{kind:'city',payload:{code:codeFrom(name),name:name.trim()},operation_key:crypto.randomUUID(),reason:'Alta de ciudad'})},
    async createZone(city,name){await rpc('operator_apply',{kind:'zone',payload:{city,code:codeFrom(name),name:name.trim()},operation_key:crypto.randomUUID(),reason:'Alta de zona'})},
  }
}
