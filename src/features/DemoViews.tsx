import { useState } from 'react'
import { activities, activityLabels, demoDate, fieldUserId, implementations, incidents, stores, visits } from '../data/demo'
import { DemoButton, Panel, Pending } from '../components/Primitives'
import { StatusBadge } from '../components/StatusBadge'
import { localDate } from '../lib/format'
import { href } from '../lib/navigation'
import type { Page } from '../lib/navigation'
import type { ActivityType, Role } from '../types/domain'
import { VisitRows } from '../components/VisitRows'
import { MapPlaceholder } from '../components/MapPlaceholder'
import { AdminOverview, FieldOverview, SupervisorOverview } from './OverviewPanels'
import type { CityFilter } from '../lib/operations'
import { operationSummary, visitsForCity } from '../lib/operations'

function StoresView({ role, id }: { role: Role; id?: string }) {
  const available = role === 'field' ? stores.filter((store) => visits.some((visit) => visit.storeId === store.id && visit.fieldUserId === fieldUserId)) : stores
  const [selected, setSelected] = useState(available[0]!.id)
  const [query, setQuery] = useState('')
  const requested = id ? available.find((store) => store.id === id) : undefined
  const current = requested ?? available.find((store) => store.id === selected) ?? available[0]!
  const detail = role === 'field' || Boolean(id)
  if (id && !requested) return <Panel title="Local no disponible"><p>Este local no forma parte de los ejemplos de este perfil.</p><a href={href(role, role === 'field' ? 'punto-de-venta' : 'locales')}>Volver a los locales demo</a></Panel>
  if (detail) return <>
    <div className="toolbar"><label>Local de ejemplo<select value={current.id} onChange={(event) => { setSelected(event.target.value); if (id) window.location.hash = href(role, role === 'field' ? 'punto-de-venta' : 'locales', event.target.value) }}>{available.map((store) => <option key={store.id} value={store.id}>{store.name}</option>)}</select></label></div>
    <Panel title={current.name}><dl className="details"><div><dt>Ciudad</dt><dd>{current.city}</dd></div><div><dt>Zona</dt><dd>{current.zone}</dd></div><div><dt>Dirección</dt><dd>{current.address}</dd></div><div><dt>Coordenadas</dt><dd>No definidas en esta demo</dd></div></dl></Panel>
    <Panel title="Implementaciones del punto de venta">{implementations.filter((item) => item.storeId === current.id).map((item) => <div className="simple-row" key={item.id}><div><b>{item.name}</b><p>{item.id} · Estado declarado, pendiente de verificación</p></div><StatusBadge kind="implementation" status={item.status} /></div>)}{!implementations.some((item) => item.storeId === current.id) && <p>Sin implementaciones en este ejemplo.</p>}</Panel>
    <Panel title="Visitas del local"><VisitRows rows={visits.filter((visit) => visit.storeId === current.id && (role !== 'field' || visit.fieldUserId === fieldUserId))} role={role} />{role === 'field' && <DemoButton>Registrar check-in (pendiente)</DemoButton>}</Panel>
  </>
  const filtered = available.filter((store) => `${store.name} ${store.city} ${store.zone}`.toLocaleLowerCase('es').includes(query.trim().toLocaleLowerCase('es')))
  return <Panel title="Directorio de prueba"><div className="toolbar"><label>Buscar local o ciudad<input type="search" placeholder="Nombre, ciudad o zona" value={query} onChange={(event) => setQuery(event.target.value)} /></label><span>{filtered.length} {filtered.length === 1 ? 'local' : 'locales'}</span></div>
    {filtered.map((store) => <div className="simple-row" key={store.id}><div><a className="object-link" href={href(role, 'locales', store.id)}>{store.name}</a><p>{store.city} · {store.zone}</p><small>{store.address}</small></div><a href={href(role, 'locales', store.id)}>Ver ficha <span aria-hidden="true">↗</span></a></div>)}
    {filtered.length === 0 && <p className="empty" role="status">No hay locales de prueba que coincidan. Prueba otra búsqueda.</p>}
  </Panel>
}

function VisitsView({ role, history = false }: { role: Role; history?: boolean }) {
  const rows = visits.filter((visit) => role !== 'field' || visit.fieldUserId === fieldUserId).filter((visit) => !history || visit.status === 'finished')
  return <><Panel title={history ? 'Trabajo declarado y revisión' : 'Ventanas de visita'}><p className="section-note">{localDate(demoDate)} · {rows.length} {history ? 'visita finalizada' : 'visitas de ejemplo'}</p><VisitRows rows={rows} role={role} /></Panel>
    <Panel title={history ? 'Detalle del reporte de ejemplo' : 'Planificación y registro'}>{history ? <><p>Implementación parcial: 6 de 10 unidades. Faltan 4 unidades del material de prueba.</p><p><b>Reporte en revisión.</b> Una visita finalizada no implica aprobación del trabajo.</p></> : <><p>{role === 'field' ? 'Solo supervisión o administración podrá asignar y modificar visitas. Las visitas extraordinarias requerirán autorización previa.' : 'La creación, recurrencia y reasignación de visitas se implementarán con permisos y auditoría en una fase posterior.'}</p><DemoButton>{role === 'field' ? 'Solicitar visita extraordinaria' : 'Crear asignación'}</DemoButton></>}</Panel></>
}

function ActivityPreview() {
  const [type, setType] = useState<ActivityType>('implementation')
  return <Panel title="Vista previa de actividad"><p className="section-note">Puedes explorar campos de ejemplo. Los cambios se descartan al salir; no se guarda ni envía información.</p>
    <form className="preview-form" onSubmit={(event) => event.preventDefault()}>
      <label>Tipo de actividad<select value={type} onChange={(event) => setType(event.target.value as ActivityType)}>{Object.entries(activityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Punto de venta<select><option>Local de prueba 02 · Quito</option></select></label>
      <label>{type === 'supervision' ? 'Objeto de supervisión' : type === 'promotion' ? 'Campaña de ejemplo' : 'Producto de catálogo demo'}<select><option>{type === 'supervision' ? 'Exhibidor de prueba B' : type === 'promotion' ? 'Campaña ficticia A' : 'Producto de prueba A'}</option></select></label>
      {(type === 'implementation' || type === 'restocking') && <label>Cantidad {type === 'implementation' ? 'ejecutada' : 'repuesta'}<input key={type} type="number" min="0" step="1" placeholder="0" /></label>}
      {type === 'audit' && <label>Estado de exhibición<select><option>Sin evaluar</option><option>Conforme (ejemplo)</option><option>Requiere atención (ejemplo)</option></select></label>}
      <label className="span-all">{type === 'implementation' ? 'Observaciones y motivo de faltantes' : type === 'supervision' ? 'Hallazgos y verificación' : type === 'promotion' ? 'Actividades y resultados declarados' : 'Observaciones'}<textarea key={`notes-${type}`} rows={3} placeholder="Escribe un texto de prueba, sin datos personales" /></label>
      <div className="span-all evidence-preview"><b>{type === 'implementation' ? 'Evidencia antes y después' : 'Evidencias según plantilla'}</b><p>{type === 'implementation' ? 'Ambas fotografías serán obligatorias por implementación. Una ejecución parcial necesitará explicar los faltantes.' : 'Los requisitos se definirán en una plantilla versionada según la actividad.'}</p><span>No hay archivos cargados. Cámara y carga pendientes.</span></div>
      <div className="span-all"><DemoButton>Enviar a revisión (pendiente)</DemoButton><p className="small">Vista ilustrativa, sin formulario publicado ni validaciones de servidor.</p></div>
    </form></Panel>
}

function Reviews() {
  const pending = activities.filter((activity) => activity.status === 'submitted')
  return <><Panel title={`${pending.length} reporte pendiente de revisión`}>{pending.map((activity) => <article className="review-example" key={activity.id}><div className="simple-row"><div><b>{activity.id} · {activityLabels[activity.type]}</b><p>Local de prueba 01 · Quito · Perfil campo demo</p></div><StatusBadge kind="activity" status={activity.status} /></div><dl className="details"><div><dt>Planificado</dt><dd>{activity.plannedQuantity} unidades</dd></div><div><dt>Declarado</dt><dd>{activity.actualQuantity} unidades</dd></div><div><dt>Visita</dt><dd><StatusBadge kind="visit" status="finished" /></dd></div><div><dt>Implementación</dt><dd><StatusBadge kind="implementation" status="partial" /></dd></div></dl><p>{activity.notes}</p><p className="small">Sin fotografías ni GPS reales. La aprobación, observación y auditoría se implementarán después; se impedirá la autoaprobación.</p><div className="action-row"><DemoButton>Aprobar (pendiente)</DemoButton><DemoButton>Observar (pendiente)</DemoButton></div></article>)}</Panel></>
}

function Forms({ role }: { role: Role }) {
  return <><Panel title="Plantillas por actividad"><p className="section-note">Catálogo ilustrativo. No hay versiones publicadas ni respuestas almacenadas.</p>{Object.entries(activityLabels).map(([key, label]) => <div className="simple-row" key={key}><div><b>{label}</b><p>{key === 'implementation' ? 'Cantidades, faltantes y evidencia antes/después' : 'Preguntas y evidencias según la actividad'}</p></div><span className="badge neutral">Borrador demo</span></div>)}</Panel><Panel title={role === 'admin' ? 'Editor de formularios pendiente' : 'Configuración administrativa'}><p>El administrador podrá configurar y publicar versiones inmutables. Los reportes históricos conservarán su versión original.</p>{role === 'admin' && <DemoButton>Crear plantilla (pendiente)</DemoButton>}</Panel></>
}

export function DemoView({ role, page, id, city = 'all' }: { role: Role; page: Page; id?: string; city?: CityFilter }) {
  switch (page) {
    case 'dashboard': return role === 'admin' ? <AdminOverview /> : <SupervisorOverview role={role} city={city} />
    case 'jornada': return <FieldOverview />
    case 'visitas': case 'planificacion': return <VisitsView role={role} />
    case 'historial': return <VisitsView role={role} history />
    case 'locales': case 'punto-de-venta': return <StoresView role={role} id={id} />
    case 'actividad': return <ActivityPreview />
    case 'mapa': return <><Panel title="Mapa de operaciones"><MapPlaceholder storeCount={operationSummary(visitsForCity(city)).stores.length} /><div className="layer-list"><span>Capas previstas:</span><span>PDV / implementaciones</span><span>Visitas</span><span>Incidencias</span></div></Panel><Panel title="Locales de referencia">{stores.filter((store) => city === 'all' || store.city === city).map((store) => <div className="simple-row" key={store.id}><span>{store.name} · {store.city}</span><a href={href(role, 'locales', store.id)}>Ver ficha</a></div>)}</Panel></>
    case 'revisiones': return <Reviews />
    case 'formularios': return <Forms role={role} />
    case 'incidencias': return <Panel title="Incidencias de ejemplo">{incidents.map((incident) => <div key={incident.id}><div className="simple-row"><div><b>{incident.title}</b><p>{incident.id} · Local de prueba 01</p></div><span className="badge attention">{incident.status}</span></div><p>{incident.description}</p><p className="small">El cierre declarado requerirá verificación del supervisor. No hay alertas ni asignaciones automáticas activas.</p><DemoButton>Definir acción correctiva (pendiente)</DemoButton></div>)}</Panel>
    case 'catalogos': return <><Panel title="Catálogos de ejemplo">{['Producto de prueba A · SKU DEMO-001', 'Producto de prueba B · SKU DEMO-002', 'Material de prueba A · Exhibidor', 'Material de prueba B · Señalización'].map((item) => <div className="simple-row" key={item}><b>{item}</b><span className="badge neutral">Ficticio</span></div>)}</Panel><Panel title="Administración pendiente"><p>Productos, materiales, marcas y cadenas se gestionarán con permisos reales en una fase posterior.</p>{role === 'admin' && <DemoButton>Crear elemento de catálogo (pendiente)</DemoButton>}</Panel></>
    case 'usuarios': return <Panel title="Perfiles de demostración">{['Personal de campo · Quito', 'Personal de campo · Guayaquil', 'Supervisor · Ámbito ilustrativo', 'Administrador · Ámbito ilustrativo'].map((label) => <div className="simple-row" key={label}><b>{label}</b><span className="badge neutral">Demo</span></div>)}<Pending title="Autenticación y permisos pendientes">Estos perfiles no son cuentas ni permisos efectivos. La sesión, los roles seguros y el acceso por zona se implementarán con autorización en la fase 2.</Pending></Panel>
  }
}
