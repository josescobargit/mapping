import type { Role } from '../../types/domain'
export type AppUser = { id:string; username:string; full_name:string; role:Role|null; scope:'global'|'zones'; active:boolean; password_login:boolean; last_sign_in_at:string|null; zones:string[] }
export type City = { id:string; code:string; name:string; active:boolean }
export type Zone = { id:string; city_id:string; code:string; name:string; active:boolean }
export type Directory = { users:AppUser[]; cities:City[]; zones:Zone[] }
export type NewUser = { username:string; full_name:string; password:string; role:Role; scope:'global'|'zones'; zones:string[] }
export interface UserRepository {
  list():Promise<Directory>
  create(input:NewUser):Promise<string>
  setPassword(user:string,password:string):Promise<void>
  setAccess(user:AppUser,changes:{role:Role;scope:'global'|'zones';active:boolean;zones:string[]}):Promise<void>
  createCity(name:string):Promise<void>
  createZone(city:string,name:string):Promise<void>
}
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,39}$/
/** Código estable para ciudad/zona a partir del nombre visible. */
export function codeFrom(name:string){ return name.normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,32)||'ZONA' }
