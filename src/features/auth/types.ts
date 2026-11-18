import type { PilotRepository } from '../pilot/types'
import type { PersonnelRepository } from '../personnel/types'
import type { CommercialRepository } from '../commercial/types'
import type { OfficeRepository } from '../commercial-office/types'
import type { OfflineRepository } from '../offline/types'
import type { DashboardRepository } from '../dashboard/types'
import type { ReviewRepository } from '../reviews/types'
import type { ExecutionRepository } from '../execution/types'
import type { PlanningRepository } from '../planning/types'
import type { StoreRepository } from '../stores/types'
import type { Role } from '../../types/domain'
export const IDLE_MS = 24 * 60 * 60 * 1000
export type Access = { status: 'active'; role: Role; scope_mode: 'global' | 'zones' } | { status: 'denied' }
export type AuthState = { status: 'initializing' | 'checking' | 'signedOut' | 'blocked' | 'error'; message?: string } | { status: 'authorized'; access: Extract<Access, { status: 'active' }> }
export type SessionRef = { userId: string }
// Callers must also check the identity-bound, unexpired local lease. An explicit
// denial or a different verified role never permits the commercial fallback.
export function commercialFieldSessionAllowed(state: AuthState, disconnected: boolean): boolean {
  if (state.status === 'authorized') return state.access.role === 'field'
  return state.status === 'error' || state.status === 'checking' || (disconnected && state.status === 'initializing')
}
export interface AuthPort {
  pilot?: PilotRepository
  commercial?: CommercialRepository
  commercialOffice?: OfficeRepository
  personnel?: PersonnelRepository
  offline?: OfflineRepository
  dashboard?: DashboardRepository
  catalog?: StoreRepository
  planning?: PlanningRepository
  execution?: ExecutionRepository
  reviews?: ReviewRepository
  session(): Promise<SessionRef | null>
  login(code: string,password?: string): Promise<void>
  register(): Promise<void>
  access(): Promise<Access>
  activity(): Promise<void>
  logout(): Promise<void>
  clear(): void
  listen(callback: (event: 'changed' | 'signedOut') => void): () => void
}
export function parseAccess(value: unknown): Access {
  if (!value || typeof value !== 'object') throw Error('Respuesta de acceso inválida')
  const item = value as Record<string, unknown>
  if (item.status === 'denied') return { status: 'denied' }
  if (item.status !== 'active' || !['admin','supervisor','field'].includes(String(item.role)) || !['global','zones'].includes(String(item.scope_mode)) || (item.scope_mode === 'global' && item.role !== 'admin')) throw Error('Respuesta de acceso inválida')
  return item as Extract<Access, { status: 'active' }>
}
export function authorizedHome(role: Role) { return `#/${role}/${role === 'field' ? 'jornada' : 'dashboard'}` }
export function authRoute(hash:string,access:Access):string|null {
 if(access.status!=='active')return null
 if(hash===authorizedHome(access.role))return 'home'
 const prefix=`#/${access.role}/`
 if(!hash.startsWith(prefix))return null
 const path=hash.slice(prefix.length)
 if(path==='comercial')return path
 if(path==='usuarios'&&access.role==='admin'&&access.scope_mode==='global')return path
 if(path==='mapa'&&access.role!=='field')return path
 if(['locales','solicitudes','agenda','rutas','ejecucion','reportes','incidencias','acciones'].includes(path))return path
 if(access.role==='field'&&path==='offline')return path
 if(access.role==='admin'&&access.scope_mode==='global'&&path==='formularios')return path
 if(/^(reportes|incidencias|acciones)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(path))return path
 if(/^ejecucion\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(path))return path
 if(access.role==='admin'&&['locales/nuevo','cadenas'].includes(path))return path
 if(/^locales\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(path))return path
 return null
}
export function routeAllowed(hash:string,access:Access):boolean{return authRoute(hash,access)!==null}

