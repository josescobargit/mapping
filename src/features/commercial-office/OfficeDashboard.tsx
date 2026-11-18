import {actorFilterAvailable} from './filter-capabilities'
import { labels, number, stateOrder } from './domain'
import type { Filters, Overview } from './types'
export function OfficeDashboard({ data, filters, choose }: { data: Overview; filters: Filters; choose: (next: Filters) => void }) {
  const counts = data.product_states, max = Math.max(1, ...Object.values(counts))
  const visitsMax = Math.max(1, ...data.activity.map(worker => worker.visits)), geographyMax = Math.max(1, ...data.geography.map(row => row.pharmacies))
  return <div className="office-dashboard">
    <div className="office-dashboard-column"><section className="office-dashboard-states"><header><h2>Disponibilidad declarada</h2><p>Estados por farmacia y variante{filters.to ? ` hasta ${filters.to}` : ''}. Sin revisión se muestra sin información.</p></header>
      <p className="office-chart-action">{filters.product||filters.variant?'Selecciona un estado para filtrar el mapa.':'Selecciona producto o sabor en Filtros para explorar por estado.'}</p><div className="office-bar-list" aria-label="Estados actuales por farmacia y variante">{stateOrder.map(state => <button key={state} className={`office-state-bar office-state-${state}`} aria-pressed={filters.availability===state} disabled={!filters.product && !filters.variant} title={!filters.product && !filters.variant ? 'Selecciona producto o sabor para filtrar desde este gráfico' : `Filtrar ${labels[state]}`} onClick={() => choose({ ...filters, availability: state })}>
        <span><i className={`office-point office-point-${state}`} aria-hidden="true"/>{labels[state]}</span><strong>{number(counts[state])}</strong><i style={{ width: `${counts[state] / max * 100}%` }} aria-hidden="true" />
      </button>)}</div>
      <p className="office-help">Conteos de farmacia × variante; una farmacia puede aportar varios estados. No son unidades de inventario.</p>
    </section></div>
    <section><header><h2>Registros por provincia</h2><p>Farmacias únicas. Selecciona una provincia para ver sus establecimientos.</p></header>
      {data.geography.length ? <div className="office-ranking">{data.geography.slice(0, 6).map(row => <button key={row.province} aria-pressed={filters.province===row.province} title={`${row.province}: ${number(row.pharmacies)} farmacias únicas. Filtrar provincia.`} onClick={() => choose({ ...filters, province: row.province, city: undefined })}><span>{row.province}</span><strong>{number(row.pharmacies)}</strong><i style={{ width: `${row.pharmacies / geographyMax * 100}%` }} aria-hidden="true" /></button>)}</div> : <p>No hay registros para estos filtros.</p>}
      {data.provinces > 6 && <p className="office-help">Se muestran las 6 provincias con más registros de {number(data.provinces)}. Todas siguen disponibles en los filtros.</p>}
    </section>
    <div className="office-dashboard-column"><section><header><h2>Actividad de impulsadores</h2><p>Visitas del período en las farmacias filtradas. {number(data.workers)} impulsadores con actividad. Selecciona uno para consultar sus registros.</p></header>
      {data.activity.length ? <div className="office-ranking office-worker-ranking">{data.activity.map(worker => <button disabled={!actorFilterAvailable} key={worker.id} aria-pressed={filters.actor===worker.id} title={`${worker.name}: ${number(worker.visits)} visitas en ${number(worker.pharmacies)} farmacias. Filtrar impulsador.`} onClick={() => choose({ ...filters, actor: worker.id })}><span>{worker.name}<small>{number(worker.pharmacies)} farmacias visitadas</small></span><strong>{number(worker.visits)} <small>visitas</small></strong><i style={{ width: `${worker.visits / visitsMax * 100}%` }} aria-hidden="true" /></button>)}</div> : <p>No hay visitas en este período.</p>}
      {data.activity_has_more && <p className="office-help">Se muestran los 12 impulsadores con más visitas. Usa el filtro para consultar cualquiera.</p>}
    </section>
    <section><header><h2>Ubicación de los registros</h2><p>{number(data.located)} farmacias con coordenadas y {number(data.without_location)} sin coordenadas.</p></header>
      <div className="office-location-share" role="img" aria-label={`${number(data.located)} de ${number(data.pharmacies)} farmacias con coordenadas`}><span style={{ width: `${data.pharmacies ? data.located / data.pharmacies * 100 : 0}%` }} /></div>
      <dl className="office-location-counts"><div><dt>Con coordenadas</dt><dd>{number(data.located)}</dd></div><div><dt>Sin coordenadas</dt><dd>{number(data.without_location)}</dd></div></dl>
      <p className="office-help">Cobertura declarada por el equipo. Sin un censo de farmacias no se calcula un porcentaje de cobertura nacional.</p>
    </section>
    </div>
  </div>
}
