import type { Role } from '../types/domain'

export const roleLabels: Record<Role, string> = { field: 'Personal de campo', supervisor: 'Supervisor', admin: 'Administrador' }
export const fieldPages = [
  ['jornada', 'Mi jornada'], ['visitas', 'Mis visitas'], ['punto-de-venta', 'Punto de venta'],
  ['actividad', 'Registrar actividad'], ['historial', 'Mi historial'],
] as const
export const officePages = [
  ['dashboard', 'Resumen operativo'], ['mapa', 'Mapa'], ['planificacion', 'Planificación'], ['locales', 'Locales'],
  ['revisiones', 'Revisiones'], ['incidencias', 'Incidencias'], ['formularios', 'Formularios'],
  ['catalogos', 'Catálogos'], ['usuarios', 'Usuarios'],
] as const
export type Page = typeof fieldPages[number][0] | typeof officePages[number][0]
const adminPages = [['dashboard', 'Administración'], officePages[8], officePages[3], officePages[7], officePages[6], officePages[1], officePages[2], officePages[4], officePages[5]] as const
export function pagesFor(role: Role) { return role === 'field' ? fieldPages : role === 'admin' ? adminPages : officePages }
export function navigationGroup(role: Role, page: Page) {
  if (role === 'field') return 'Mi espacio'
  if (role === 'admin') return ['dashboard', 'usuarios', 'locales', 'catalogos', 'formularios'].includes(page) ? 'Administración' : 'Operación de campo'
  if (['revisiones', 'incidencias'].includes(page)) return 'Seguimiento'
  return ['formularios', 'catalogos', 'usuarios'].includes(page) ? 'Consulta administrativa' : 'Operación de campo'
}
export function href(role: Role, page: Page, id?: string) { return `#/${role}/${page}${id ? `/${id}` : ''}` }
export function parseRoute(hash: string): { role: Role; page: Page; id?: string } | null {
  const [role, page, id, extra] = hash.replace(/^#\/?/, '').split('/')
  if (extra || (role !== 'field' && role !== 'supervisor' && role !== 'admin')) return null
  const match = pagesFor(role).find(([key]) => key === page)
  return match ? { role, page: match[0], id } : null
}
