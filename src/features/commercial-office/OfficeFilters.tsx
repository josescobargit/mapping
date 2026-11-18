import {useId,useRef,useState} from 'react'
import type {ReactNode} from 'react'
import {FilterSelect} from './FilterSelect'
import {activeFilterEntries} from './filter-presentation'
import {filterChoice} from './filter-choice'
import {actorFilterAvailable} from './filter-capabilities'
import {cleanFilters,filterProblem,labels,stateOrder} from './domain'
import {quickPeriod} from './operations-domain'
import {useProductContext} from './product-context'
import type {Choice,Filters,OfficeRepository,OptionKind} from './types'

type Props={children?:ReactNode;drawer?:boolean;exactVariant?:boolean;compactCount?:boolean;summaryLabel?:string;filters:Filters;displayLabels?:Record<string,string>;repo:OfficeRepository;apply:(filters:Filters,display:Record<string,string>)=>void;denied:(error:unknown)=>void}
export function OfficeFilters({children,drawer=false,exactVariant=false,compactCount=false,summaryLabel='Filtrar farmacias',filters,displayLabels={},repo,apply,denied}:Props){
 const [draft,setDraft]=useState(filters),[display,setDisplay]=useState(displayLabels),[error,setError]=useState(''),[revision,setRevision]=useState(0)
 const details=useRef<HTMLDetailsElement>(null),dialog=useRef<HTMLDialogElement>(null),since=useRef<HTMLInputElement>(null),id=useId()
 const context=useProductContext(repo,draft,exactVariant,revision,denied)
 function choose(kind:OptionKind,choice:Choice){const next=filterChoice(draft,display,kind,choice);setDraft(next.filters);setDisplay(next.display)}
 function close(){dialog.current?.close();if(details.current)details.current.open=false}
 function submit(value:Filters){
  if(exactVariant&&value.availability&&context.mode!=='ready'){setError('Elige una presentación inequívoca antes de filtrar disponibilidad.');return}
  const problem=filterProblem(value);if(problem){setError(problem);return}
  const next=exactVariant&&context.mode==='ready'&&context.id?{...value,product_id:context.id}:value
  const names=context.mode==='ready'&&context.id?{...display,product_id:context.presentation||'Sin presentación declarada'}:display
  setError('');apply(cleanFilters(next),names);close()
 }
 const period=!draft.from&&!draft.to?'all':JSON.stringify(quickPeriod(1))===JSON.stringify({from:draft.from,to:draft.to})?'1':JSON.stringify(quickPeriod(7))===JSON.stringify({from:draft.from,to:draft.to})?'7':'custom'
 const form=<form onSubmit={event=>{event.preventDefault();submit(draft)}}>
  {drawer&&<header className="office-filter-heading"><h2 id={id}>Filtros del mapa</h2><button type="button" aria-label="Cerrar filtros" onClick={close}>Cerrar</button></header>}
  <div className="office-filter-content">
   <div className="office-filter-grid">
    {([['province','Provincia'],['city','Ciudad'],['chain','Cadena'],['actor','Impulsador'],['product','Producto'],['variant','Sabor']] as const).map(([kind,label])=><FilterSelect key={kind} inline={drawer} disabled={kind==='actor'&&!actorFilterAvailable} disabledReason={kind==='actor'&&!actorFilterAvailable?'Este filtro está pendiente de una corrección. Puedes usar los demás.':undefined} kind={kind} label={label} value={draft[kind]??''} display={display[kind]} repo={repo} scope={kind==='city'?draft.province:kind==='variant'?draft.product:''} change={choice=>choose(kind,choice)} denied={denied}/>)}
    {exactVariant&&<FilterSelect inline={drawer} label="Presentación" kind="presentation" disabled={!draft.product} value={draft.product_id??context.id??''} display={draft.product_id?display.product_id??context.presentation:context.presentation||'Sin presentación declarada'} scope={JSON.stringify({product:draft.product,variant:draft.variant})} repo={repo} change={choice=>choose('presentation',choice)} denied={denied}/>}
    <label>Farmacia<input value={draft.pharmacy??''} maxLength={160} autoComplete="off" onChange={event=>setDraft({...draft,pharmacy:event.target.value})} placeholder="Nombre o parte del nombre"/></label>
    <label>Disponibilidad<select value={draft.availability??''} disabled={exactVariant?context.mode!=='ready':!draft.product&&!draft.variant} onChange={event=>setDraft({...draft,availability:event.target.value})}><option value="">Todas</option>{stateOrder.map(state=><option key={state} value={state}>{labels[state]}</option>)}</select></label>
    <label>Desde<input ref={since} type="date" value={draft.from??''} max={draft.to||undefined} onChange={event=>setDraft({...draft,from:event.target.value})}/></label>
    <label>Hasta<input type="date" value={draft.to??''} min={draft.from||undefined} onChange={event=>setDraft({...draft,to:event.target.value})}/></label>
   </div>
   {drawer?<><label className="operations-period">Período<select aria-label="Período de actividad" value={period} onChange={event=>{if(event.target.value==='custom'){since.current?.focus();return}const next={...draft};delete next.from;delete next.to;setDraft({...next,...quickPeriod(event.target.value==='all'?null:Number(event.target.value))})}}><option value="all">Todo</option><option value="1">Hoy</option><option value="7">Últimos 7 días</option><option value="custom">Fechas personalizadas</option></select></label><label className="office-filter-visibility"><input type="checkbox" checked={draft.visibility==='activity'} onChange={event=>setDraft({...draft,visibility:event.target.checked?'activity':'all'})}/>Solo farmacias con visitas en el período</label></>:children}
   <p className="office-help">Fechas de actividad: Ecuador continental (UTC−5). La disponibilidad conserva la última revisión conocida hasta el fin, incluso si ocurrió antes del inicio.</p>
   {context.mode==='error'&&<p role="alert">No se pudo verificar la presentación. Los filtros se conservan. <button type="button" onClick={()=>setRevision(value=>value+1)}>Reintentar presentación</button></p>}
   {error&&<p role="alert">{error}</p>}
  </div>
  <div className="office-filter-actions"><button className="office-primary" type="submit" disabled={!!(exactVariant&&draft.availability&&context.mode==='loading')} aria-busy={context.mode==='loading'}>Aplicar filtros</button><button type="button" onClick={()=>{setDraft({});setDisplay({});setError('');apply({},{});close()}}>Limpiar filtros</button></div>
 </form>
 return <details className={'office-filters'+(drawer?' office-filters-drawer':'')} ref={details} onToggle={event=>{if(event.target!==event.currentTarget)return;if(details.current?.open){setDraft({...filters});setDisplay({...displayLabels});setError('');setRevision(value=>value+1);if(drawer&&!dialog.current?.open)dialog.current?.showModal()}else if(dialog.current?.open)dialog.current.close()}}>
  <summary aria-label={activeFilterEntries(filters).length?`${summaryLabel}, ${activeFilterEntries(filters).length} filtros activos`:summaryLabel}>{summaryLabel}{activeFilterEntries(filters).length>0&&<span>{compactCount?`(${activeFilterEntries(filters).length})`:`${activeFilterEntries(filters).length} filtros activos`}</span>}</summary>
  {drawer?<dialog className="office-filter-dialog" ref={dialog} aria-labelledby={id} onClose={()=>{if(details.current)details.current.open=false;details.current?.querySelector<HTMLElement>('summary')?.focus()}}>{form}</dialog>:form}
 </details>
}
