import { cartographyCities,cityCoverage } from './cityCartography'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Access } from '../auth/types'
import type { Drafts } from '../stores/types'
import { useQuery } from '../stores/useQuery'
import { localDate, taskLabels } from '../planning/types'
import type { DashboardRepository, Filters, Named, Point } from './types'
import { coordinateValid, visitStates } from './types'
import { mapStatus, mapStatuses, pointMatches } from './mapStatus'
import { SupervisionMap } from './SupervisionMap'
import manifest from '../../../cartography/cities-manifest.json'

type Props = { repo: DashboardRepository; access: Extract<Access, { status: 'active' }>; drafts: Drafts; visualOnly?: boolean }
const emptyFilters = (): Filters => ({ from: localDate(), to: localDate(), city: '', zone: '', chain: '', store: '', worker: '', supervisor: '', state: 'all', activity: '' })
const coverage = (p:Point)=>coordinateValid(p.latitude,p.longitude)&&cityCoverage(p.latitude,p.longitude)

export function MapWorkspace(props: Props) {
  if (props.access.role === 'field') return <section><h1>Mapa no autorizado</h1><p>Esta vista requiere acceso de administrador o supervisor.</p></section>
  return <AuthorizedMapWorkspace {...props} />
}
function MapVisits({repo,filters,role}:{repo:DashboardRepository;filters:Filters;role:string}){
 const [page,setPage]=useState(0)
 const filterKey=JSON.stringify(filters)
 const query=useQuery(useCallback(()=>repo.visits!(JSON.parse(filterKey) as Filters,page),[repo,filterKey,page]))
 return <section aria-label="Visitas del establecimiento"><h3>Visitas del período</h3>{query.loading?<p role="status">Consultando visitas…</p>:query.error?<p role="alert">{query.error}</p>:<><p>{query.data?.total??0} visitas autorizadas</p>{query.data?.rows.map(v=><article key={v.assignment_id}><a href={`#/${role}/ejecucion/${v.assignment_id}`}>{v.service_date} · {v.worker_name}</a><p>{visitStates[v.state]??v.state}{v.report_state?' · Reporte '+({pending:'pendiente',observed:'observado',approved:'aprobado'} as Record<string,string>)[v.report_state]:''}</p>{v.report_id&&<a href={`#/${role}/reportes/${v.report_id}`}>Abrir reporte</a>}</article>)}{(query.data?.total??0)>25&&<div className="action-row"><button disabled={!page} onClick={()=>setPage(p=>p-1)}>Visitas anteriores</button><span>Página {page+1}</span><button disabled={(page+1)*25>=(query.data?.total??0)} onClick={()=>setPage(p=>p+1)}>Más visitas</button></div>}</>}</section>
}
function AuthorizedMapWorkspace({ repo, access, drafts, visualOnly = false }: Props) {
  const [filters, setFilters] = useState<Filters>(() => drafts.get('map-v1-filters') as Filters ?? emptyFilters())
  const [page, setPage] = useState(0), [view, setView] = useState('all'), [selectedId, setSelectedId] = useState<string | null>(null)
  const [area,setArea]=useState<{center:[number,number];zoom:number}>()
  const [reset, setReset] = useState(0), [focused, setFocused] = useState<Point>()
  const query = useQuery(useCallback(() => { if (access.role === 'field') throw Error('Sin autorización de mapa.'); return repo.load(filters, 0, page, 0) }, [repo, filters, page, access]))
  const options = useQuery(useCallback(() => { if (access.role === 'field') throw Error('Sin autorización de mapa.'); return repo.options(filters.from, filters.to) }, [repo, filters.from, filters.to, access]))
  const reloadMap=query.reload
  useEffect(()=>{const refresh=()=>{if(document.visibilityState==='visible')reloadMap()};window.addEventListener('focus',refresh);window.addEventListener('online',refresh);return()=>{window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh)}},[reloadMap])
  const data = query.data, rows = useMemo(() => data?.map.rows ?? [], [data])
  const visible = useMemo(() => rows.filter(p => pointMatches(p, view)), [rows, view])
  const points = useMemo(() => visible.filter(p=>coordinateValid(p.latitude,p.longitude)), [visible])
  const selected = visible.find(p => p.id === selectedId), outside = visible.filter(p => !coverage(p))
  const choose = useCallback((id: string) => setSelectedId(id), [])
  function change(next: Filters) { setFilters(next); drafts.set('map-v1-filters', next); setPage(0); setSelectedId(null); setFocused(undefined) }
  function select(key: keyof Filters, label: string, values: Named[]) {
    return <label>{label}<select value={filters[key]} onChange={e => change({ ...filters, [key]: e.target.value })}><option value="">Todos los autorizados</option>
      {filters[key] && !values.some(v => v.id === filters[key]) && <option value={filters[key]}>Selección conservada</option>}
      {values.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
  }
  const summaries = [['all', 'Todos', rows.length], ['pending', 'Pendientes', rows.filter(p => pointMatches(p, 'pending')).length], ['progress', 'En curso', rows.filter(p => pointMatches(p, 'progress')).length], ['finished', 'Finalizadas', rows.filter(p => pointMatches(p, 'finished')).length], ['incidents', 'Incidencias', rows.filter(p => p.incidents > 0).length]] as const
  return <div className="map-workspace">
    <header className="map-heading"><div><h1>Mapa</h1><p>{access.role === 'admin' ? access.scope_mode === 'global' ? 'Administración global' : 'Administración zonal' : 'Supervisión territorial'}</p></div><button onClick={query.reload} disabled={query.loading} aria-label="Actualizar mapa">Actualizar</button></header>
    <div className="map-context"><span>{filters.from === filters.to ? filters.from : `${filters.from} — ${filters.to}`} · {access.scope_mode === 'global' ? 'Ámbitos autorizados' : 'Tu territorio autorizado'}</span>
      <details className="map-filters"><summary>Filtros{Object.entries(filters).filter(([key, value]) => !['from', 'to', 'state'].includes(key) && value).length > 0 || filters.state !== 'all' ? ' · activos' : ''}</summary><div className="map-filter-content"><h2>Período y alcance</h2><div className="preview-form m02-filters">
        <label>Desde<input type="date" value={filters.from} onChange={e => change({ ...filters, from: e.target.value })} /></label><label>Hasta<input type="date" value={filters.to} onChange={e => change({ ...filters, to: e.target.value })} /></label>
        <label>Estado de las visitas<select value={filters.state} onChange={e => change({ ...filters, state: e.target.value })}>{Object.entries(visitStates).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        <label>Actividad<select value={filters.activity} onChange={e => change({ ...filters, activity: e.target.value })}><option value="">Todas</option>{Object.entries(taskLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
        {options.data && <>{select('city', 'Ciudad', options.data.cities)}{select('zone', 'Zona', options.data.zones)}{select('chain', 'Cadena', options.data.chains)}{select('store', 'Establecimiento', options.data.stores)}{select('worker', 'Trabajador', options.data.workers)}{select('supervisor', 'Supervisor', options.data.supervisors)}</>}
      </div>{options.error && <p role="alert">{options.error}</p>}<p>Jornadas en America/Guayaquil · máximo 93 días · hasta 200 opciones por filtro.</p><button onClick={() => change(emptyFilters())}>Restablecer a hoy</button></div></details></div>
    {query.loading ? <div className="map-pending" role="status">Consultando establecimientos autorizados…</div> : query.error ? <div className="map-pending" role="alert"><h2>Consulta no disponible</h2><p>{query.error}</p><button onClick={query.reload}>Reintentar</button></div> : data && <>
      <label className="map-mobile-state"><span>Mostrar</span><select aria-label="Estado de los establecimientos" value={view} onChange={e => { setView(e.target.value); setSelectedId(null); setFocused(undefined) }}>{summaries.map(([key, label, count]) => <option key={key} value={key}>{label} · {count}</option>)}</select></label>
      <div className="map-status-tabs" role="group" aria-label="Mostrar establecimientos por estado">{summaries.map(([key, label, count]) => <button key={key} aria-pressed={view === key} onClick={() => { setView(key); setSelectedId(null); setFocused(undefined) }}><span>{label}</span><b>{count}</b></button>)}</div>
      <div className="map-layout"><section className="map-main" aria-label="Cartografía y establecimientos"><div className="map-mapbar"><span>Establecimientos autorizados <small>Base local OSM · Quito y Guayaquil</small></span>{cartographyCities.map(c=><button key={c.id} onClick={()=>setArea({center:[c.center[0]!,c.center[1]!],zoom:12})}>{c.name}</button>)}<button onClick={() => { setArea(undefined);drafts.delete('m06-map:' + JSON.stringify(filters) + ':' + page); setReset(x => x + 1); setFocused(undefined) }}>Encuadrar</button></div>
        <SupervisionMap points={points} role={access.role} tiles drafts={drafts} viewKey={JSON.stringify(filters) + ':' + page} onSelect={choose} focusedPoint={focused} area={area} resetKey={reset} />
        <div className="map-legend" aria-label="Leyenda del mapa">{Object.entries(mapStatuses).map(([key, value]) => <span key={key}><i className={`legend-mark legend-${key}`} aria-hidden="true">{value.symbol}</i>{value.label}</span>)}<span><i className="legend-issue" aria-hidden="true">!</i>Incidencia abierta</span></div>
      </section><section className="map-directory" aria-label="Listado de establecimientos">
        {selected ? <div className="map-detail" aria-live="polite"><div className="map-detail-top"><span>Establecimiento seleccionado</span><button onClick={() => setSelectedId(null)} aria-label="Cerrar detalle">×</button></div><h2>{selected.name}</h2><p>{mapStatuses[mapStatus(selected)].label}{selected.incidents > 0 && ' · Incidencia abierta'}</p>
          <dl><div><dt>Visitas pendientes</dt><dd>{selected.planned}</dd></div><div><dt>En curso</dt><dd>{selected.in_progress}</dd></div><div><dt>Finalizadas</dt><dd>{selected.finished}</dd></div><div><dt>Incidencias abiertas</dt><dd>{selected.incidents}</dd></div><div><dt>Implementaciones parciales</dt><dd>{selected.partial}</dd></div></dl>
          {!visualOnly&&repo.visits&&<MapVisits key={selected.id} repo={repo} filters={{...filters,store:selected.id}} role={access.role}/>}
          <p className="map-detail-note">Finalizada describe la visita; no confirma aprobación documental ni verificación de la implementación.</p>
          {!visualOnly && <div className="map-detail-links">{selected.can_open && <a href={`#/${access.role}/locales/${selected.id}`}>Ver establecimiento</a>}{selected.assignment_id && <a href={`#/${access.role}/ejecucion/${selected.assignment_id}`}>Ver visita</a>}{selected.case_id && <a href={`#/${access.role}/incidencias/${selected.case_id}`}>Ver incidencia</a>}</div>}
          {visualOnly && <p className="map-detail-note">Actividad ficticia del banco visual. Sin expediente en una base de datos.</p>}
        </div> : <div className="map-directory-heading"><h2>Establecimientos</h2><p>Selecciona un punto o una fila para ver su actividad.</p></div>}
        <div className="map-list" role="list">{visible.map(point => <div role="listitem" key={point.id}><button className={`map-list-row ${selectedId === point.id ? 'is-selected' : ''}`} onClick={() => { setSelectedId(point.id); if (coordinateValid(point.latitude,point.longitude)) setFocused(point) }}><i className={`legend-mark legend-${mapStatus(point)}`} aria-hidden="true">{mapStatuses[mapStatus(point)].symbol}</i><span><b>{point.name}</b><small>{coverage(point) ? mapStatuses[mapStatus(point)].label : 'Coordenadas válidas · sin cartografía local en este sector'}{point.incidents > 0 ? ' · Incidencia abierta' : ''}</small></span>{point.incidents > 0 && <i className="legend-issue" aria-hidden="true">!</i>}</button></div>)}{!visible.length && <p>No hay establecimientos para esta selección.</p>}</div>
      </section></div>
      <div className="map-footnote"><span>{points.length} puntos en el mapa · {visible.length} de {rows.length} PDV de esta página · {data.map.total} en la consulta</span><span>Actualizado: {new Date(data.as_of).toLocaleTimeString('es-EC')} · OSM: {manifest.cities[0]!.osm_timestamp.slice(0, 10)}</span></div>
      <p className="map-explanation">Los símbolos resumen establecimientos, no personas. Un establecimiento puede tener visitas de distintos estados e incidencias; los conteos por estado se superponen.</p>
      {data.map.total > 200 && <div className="action-row"><button disabled={page === 0} onClick={() => { setPage(p => p - 1); setSelectedId(null) }}>Anterior</button><span>Página {page + 1} · hasta 200 PDV por página</span><button disabled={(page + 1) * 200 >= data.map.total} onClick={() => { setPage(p => p + 1); setSelectedId(null) }}>Siguiente</button></div>}
      {(outside.length > 0 || data.map.missing_total > 0) && <details className="map-location-note"><summary>Cobertura y ubicaciones pendientes ({outside.length + data.map.missing_total})</summary><p>Todos los puntos con coordenadas válidas se representan. Las calles locales cubren los cantones completos de Quito y Guayaquil según OpenStreetMap; fuera de esos ámbitos no se inventa cartografía. Los registros sin coordenadas válidas permanecen en este listado.</p>{outside.map(p => <p key={p.id}>{p.name} · punto localizado, sector sin calles locales</p>)}{data.map.missing.map(p => <p key={p.id}>{p.name} · sin ubicación válida</p>)}</details>}
    </>}
  </div>
}
