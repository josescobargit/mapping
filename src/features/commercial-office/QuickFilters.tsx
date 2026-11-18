import { FilterSelect } from './FilterSelect'
import { labels, stateOrder } from './domain'
import type { Choice, Filters, OfficeRepository, OptionKind } from './types'
import {contextMessage} from './product-context'
import type {ProductContext} from './product-context'
type Props={filters:Filters;display:Record<string,string>;repo:OfficeRepository;context:ProductContext;apply:(next:Filters,display:Record<string,string>)=>void;denied:(e:unknown)=>void}
export function QuickFilters({filters,display,repo,context,apply,denied}:Props){
 function choose(kind:OptionKind,choice:Choice){
  const next={...filters},names={...display}
  if(kind==='presentation'){
   next.product_id=choice.value;names.product_id=choice.label
   if(choice.value&&choice.variant!==undefined){next.variant=choice.variant;names.variant=choice.variant||'Sin sabor declarado'}
   delete next.availability
  }else{
   next[kind]=choice.value;names[kind]=choice.label
   if(kind==='product'){delete next.variant;delete names.variant}
   if(kind==='product'||kind==='variant'){delete next.product_id;delete names.product_id;delete next.availability}
  }
  apply(next,names)
 }
 return <section className="operations-quick" aria-label="Filtros rápidos">
  <div className="quick-territory"><FilterSelect label="Ciudad" kind="city" scope={filters.province} value={filters.city??''} display={display.city} repo={repo} change={choice=>choose('city',choice)} denied={denied}/></div>
  <div className="quick-territory"><FilterSelect label="Cadena" kind="chain" value={filters.chain??''} display={display.chain} repo={repo} change={choice=>choose('chain',choice)} denied={denied}/></div>
  <div className="quick-product"><FilterSelect label="Producto" kind="product" value={filters.product??''} display={display.product} repo={repo} change={choice=>choose('product',choice)} denied={denied}/></div>
  {(filters.product||filters.variant)&&<div className="quick-flavor"><FilterSelect label="Sabor" kind="variant" scope={filters.product} value={filters.variant??''} display={display.variant} repo={repo} change={choice=>choose('variant',choice)} denied={denied}/></div>}
  {filters.product&&<div className="quick-presentation"><FilterSelect label="Presentación" kind="presentation" scope={JSON.stringify({product:filters.product,variant:filters.variant})} value={filters.product_id??context.id??''} display={display.product_id??(context.presentation||'Sin presentación declarada')} repo={repo} change={choice=>choose('presentation',choice)} denied={denied}/></div>}
  <label className="quick-availability">Estado<select aria-label="Disponibilidad rápida" value={filters.availability??''} disabled={context.mode!=='ready'} title={context.mode!=='ready'?'Elige una variante para consultar su disponibilidad':undefined} onChange={e=>apply({...filters,availability:e.target.value},display)}><option value="">{context.mode==='ready'?'Todos los estados':'Elige producto'}</option>{stateOrder.map(state=><option key={state} value={state}>{labels[state]}</option>)}</select></label>
  <p className={'quick-product-context'+(['neutral','ready'].includes(context.mode)?' quick-context-quiet':'')} role="status">{contextMessage(context)}</p>
 </section>
}
