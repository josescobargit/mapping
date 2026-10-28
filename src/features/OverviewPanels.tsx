import { activities, activityLabels, demoDate, fieldUserId, implementations, metrics, storeById, stores, visits } from '../data/demo'
import { DemoButton, Panel } from '../components/Primitives'
import { MapPlaceholder } from '../components/MapPlaceholder'
import { MetricStrip } from '../components/MetricStrip'
import { StatusBadge } from '../components/StatusBadge'
import { VisitRows } from '../components/VisitRows'
import { localDate, localTime } from '../lib/format'
import { href } from '../lib/navigation'
import { nextAssignedVisit, operationSummary, visitsForCity } from '../lib/operations'
import type { CityFilter } from '../lib/operations'
import type { Role } from '../types/domain'

export function SupervisorOverview({ role, city }: { role: Role; city: CityFilter }) {
  const rows = visitsForCity(city)
  const summary = operationSummary(rows)
  return <>
    <MetricStrip items={[
      { label: 'Visitas programadas', value: summary.scheduled, detail: 'Asignaciones de la muestra' },
      { label: 'Visitas finalizadas', value: summary.finished, detail: `${summary.active} con check-in sin salida` },
      { label: 'Cumplimiento de visitas', value: `${summary.completion}%`, detail: `${summary.finished} de ${summary.scheduled} finalizadas` },
      { label: 'Reportes por revisar', value: summary.pending, detail: `${summary.submitted} ${summary.submitted === 1 ? 'presentado' : 'presentados'} · ${summary.approved} ${summary.approved === 1 ? 'aprobado' : 'aprobados'}` },
    ]} />
    <div className="operations-grid">
      <Panel title="Mapa de operaciones" action={<a href={href(role, 'mapa')}>Ampliar vista <span aria-hidden="true">↗</span></a>}>
        <div className="coverage-meta"><span>{city === 'all' ? 'Quito y Guayaquil' : city}</span><span>{summary.stores.length} {summary.stores.length === 1 ? 'local de prueba' : 'locales de prueba'}</span></div>
        <MapPlaceholder storeCount={summary.stores.length} />
        <div className="map-layers" aria-label="Capas previstas del mapa"><span>Capas previstas</span><span>Implementaciones</span><span>Visitas</span><span>Incidencias</span></div>
      </Panel>
      <Panel title="Atención prioritaria">
        <p className="section-note">Pendientes de la muestra seleccionada</p>
        <div className="attention-list">
          <a href={href(role, 'revisiones')} className="attention-item"><span className={`signal ${summary.pending ? 'warning' : ''}`} aria-hidden="true" /><div><b>{summary.pending} {summary.pending === 1 ? 'reporte por revisar' : 'reportes por revisar'}</b><p>{summary.pending ? 'La visita finalizó; el trabajo aún no está aprobado.' : 'Sin reportes enviados para revisión.'}</p><small>Abrir revisiones <span aria-hidden="true">↗</span></small></div></a>
          <a href={href(role, 'locales', summary.partial[0]?.storeId)} className="attention-item"><span className={`signal ${summary.partial.length ? 'warning' : ''}`} aria-hidden="true" /><div><b>{summary.partial.length} {summary.partial.length === 1 ? 'implementación parcial' : 'implementaciones parciales'}</b><p>{summary.partial.length ? 'Revisar los faltantes declarados en el punto de venta.' : 'Sin ejecuciones parciales en esta selección.'}</p><small>Consultar establecimientos <span aria-hidden="true">↗</span></small></div></a>
          <a href={href(role, 'incidencias')} className="attention-item"><span className={`signal ${summary.incidents.length ? 'warning' : ''}`} aria-hidden="true" /><div><b>{summary.incidents.length} {summary.incidents.length === 1 ? 'incidencia abierta' : 'incidencias abiertas'}</b><p>{summary.incidents.length ? 'Material incompleto. La acción correctiva requiere decisión de supervisión.' : 'Sin incidencias abiertas en esta selección.'}</p><small>Consultar incidencias <span aria-hidden="true">↗</span></small></div></a>
        </div>
        <p className="small attention-foot">Resumen ilustrativo. No hay alertas automáticas activas.</p>
      </Panel>
    </div>
    <section className="verification-summary" aria-label="Ejecución y verificación">
      <div><span>Implementaciones parciales</span><strong>{summary.partial.length}</strong><small>Ejecución con faltantes</small></div>
      <div><span>Implementaciones verificadas</span><strong>{summary.verified}</strong><small>Instaladas con reporte aprobado</small></div>
      <div><span>Reportes aprobados</span><strong>{summary.approved}</strong><small>{summary.submitted} {summary.submitted === 1 ? 'reporte presentado' : 'reportes presentados'}</small></div>
    </section>
    <Panel title="Visitas y actividades" action={<a href={href(role, 'planificacion')}>Ver planificación <span aria-hidden="true">↗</span></a>}>
      <p className="section-note">{localDate(demoDate)} · Ventanas horarias de Ecuador · Muestra fija</p>
      <VisitRows rows={rows} role={role} />
    </Panel>
  </>
}

export function FieldOverview() {
  const rows = visits.filter((visit) => visit.fieldUserId === fieldUserId)
  const next = nextAssignedVisit(rows)
  const store = next ? storeById(next.storeId) : undefined
  const values = metrics(rows)
  const tasks = activities.filter((activity) => rows.some((visit) => visit.id === activity.visitId) && activity.status !== 'approved')
  const nextTasks = tasks.filter((activity) => activity.visitId === next?.id)
  return <>
    {next && store ? <section className="next-visit" aria-labelledby="next-visit-title">
      <div className="next-heading"><span>Próxima visita asignada</span><StatusBadge kind="visit" status={next.status} /></div>
      <div className="next-body"><div><h2 id="next-visit-title">{store.name}</h2><p>{store.city} · {store.zone}</p><div className="next-activity">{nextTasks.map((activity) => activityLabels[activity.type]).join(' · ')}</div></div><div className="next-window"><small>Ventana horaria</small><strong>{localTime(next.windowStart)}–{localTime(next.windowEnd)}</strong></div></div>
      <div className="next-actions"><a className="button primary" href={href('field', 'punto-de-venta', store.id)}>Ver establecimiento <span aria-hidden="true">↗</span></a><span className="small">GPS, fotografías y registro pendientes</span></div>
    </section> : <Panel title="Sin próxima visita"><p>No hay más visitas programadas en esta jornada de ejemplo.</p></Panel>}
    <div className="day-progress"><span><b>{values.finished} de {values.scheduled}</b> visitas finalizadas</span><span>{rows.filter((visit) => visit.status === 'planned').length} por iniciar</span><progress aria-label="Progreso de visitas de la jornada" max={values.scheduled || 1} value={values.finished} /></div>
    <div className="field-grid">
      <Panel title="Mis visitas asignadas" action={<a href={href('field', 'visitas')}>Ver todas <span aria-hidden="true">↗</span></a>}><p className="section-note">{localDate(demoDate)} · Muestra fija</p><VisitRows rows={rows} role="field" /></Panel>
      <Panel title="Actividades pendientes">
        {tasks.map((task) => <div className="task-row" key={task.id}><b>{activityLabels[task.type]}</b><span>{storeById(rows.find((visit) => visit.id === task.visitId)!.storeId)!.name}</span><StatusBadge kind="activity" status={task.status} /><a href={href('field', task.status === 'draft' ? 'actividad' : 'historial')}>{task.status === 'draft' ? 'Explorar formulario de ejemplo' : 'Consultar revisión'} <span aria-hidden="true">↗</span></a></div>)}
        <p className="small attention-foot">La visita finalizó; el trabajo aún no está aprobado. La revisión de supervisión es independiente del cierre de visita.</p>
      </Panel>
    </div>
    <MetricStrip items={[
      { label: 'Visitas programadas', value: values.scheduled, detail: 'Solo tus ejemplos asignados' },
      { label: 'Visitas finalizadas', value: values.finished, detail: 'Cierre de visita registrado' },
      { label: 'Reportes presentados', value: values.submitted, detail: 'Trabajo declarado' },
      { label: 'Reportes aprobados', value: values.approved, detail: 'Trabajo verificado' },
    ]} />
    <Panel title="Antes de salir"><p>Esta es una jornada de ejemplo. Check-in, check-out, GPS, fotografías y envío de actividades todavía no están habilitados.</p><a href={href('field', 'actividad')}>Explorar formulario de ejemplo <span aria-hidden="true">↗</span></a></Panel>
  </>
}

export function AdminOverview() {
  const links = [
    { page: 'usuarios', title: 'Usuarios y perfiles', description: 'Campo, supervisión y administración. Explora los perfiles ilustrativos.', note: 'Sin cuentas reales' },
    { page: 'locales', title: 'Establecimientos', description: 'Directorio de puntos de venta, zonas y fichas de cada local.', note: `${stores.length} locales ficticios` },
    { page: 'catalogos', title: 'Catálogos', description: 'Productos y materiales de referencia para el trabajo de campo.', note: 'Datos de prueba' },
    { page: 'formularios', title: 'Formularios', description: 'Plantillas por actividad y estructura prevista de versiones.', note: `${Object.keys(activityLabels).length} tipos de actividad` },
  ] as const
  return <>
    <div className="admin-intro"><div><h2>Prepara la operación desde sus datos base</h2><p>Organiza las referencias que utilizarán el personal de campo y los supervisores.</p></div><span>Entorno local · Fase 1</span></div>
    <div className="admin-grid">{links.map((link) => <a className="admin-destination" key={link.page} href={href('admin', link.page)}><div><h2>{link.title}</h2><span aria-hidden="true">↗</span></div><p>{link.description}</p><small>{link.note}</small></a>)}</div>
    <div className="admin-bottom">
      <Panel title="Configuración y estado del sistema"><dl className="system-list"><div><dt>Zona horaria de operación</dt><dd>America/Guayaquil</dd></div><div><dt>Ciudades de referencia</dt><dd>Quito y Guayaquil</dd></div><div><dt>Autenticación y permisos</dt><dd>Pendientes de implementar</dd></div><div><dt>Origen de la información</dt><dd>Ejemplos ficticios, sin guardado</dd></div></dl><DemoButton>Configurar sistema (pendiente)</DemoButton></Panel>
      <Panel title="Consultar operación"><p>Accede a la planificación y a los pendientes ilustrativos desde el mismo espacio administrativo.</p><div className="admin-operational-links"><a href={href('admin', 'planificacion')}>Planificación de visitas <span aria-hidden="true">↗</span></a><a href={href('admin', 'revisiones')}>Reportes por revisar <span aria-hidden="true">↗</span></a><a href={href('admin', 'mapa')}>Mapa pendiente <span aria-hidden="true">↗</span></a></div><p className="small">{implementations.length} implementaciones de ejemplo. Las decisiones y configuraciones reales requieren una fase posterior.</p></Panel>
    </div>
  </>
}
