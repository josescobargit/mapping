import { FilterSelect } from './FilterSelect'
import { labels, stateOrder } from './domain'
import type { Choice, Filters, OfficeRepository, OptionKind } from './types'
import {contextMessage} from './product-context'
import type {ProductContext} from './product-context'
type Props={filters:Filters;display:Record<string,string>;repo:OfficeRepository;context:ProductContext;apply:(next:Filters,display:Record<string,string>)=>void;denied:(e:unknown)=>void}
export function QuickFilters({filters,display,repo,context,apply,denied}:Props){
 function choose(kind:OptionKind,choice:Choice){const next={...filters,[kind]:choice.value},names={...display,[kind]:choice.label};if(kind==='product'){delete next.variant;delete names.variant}if(kind==='product'||kind==='variant')delete next.availability;apply(next,names)}
 return <section className="operations-quick" aria-label="Filtros rápidos">
  <FilterSelect label="Ciudad" kind="city" scope={filters.province} value={filters.city??''} display={display.city} repo={repo} change={choice=>choose('city',choice)} denied={denied}/>
  <div className="quick-secondary"><FilterSelect label="Cadena" kind="chain" value={filters.chain??''} display={display.chain} repo={repo} change={choice=>choose('chain',choice)} denied={denied}/></div>
  <FilterSelect label="Producto" kind="product" value={filters.product??''} display={display.product} repo={repo} change={choice=>choose('product',choice)} denied={denied}/>
  {(filters.product||filters.variant)&&<FilterSelect label="Sabor" kind="variant" scope={filters.product} value={filters.variant??''} display={display.variant} repo={repo} change={choice=>choose('variant',choice)} denied={denied}/>}
  <label className={filters.product||filters.variant?'quick-availability':'quick-secondary'}>Disponibilidad rápida<select aria-label="Disponibilidad rápida" value={filters.availability??''} disabled={context.mode!=='ready'} title={context.mode!=='ready'?'Elige una sola variante para consultar su disponibilidad':undefined} onChange={e=>apply({...filters,availability:e.target.value},display)}><option value="">{context.mode==='ready'?'Todos los estados':'Precisa el producto'}</option>{stateOrder.map(state=><option key={state} value={state}>{labels[state]}</option>)}</select></label>
  <p className="quick-product-context" role="status">{contextMessage(context)}</p>
 </section>
}
