import type { ReactNode } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Brand } from '../../components/Brand'
import { NationalMap } from './NationalMap'
import { OfficeFilters } from './OfficeFilters'
import { OfficeDashboard } from './OfficeDashboard'
import { PharmacyDetail } from './PharmacyDetail'
import { OfficeError } from './repository'
import { dateTime, labels, number } from './domain'
import type { Bounds, Filters, OfficeRepository, Overview, Page, PharmacyRow } from './types'
import './office.css'

const filterNames: Record<string, string> = { province: 'Provincia', city: 'Ciudad', pharmacy: 'Farmacia', chain: 'Cadena', actor: 'Impulsador', product: 'Producto', variant: 'Sabor', availability: 'Disponibilidad', from: 'Desde', to: 'Hasta' }
export function CommercialOfficeWorkspace({ repo, role, logout, accountLinks }: { accountLinks?:ReactNode; repo: OfficeRepository; role: 'admin' | 'supervisor'; logout: () => void }) {
  const [filters, setFilters] = useState<Filters>({}), [filterLabels, setFilterLabels] = useState<Record<string, string>>({}), [revision, setRevision] = useState(0)
  const [tab, setTab] = useState<'map' | 'dashboard'>('map'), [mobilePane, setMobilePane] = useState<'map' | 'list'>('map')
  const [overview, setOverview] = useState<Overview | null>(null), [rows, setRows] = useState<Page<PharmacyRow> | null>(null)
  const [overviewError, setOverviewError] = useState(''), [listError, setListError] = useState(''), [moreBusy, setMoreBusy] = useState(false)
  const [selected, setSelected] = useState<string | null>(null), [area, setArea] = useState<Bounds | null>(null), [deniedAccess, setDeniedAccess] = useState(false)
  const [focusBounds, setFocusBounds] = useState<Bounds | null>(null)
  const listController = useRef<AbortController | null>(null), listHeading = useRef<HTMLHeadingElement>(null)
  const denied = useCallback((error: unknown) => { if (error instanceof OfficeError && error.denied) { setDeniedAccess(true); setOverview(null); setRows(null); setSelected(null) } }, [])
  useEffect(() => {
    const abort = new AbortController()
    queueMicrotask(() => { if (!abort.signal.aborted) { setOverview(null); setOverviewError('') } })
    repo.overview(filters, abort.signal).then(data => { if (!abort.signal.aborted) { setOverview(data); setFocusBounds(Object.keys(filters).length ? data.bounds : null) } }).catch(e => {
      if (!abort.signal.aborted) { denied(e); setOverviewError('No se pudieron consultar los indicadores. Reintenta con los filtros actuales.') }
    })
    return () => abort.abort()
  }, [repo, filters, revision, denied])
  useEffect(() => {
    const abort = new AbortController(); listController.current = abort
    queueMicrotask(() => { if (!abort.signal.aborted) { setRows(null); setListError(''); setMoreBusy(false) } })
    repo.pharmacies(filters, null, area, abort.signal).then(data => { if (!abort.signal.aborted) setRows(data) }).catch(e => {
      if (!abort.signal.aborted) { denied(e); setListError('No se pudo consultar el listado. Reintenta con los filtros actuales.') }
    })
    return () => abort.abort()
  }, [repo, filters, area, revision, denied])
  function apply(next: Filters, display: Record<string, string> = filterLabels) {
    const cleaned = Object.fromEntries(Object.entries(next).filter(([, value]) => value)) as Filters
    if (!cleaned.product && !cleaned.variant) delete cleaned.availability
    const actor = overview?.activity.find(row => row.id === cleaned.actor)
    setFilterLabels({ ...display, ...(actor ? { actor: actor.name } : {}) })
    setFilters(cleaned); setSelected(null); setArea(null); setFocusBounds(null)
  }
  function remove(key: string) { const next = { ...filters }; delete next[key as keyof Filters]; if (key === 'province') delete next.city; apply(next) }
  async function more() {
    if (!rows?.has_more || moreBusy) return
    setMoreBusy(true); setListError('')
    const abort = listController.current
    try { const next = await repo.pharmacies(filters, rows.cursor, area, abort?.signal); if (!abort?.signal.aborted) setRows({ ...next, items: [...rows.items, ...next.items] }) }
    catch (e) { if (!abort?.signal.aborted) { denied(e); setListError('No se pudieron cargar más farmacias. Reintenta; conservamos el listado mostrado.') } }
    finally { if (!abort?.signal.aborted) setMoreBusy(false) }
  }
  const chooseArea = useCallback((bounds: Bounds) => { setArea(bounds); setSelected(null); setMobilePane('list') }, [])
  if (deniedAccess) return <main className="entry office-denied"><Brand /><h1>Acceso comercial no autorizado</h1><p>La sesión perdió autorización para consultar información nacional. Vuelve a ingresar para verificar tu perfil.</p><button onClick={logout}>Cerrar sesión</button></main>
  return <div className="office-shell">
    <a className="skip-link" href="#office-main" onClick={event => { event.preventDefault(); document.getElementById('office-main')?.focus() }}>Saltar al contenido</a>
    <header className="office-topbar"><Brand /><span>Ecuador <span aria-hidden="true">/</span> {role === 'admin' ? 'Administración' : 'Supervisión'}</span>{accountLinks}<button onClick={logout}>Cerrar sesión</button></header>
    <main id="office-main" className="office-sheet" tabIndex={-1}>
      <div className="office-heading"><div><h1>Cobertura comercial</h1><p>Farmacias registradas y disponibilidad verificada por el equipo.</p></div><button onClick={() => setRevision(value => value + 1)}>Actualizar datos</button></div>
      <nav className="office-tabs" aria-label="Panel comercial"><button aria-current={tab === 'map' ? 'page' : undefined} onClick={() => setTab('map')}>Mapa y farmacias</button><button aria-current={tab === 'dashboard' ? 'page' : undefined} onClick={() => setTab('dashboard')}>Indicadores</button></nav>
      <div className="office-scope-row"><OfficeFilters key={JSON.stringify(filters)} filters={filters} displayLabels={filterLabels} repo={repo} apply={apply} denied={denied} /><small>{filters.from || filters.to ? `Actividad: ${filters.from || 'inicio del historial'} al ${filters.to || 'último registro'}` : 'Actividad: todo el historial'}</small></div>
      {Object.keys(filters).length > 0 && <div className="office-filter-chips" aria-label="Filtros aplicados">{Object.entries(filters).map(([key, value]) => <button key={key} aria-label={`Quitar filtro ${filterNames[key]}`} onClick={() => remove(key)}>{filterNames[key]}: {key === 'availability' ? labels[value as keyof typeof labels] : key === 'actor' ? filterLabels[key] || 'Seleccionado' : key === 'chain' ? filterLabels[key] || 'Seleccionada' : value}<svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg></button>)}<button className="office-clear" onClick={() => apply({}, {})}>Limpiar todo</button></div>}
      {overviewError && <div className="office-error" role="alert"><p>{overviewError}</p><button onClick={() => setRevision(value => value + 1)}>Reintentar indicadores</button></div>}
      <dl className="office-metrics" aria-label="Indicadores de cobertura" aria-busy={!overview && !overviewError}>
        {([['Farmacias únicas', overview?.pharmacies], ['Visitas del período', overview?.visits], ['Provincias con registros', overview?.provinces], ['Ciudades con registros', overview?.cities]] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value === undefined ? <span className="office-value-loading" aria-label="Consultando">—</span> : number(value)}</dd></div>)}
      </dl>
      {tab === 'map' ? <>
        <div className="office-map-summary"><h2>Farmacias de Ecuador</h2><p>{overview ? `${number(overview.located)} con coordenadas · ${number(overview.without_location)} sin coordenadas` : overviewError ? 'Indicadores de cobertura no disponibles' : 'Consultando cobertura…'}</p></div>
        <div className="office-mobile-panes" role="group" aria-label="Vista de farmacias"><button aria-pressed={mobilePane === 'map'} onClick={() => setMobilePane('map')}>Ver mapa</button><button aria-pressed={mobilePane === 'list'} onClick={() => { setMobilePane('list'); setSelected(null) }}>Ver listado</button></div>
        <div className={`office-map-layout office-mobile-${mobilePane}${selected ? ' office-has-detail' : ''}`}>
          <div className="office-map-pane"><NationalMap repo={repo} filters={filters} revision={revision} focusBounds={focusBounds} select={setSelected} area={chooseArea} denied={denied} /></div>
          <div className="office-side-pane">{selected ? <PharmacyDetail key={selected} id={selected} asOf={filters.to} repo={repo} denied={denied} back={() => { setSelected(null); setMobilePane('list'); setTimeout(() => listHeading.current?.focus(), 0) }} /> : <section className="office-list" aria-label="Listado de farmacias">
            <div className="office-side-heading"><h2 ref={listHeading} tabIndex={-1}>{area ? 'Farmacias en esta área' : 'Establecimientos'}</h2>{area && <button onClick={() => setArea(null)}>Ver todas</button>}</div>
            <p className="office-list-hint">Selecciona una farmacia para consultar su evidencia.</p>
            {listError && <div className="office-error" role="alert"><p>{listError}</p><button onClick={() => setRevision(value => value + 1)}>Reintentar listado</button></div>}
            {!rows && !listError && <p className="office-list-loading" role="status">Consultando farmacias…</p>}
            {rows?.items.length === 0 && <div className="office-list-empty"><h3>No hay coincidencias</h3><p>Prueba con otros filtros o amplía el período.</p><button onClick={() => apply({}, {})}>Limpiar filtros</button></div>}
            <div className="office-pharmacy-rows">{rows?.items.map(row => <button className="office-pharmacy-row" key={row.id} onClick={() => setSelected(row.id)}>
              <strong>{row.name}</strong><span>{row.city}, {row.province}</span><span>{row.chain_label}</span>
              {row.status !== 'general' && <span className={`office-status office-status-${row.status}`}><i className={`office-point office-point-${row.status}`} aria-hidden="true" />{labels[row.status]}</span>}
              {row.status !== 'general' && <small>{row.verified_at ? `Verificado ${dateTime(row.verified_at)}` : 'Sin revisión registrada'}{row.verified_product ? ` · ${row.verified_product}` : ''}</small>}
              <span className="office-row-foot"><span>{number(row.visit_count)} visitas del período</span><span>{row.latitude === null ? 'Sin coordenadas' : 'Con ubicación'}</span></span>
            </button>)}</div>
            {rows?.has_more && <button className="office-load-more" disabled={moreBusy} onClick={() => void more()}>{moreBusy ? 'Consultando…' : 'Cargar más farmacias'}</button>}
            {rows && <p className="office-list-total">{number(rows.items.length)} {area ? 'farmacias mostradas en esta área' : overview ? `de ${number(overview.pharmacies)} farmacias` : 'farmacias mostradas'}{rows.has_more ? ' · Hay más resultados' : ''}</p>}
          </section>}</div>
        </div>
      </> : overview ? <OfficeDashboard data={overview} filters={filters} choose={next => apply(next)} /> : !overviewError && <p className="office-dashboard-loading" role="status">Consultando indicadores comerciales…</p>}
      <footer className="office-footer"><span>Ensayo aislado · Datos ficticios</span><span>{overview ? `Consulta: ${dateTime(overview.generated_at)}` : 'Consulta autenticada'}</span></footer>
    </main>
  </div>
}
