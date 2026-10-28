import { useEffect, useRef, useState } from 'react'
import { Brand } from '../components/Brand'
import { DemoView } from '../features/DemoViews'
import { href, navigationGroup, pagesFor, parseRoute, roleLabels } from '../lib/navigation'
import type { Page } from '../lib/navigation'
import { demoDate, metrics, visits } from '../data/demo'
import { localDate } from '../lib/format'
import type { CityFilter } from '../lib/operations'

const descriptions: Record<Page, string> = {
  jornada: 'Tu planificación, tus visitas y el estado del trabajo reportado.',
  visitas: 'Consulta tus asignaciones y sus ventanas horarias.',
  'punto-de-venta': 'Información del local e implementaciones, con estados separados.',
  actividad: 'Explora un formulario ilustrativo sin guardar información.',
  historial: 'Visitas finalizadas y reportes pendientes de aprobación.',
  dashboard: 'Planificación, ejecución y verificación en una sola vista.',
  mapa: 'Cobertura y capas de operación previstas para una fase posterior.',
  planificacion: 'Una vista de las asignaciones de campo de ejemplo.',
  locales: 'Puntos de venta ficticios en Quito y Guayaquil.',
  revisiones: 'Todo reporte requiere una decisión del supervisor.',
  incidencias: 'Hallazgos abiertos y seguimiento previsto de acciones correctivas.',
  formularios: 'Plantillas por actividad y versiones, sin edición ni publicación.',
  catalogos: 'Productos y materiales ficticios para explorar la estructura.',
  usuarios: 'Perfiles ilustrativos; todavía no hay cuentas ni permisos reales.',
}

function Login() {
  return <div className="entry"><Brand /><main><span className="entry-caption">Fase 1 · Acceso demostrativo</span><h1>Explora tu espacio de trabajo</h1><p>Planifica visitas, consulta la jornada y distingue el trabajo reportado del trabajo aprobado.</p><div className="entry-roles">{(['field', 'supervisor', 'admin'] as const).map((role, index) => <a className="role-option" key={role} href={href(role, role === 'field' ? 'jornada' : 'dashboard')}><span className="role-index">0{index + 1}</span><div><h2>{roleLabels[role]}</h2><p>{role === 'field' ? 'Jornada, visitas y actividades' : role === 'supervisor' ? 'Planificación y revisión del trabajo' : 'Catálogos, formularios y administración'}</p></div><span aria-hidden="true">→</span></a>)}</div><aside className="demo-disclosure"><b>DEMO / SIN DATOS REALES</b><p>Elige un perfil para recorrer la interfaz. No hay autenticación, conexión a servicios ni almacenamiento. Todos los registros son ficticios.</p></aside></main><footer>Quito y Guayaquil · Horarios de Ecuador</footer></div>
}

export function App() {
  const [hash, setHash] = useState(() => window.location.hash)
  const [menuOpen, setMenuOpen] = useState(false)
  const [city, setCity] = useState<CityFilter>('all')
  const headingRef = useRef<HTMLHeadingElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const route = parseRoute(hash)
  useEffect(() => {
    const onHash = () => { setHash(window.location.hash); setMenuOpen(false) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => {
    headingRef.current?.focus()
    window.scrollTo(0, 0)
    const currentRoute = parseRoute(hash)
    document.title = `${currentRoute ? pagesFor(currentRoute.role).find(([key]) => key === currentRoute.page)?.[1] : 'Acceso demo'} · APP MAPEO`
  }, [hash])
  useEffect(() => {
    const onEscape = (event: KeyboardEvent) => { if (event.key === 'Escape' && menuOpen) { setMenuOpen(false); menuButtonRef.current?.focus() } }
    window.addEventListener('keydown', onEscape)
    return () => window.removeEventListener('keydown', onEscape)
  }, [menuOpen])
  if (!route) return <Login />
  const { role, page, id } = route
  const title = pagesFor(role).find(([key]) => key === page)![1]
  const groups = [...new Set(pagesFor(role).map(([key]) => navigationGroup(role, key)))]
  const hasCityFilter = role !== 'field' && (page === 'mapa' || (page === 'dashboard' && role === 'supervisor'))
  const description = page === 'dashboard' && role === 'admin'
    ? 'Datos base, plantillas y estructura de la operación.'
    : page === 'jornada' ? 'Tu próxima visita y el trabajo que tienes pendiente.' : descriptions[page]
  return <div className={`app-shell ${role === 'field' ? 'field-shell' : ''}`}>
    <a className="skip-link" href="#main" onClick={(event) => { event.preventDefault(); document.getElementById('main')?.focus() }}>Saltar al contenido</a>
    <header className="topbar">
      <button className="menu-button" ref={menuButtonRef} aria-expanded={menuOpen} aria-controls="main-navigation" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? 'Cerrar menú' : 'Menú'}</button>
      <strong className="mobile-brand">APP MAPEO</strong>
      <span className="workspace">Centro de operaciones <span aria-hidden="true">/</span> {role === 'field' ? 'Mi espacio' : role === 'supervisor' ? 'Supervisión comercial' : 'Administración'}</span>
      <a className="profile-switch" href="#/login"><span className="profile-initial" aria-hidden="true">{role === 'field' ? 'C' : role === 'admin' ? 'A' : 'S'}</span><span><b>{roleLabels[role]}</b><small>Cambiar perfil demo</small></span></a>
    </header>
    <aside className={`sidebar ${menuOpen ? 'is-open' : ''}`}>
      <Brand />
      <nav id="main-navigation" aria-label="Navegación principal">{groups.map((group) => <div className="nav-group" key={group}>
        <span className="nav-caption">{group}</span>
        {pagesFor(role).filter(([key]) => navigationGroup(role, key) === group).map(([key, label]) => <a key={key} className={key === page ? 'active' : ''} aria-current={key === page ? 'page' : undefined} href={href(role, key)} onClick={() => setMenuOpen(false)}><span>{label}</span>{key === 'revisiones' && <span className="nav-count">{metrics(visits).pending}</span>}</a>)}
      </div>)}</nav>
      <div className="sidebar-foot"><span className="demo-indicator" aria-hidden="true" /><b>Entorno de demostración</b><p>Fase 1 · Ejemplos ficticios</p><a href="#/login">Volver al acceso demo</a></div>
    </aside>
    <main id="main" className="canvas" tabIndex={-1}>
      <div className="demo-banner"><b>DEMO / SIN DATOS REALES</b><span>Sin autenticación ni guardado</span></div>
      <div className="page-heading"><div><h1 ref={headingRef} tabIndex={-1}>{title}</h1><p>{description}</p></div><span className="phase-label">{role === 'field' ? 'Jornada demo · Quito' : 'Espacio de trabajo demo'}</span></div>
      <div className="context-bar">
        <span className="snapshot-date">{localDate(demoDate)} <small>· Muestra fija</small></span>
        {hasCityFilter && <label className="city-filter" htmlFor="city-filter"><span>Ciudad</span><select id="city-filter" value={city} onChange={(event) => setCity(event.target.value as CityFilter)}><option value="all">Todas las ciudades</option><option value="Quito">Quito</option><option value="Guayaquil">Guayaquil</option></select><small>Filtro de esta vista</small></label>}
      </div>
      <DemoView key={`${role}/${page}/${id ?? ''}`} role={role} page={page} id={id} city={city} />
      <footer className="canvas-foot">APP MAPEO · Operaciones de campo<span>America/Guayaquil · Datos estáticos</span></footer>
    </main>
    {role === 'field' && <nav className="field-bottom-nav" aria-label="Accesos de campo">{[['jornada', 'Jornada'], ['visitas', 'Visitas'], ['historial', 'Historial']].map(([key, label]) => <a key={key} aria-current={key === page ? 'page' : undefined} href={href('field', key as Page)} onClick={() => setMenuOpen(false)}>{label}</a>)}</nav>}
  </div>
}
