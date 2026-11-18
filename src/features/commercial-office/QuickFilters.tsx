import { FilterSelect } from './FilterSelect'
import { labels, stateOrder } from './domain'
import type { Choice, Filters, OfficeRepository, OptionKind } from './types'
type Props={filters:Filters;display:Record<string,string>;repo:OfficeRepository;apply:(next:Filters,display:Record<string,string>)=>void;denied:(e:unknown)=>void}
export function QuickFilters({filters,display,repo,apply,denied}:Props){
 function choose(kind:OptionKind,choice:Choice){const next={...filters,[kind]:choice.value},names={...display,[kind]:choice.label};if(kind==='product'){delete next.variant;delete next.availability;delete names.variant}apply(next,names)}
 return <section className="operations-quick" aria-label="Filtros rápidos">
  <FilterSelect label="Ciudad" kind="city" scope={filters.province} value={filters.city??''} display={display.city} repo={repo} change={choice=>choose('city',choice)} denied={denied}/>
  <div className="quick-secondary"><FilterSelect label="Cadena" kind="chain" value={filters.chain??''} display={display.chain} repo={repo} change={choice=>choose('chain',choice)} denied={denied}/></div>
  <FilterSelect label="Producto" kind="product" value={filters.product??''} display={display.product} repo={repo} change={choice=>choose('product',choice)} denied={denied}/>
  <label className="quick-secondary">Disponibilidad rápida<select value={filters.availability??''} disabled={!filters.product&&!filters.variant} title={!filters.product&&!filters.variant?'Elige producto o sabor para consultar su disponibilidad':undefined} onChange={e=>apply({...filters,availability:e.target.value},display)}><option value="">{filters.product||filters.variant?'Todos los estados':'Elige producto o sabor'}</option>{stateOrder.map(state=><option key={state} value={state}>{labels[state]}</option>)}</select></label>
 </section>
}
