import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Brand } from '../../components/Brand'
import { NationalMap } from './NationalMap'
import { OfficeFilters } from './OfficeFilters'
import { OfficeDashboard } from './OfficeDashboard'
import { PharmacyDetail } from './PharmacyDetail'
import { OfficeError } from './repository'
import { dateTime, number } from './domain'
import { masterBounds, mapFilters, quickPeriod } from './operations-domain'
import type { Bounds, Cursor, Filters, NewPharmacyRow, OfficeRepository, Overview, Page, PharmacyRow, RecentVisit } from './types'
import './office.css'
import './operations.css'
import { OfficeNavigation } from './OfficeNavigation'
import type { OfficeView } from './OfficeNavigation'
import { OfficeIcon } from './OfficeIcon'
import { OfficeSkeleton } from './OfficeSkeleton'
import { QuickFilters } from './QuickFilters'
import { activeFilterEntries, withoutFilter } from './filter-presentation'
import type { MapViewport } from './NationalMap'
import {useProductContext} from './product-context'
import './visual-refresh.css'
import './map-intelligence.css'

type Selection={id:string;visitId?:string}
type ReturnContext={view:OfficeView;pane:'recent'|'pharmacies';selector:string;label:string;scrollY:number;asideScroll:number;viewport:MapViewport|null}
function usePage<T>(load:(cursor:Cursor|null,signal:AbortSignal)=>Promise<Page<T>>) {
 const [data,setData]=useState<Page<T>|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const controller=useRef<AbortController|null>(null)
 useEffect(()=>{const abort=new AbortController();controller.current=abort;queueMicrotask(()=>{if(!abort.signal.aborted){setBusy(true);setData(null);setError('')}});load(null,abort.signal).then(p=>{if(!abort.signal.aborted)setData(p)}).catch(e=>{if(!abort.signal.aborted)setError(e instanceof Error?e.message:'No se pudo consultar.')}).finally(()=>{if(!abort.signal.aborted)setBusy(false)});return()=>abort.abort()},[load])
 async function more(){if(!data?.has_more||busy||!controller.current)return;const abort=controller.current;setBusy(true);setError('');try{const p=await load(data.cursor,abort.signal);if(!abort.signal.aborted)setData({...p,items:[...data.items,...p.items]})}catch(e){if(!abort.signal.aborted)setError(e instanceof Error?e.message:'No se pudo consultar.')}finally{if(!abort.signal.aborted)setBusy(false)}}
 return {data,error,busy,more}
}
export function OperationsWorkspace({repo,role,logout,accountLinks}:{repo:OfficeRepository;role:'admin'|'supervisor';logout:()=>void;accountLinks?:ReactNode}) {
 const [filters,setFilters]=useState<Filters>({visibility:'all'}),[search,setSearch]=useState(''),[revision,setRevision]=useState(0)
 const [overview,setOverview]=useState<Overview|null>(null),[overviewError,setOverviewError]=useState(''),[updated,setUpdated]=useState<string|null>(null)
 const [pane,setPane]=useState<'recent'|'pharmacies'>('recent'),[view,setView]=useState<OfficeView>('map')
 const [returnTo,setReturnTo]=useState<ReturnContext|null>(null),[restoreTo,setRestoreTo]=useState<ReturnContext|null>(null)
 const [selection,setSelection]=useState<Selection|null>(null),[focus,setFocus]=useState<Bounds|null>(null),[deniedAccess,setDenied]=useState(false)
 const [display,setDisplay]=useState<Record<string,string>>({}),[searchError,setSearchError]=useState('')
 const advanced=useRef<HTMLDivElement>(null),aside=useRef<HTMLElement>(null),mapArea=useRef<HTMLDivElement>(null)
 const refresh=useCallback(()=>setRevision(v=>v+1),[])
 const denied=useCallback((e:unknown)=>{if(e instanceof OfficeError&&e.denied){setDenied(true);setSelection(null);setOverview(null)}},[])
 useEffect(()=>{const focused=()=>{if(document.visibilityState!=='hidden')refresh()};window.addEventListener('focus',focused);window.addEventListener('online',focused);document.addEventListener('visibilitychange',focused);return()=>{window.removeEventListener('focus',focused);window.removeEventListener('online',focused);document.removeEventListener('visibilitychange',focused)}},[refresh])
 useEffect(()=>{const abort=new AbortController();queueMicrotask(()=>{if(!abort.signal.aborted){setOverviewError('');setOverview(null)}});repo.overview(filters,abort.signal).then(p=>{if(!abort.signal.aborted){setOverview(p);setUpdated(new Date().toISOString())}}).catch(e=>{if(!abort.signal.aborted){denied(e);setOverviewError('No se pudieron actualizar los indicadores.')}});return()=>abort.abort()},[repo,filters,revision,denied])
 const activeMapFilters=filters
 const currentViewport=useRef<MapViewport|null>(null)
 const [restoreViewport,setRestoreViewport]=useState<MapViewport|null>(null)
 const rememberViewport=useCallback((value:MapViewport)=>{currentViewport.current=value},[])
 const activeFilters=activeFilterEntries(filters,display)
 const productContext=useProductContext(repo,filters,true,revision,denied)
 useEffect(()=>{
  if(!filters.availability||!['ambiguous','empty','error'].includes(productContext.mode))return
  const frame=requestAnimationFrame(()=>setFilters(current=>{const next={...current};delete next.availability;return next}))
  return()=>cancelAnimationFrame(frame)
 },[filters.availability,productContext.mode])
 const loadRecent=useCallback(async(c:Cursor|null,s:AbortSignal)=>{void revision;try{return await repo.recent(filters,c,s)}catch(e){denied(e);throw e}},[repo,filters,revision,denied])
 const loadNew=useCallback(async(c:Cursor|null,s:AbortSignal)=>{void revision;try{return await repo.newPharmacies(filters,c,s)}catch(e){denied(e);throw e}},[repo,filters,revision,denied])
 const loadPharmacies=useCallback(async(c:Cursor|null,s:AbortSignal)=>{void revision;try{return await repo.pharmacies(filters,c,null,s)}catch(e){denied(e);throw e}},[repo,filters,revision,denied])
 const recent=usePage<RecentVisit>(loadRecent),newPharmacies=usePage<NewPharmacyRow>(loadNew),pharmacies=usePage<PharmacyRow>(loadPharmacies)
 function apply(next:Filters,labels:Record<string,string>=display){setRestoreTo(null);setFilters(mapFilters(next));setDisplay(labels);setSearch(next.search??'');setSelection(null);setFocus(null)}
 function reset(){apply({visibility:'all'},{});setSearchError('')}
 function applyAdvanced(next:Filters,labels:Record<string,string>){apply(next,labels);requestAnimationFrame(()=>{const trigger=advanced.current?.querySelector<HTMLElement>('summary');trigger?.scrollIntoView({block:'nearest',behavior:'instant'});trigger?.focus({preventScroll:true})})}
 function removeFilter(key:string,index:number){const next=withoutFilter(filters,key);if(key==='variant')delete next.availability;apply(next);requestAnimationFrame(()=>{const buttons=document.querySelectorAll<HTMLButtonElement>('.operations-active-filters button'),target=buttons[Math.min(index,buttons.length-1)]??advanced.current?.querySelector<HTMLElement>('summary');target?.scrollIntoView({block:'nearest',behavior:'instant'});target?.focus({preventScroll:true})})}
 function navigate(next:OfficeView){setRestoreTo(null);setSelection(null);setFocus(null);if(next==='map'&&view!=='map')setRestoreViewport(currentViewport.current);setView(next);if(next==='visits')setPane('recent');if(next==='pharmacies')setPane('pharmacies')}

 function remember(selector:string){if(!selection)setReturnTo({view,pane,selector,label:view==='visits'?'Volver a visitas':view==='pharmacies'?'Volver a farmacias':pane==='recent'?'Volver a actividad':'Volver a farmacias',scrollY:window.scrollY,asideScroll:aside.current?.scrollTop??0,viewport:currentViewport.current})}
 function open(id:string,visitId?:string,latitude:number|null=null,longitude:number|null=null,showMap=false,origin=''){remember(origin);setRestoreTo(null);setSelection({id,visitId});setFocus(masterBounds(latitude,longitude));setView('map');requestAnimationFrame(()=>{(showMap?mapArea.current:aside.current)?.scrollIntoView({block:'nearest',behavior:'instant'})})}
 function back(){setSelection(null);setFocus(null);if(returnTo){setRestoreViewport(returnTo.viewport);setView(returnTo.view);setPane(returnTo.pane);setRestoreTo(returnTo)}}
 const located=useCallback((latitude:number|null,longitude:number|null)=>setFocus(masterBounds(latitude,longitude)),[])
 const choose=useCallback((id:string)=>{if(!selection)setReturnTo({view,pane,selector:`.office-map-marker[data-pharmacy-id="${id}"]`,label:'Volver al mapa',scrollY:window.scrollY,asideScroll:aside.current?.scrollTop??0,viewport:currentViewport.current});setRestoreTo(null);setSelection({id});requestAnimationFrame(()=>aside.current?.scrollIntoView({block:'nearest',behavior:'instant'}))},[view,pane,selection])
 useEffect(()=>{
  if(!restoreTo||selection||view!==restoreTo.view)return
  let done=false,armed=false,frame1=0,frame2=0
  const scope=mapArea.current,marker=restoreTo.selector.startsWith('.office-map-marker')
  const observer=new MutationObserver(()=>{if(armed)restore(false)})
  function restore(fallback:boolean){
   if(done)return
   if(marker&&!fallback&&scope?.querySelector('[role="status"]')?.textContent?.includes('Consultando'))return
   const target=document.querySelector<HTMLElement>(restoreTo!.selector)||(marker?scope?.querySelector<HTMLElement>('[aria-label="Mapa interactivo de Ecuador"]'):null)||document.getElementById('operations-main')
   if(!target)return
   done=true;observer.disconnect();target.focus({preventScroll:true});window.scrollTo({top:restoreTo!.scrollY,behavior:'instant'});if(aside.current)aside.current.scrollTop=restoreTo!.asideScroll
  }
  if(scope)observer.observe(scope,{subtree:true,childList:true,characterData:true})
  frame1=requestAnimationFrame(()=>{frame2=requestAnimationFrame(()=>{armed=true;restore(false)})})
  const timer=window.setTimeout(()=>restore(true),5000)
  return()=>{done=true;observer.disconnect();cancelAnimationFrame(frame1);cancelAnimationFrame(frame2);clearTimeout(timer)}
 },[restoreTo,selection,view])
 const area=useCallback(()=>{setPane('pharmacies');setSelection(null);requestAnimationFrame(()=>aside.current?.scrollIntoView({block:'nearest'}))},[])
 if(deniedAccess)return <main className="entry"><Brand/><h1>Acceso comercial no autorizado</h1><p>Vuelve a ingresar para verificar tus permisos.</p><button onClick={logout}>Cerrar sesión</button></main>
 return <div className="office-shell operations-shell visual-office">
 <a className="skip-link" href="#operations-main">Saltar al contenido</a>
 <OfficeNavigation view={view} change={navigate} role={role} logout={logout} accountLinks={accountLinks}/>
 <main id="operations-main" className={`office-sheet operations-sheet operations-view-${view}`} tabIndex={-1}>
 <div className="operations-heading"><div><h1 aria-label={view==='map'?'Centro de operaciones':view==='visits'?'Visitas e historial':view==='pharmacies'?'Farmacias':'Indicadores comerciales'}>{view==='map'?<>Centro de <span>operaciones</span></>:view==='visits'?'Visitas e historial':view==='pharmacies'?'Farmacias':'Indicadores comerciales'}</h1><p>Ecuador · {role==='admin'?'Administración':'Supervisión'}</p></div><button onClick={refresh} aria-label="Actualizar datos"><OfficeIcon name="refresh"/><span>Actualizar</span></button></div>
 <div className="operations-tools"><form className="operations-search" onSubmit={e=>{e.preventDefault();if(search.trim().length===1){setSearchError('Escribe al menos dos caracteres.');return}setSearchError('');apply({...filters,search:search.trim()});setPane('pharmacies');setView('pharmacies')}}><label htmlFor="operations-search">Buscar farmacia</label><div><OfficeIcon name="search"/><input id="operations-search" type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Nombre, ciudad, dirección o cadena" maxLength={200}/><button className="office-search-submit" type="submit">Buscar</button></div></form>
 <label className="operations-period">Período<select aria-label="Período de actividad" value={!filters.from&&!filters.to?'all':JSON.stringify(quickPeriod(1))===JSON.stringify({from:filters.from,to:filters.to})?'1':JSON.stringify(quickPeriod(7))===JSON.stringify({from:filters.from,to:filters.to})?'7':'custom'} onChange={e=>{if(e.target.value==='custom'){const box=advanced.current?.querySelector('details');if(box)box.open=true;advanced.current?.querySelector<HTMLInputElement>('input[type=date]')?.focus()}else{const {from:_from,to:_to,...rest}=filters;void _from;void _to;apply({...rest,...quickPeriod(e.target.value==='all'?null:Number(e.target.value))})}}}><option value="all">Todo</option><option value="1">Hoy</option><option value="7">Últimos 7 días</option><option value="custom">Fechas personalizadas</option></select></label>
 <div className="operations-advanced" ref={advanced}><OfficeFilters exactVariant summaryLabel="Filtros" compactCount key={JSON.stringify(filters)} filters={filters} repo={repo} displayLabels={display} apply={applyAdvanced} denied={denied}> <div className="operations-scope"><label><input type="checkbox" checked={filters.visibility==='activity'} onChange={e=>apply({...filters,visibility:e.target.checked?'activity':'all'})}/>Solo farmacias con visitas en el período</label></div></OfficeFilters></div><button className="operations-reset" onClick={reset}>Limpiar filtros</button></div>
 <QuickFilters filters={filters} display={display} repo={repo} context={productContext} apply={apply} denied={denied}/>
 <div className="operations-filter-context"><p role="status">{overview?<><strong>{number(overview.pharmacies)}</strong> {overview.pharmacies===1?'farmacia':'farmacias'} en el resultado</>:overviewError?'Resultado no disponible':'Consultando resultados…'}<span> · {activeFilters.length?`${activeFilters.length} ${activeFilters.length===1?'filtro activo':'filtros activos'}`:'Sin filtros'}</span></p>{filters.visibility==='activity'&&<span>Solo con visitas en el período</span>}<button className="operations-mobile-analysis" onClick={()=>navigate('dashboard')}>Indicadores</button></div>
 {activeFilters.length>0&&<div className="operations-active-filters" aria-label="Filtros aplicados">{activeFilters.map((item,index)=><button key={item.key} aria-label={`Quitar filtro ${item.name}: ${item.value}`} onClick={()=>removeFilter(item.key,index)}><span>{item.name}: <strong>{item.value}</strong></span><OfficeIcon name="close"/></button>)}</div>}
 {searchError&&<p role="alert">{searchError}</p>}

 {overviewError&&<p role="alert">{overviewError} <button onClick={refresh}>Reintentar</button></p>}
 <dl className="operations-metrics" aria-label="Resumen comercial" aria-busy={!overview&&!overviewError}><div><dt>Farmacias únicas</dt><dd>{overview?number(overview.pharmacies):overviewError?'—':<span className="office-skeleton-value" aria-label="Cargando indicador"/>}</dd></div><div><dt>Visitas del período</dt><dd>{overview?number(overview.visits):overviewError?'—':<span className="office-skeleton-value" aria-label="Cargando indicador"/>}</dd></div><div><dt>Impulsadores</dt><dd>{overview?number(overview.workers):overviewError?'—':<span className="office-skeleton-value" aria-label="Cargando indicador"/>}</dd></div><div><dt>Variantes disponibles</dt><dd>{overview?number(overview.product_states.disponible):overviewError?'—':<span className="office-skeleton-value" aria-label="Cargando indicador"/>}</dd></div></dl>
 <div className="operations-view"><nav aria-label="Vista comercial"><button aria-current={view==='map'?'page':undefined} onClick={()=>navigate('map')} aria-label="Mapa y actividad"><span className="operations-map-label-long">Mapa y actividad</span><span className="operations-map-label-short">Mapa</span></button><button aria-current={view==='dashboard'?'page':undefined} onClick={()=>navigate('dashboard')}>Indicadores</button></nav><button className="operations-jump" onClick={()=>{setView('visits');setPane('recent');setSelection(null)}}>Últimas visitas</button><small>{overviewError?'Indicadores no disponibles':!overview?'Consultando datos…':updated?`Consulta ${dateTime(updated)}`:'Consulta actualizada'}</small></div>
 {view==='dashboard'?overview?<OfficeDashboard data={overview} filters={filters} choose={next=>{const worker=overview.activity.find(item=>item.id===next.actor);apply(next,worker?{...display,actor:worker.name}:display);setView('map')}}/>:!overviewError&&<OfficeSkeleton kind="dashboard" label="Consultando indicadores comerciales…" rows={4}/>:<div className={`operations-layout${view!=='map'?' operations-list-view':''}`}>
 <div className="operations-map" ref={mapArea}><NationalMap modernMarkers productContext={productContext} repo={repo} filters={activeMapFilters} revision={revision} focusBounds={focus} focusZoom={17} selectedId={selection?.id} restoreViewport={restoreViewport} rememberViewport={rememberViewport} select={choose} area={area} denied={denied}/><p className="operations-map-hint">{selection?'Consulta su ubicación maestra en la ficha. Los filtros y sus conteos se conservan.':filters.visibility==='activity'?'Mapa limitado a farmacias con visitas en el período.':'El período cambia la actividad; las farmacias permanecen en el mapa.'}</p></div>
 <aside className={`operations-aside${selection?' operations-detail-open':''}`} ref={aside} aria-label="Actividad y establecimientos">
 {selection?<PharmacyDetail key={selection.id+':'+(selection.visitId??'')} id={selection.id} selectedVisitId={selection.visitId} revision={revision} onLocated={located} asOf={filters.to} repo={repo} denied={denied} back={back} backLabel={returnTo?.label}/>:<>
 <nav className="operations-panel-tabs" aria-label="Panel del mapa"><button aria-current={pane==='recent'?'page':undefined} onClick={()=>setPane('recent')}>Actividad reciente</button><button aria-current={pane==='pharmacies'?'page':undefined} onClick={()=>setPane('pharmacies')}>Farmacias</button></nav>
 {pane==='recent'?<section className="operations-feed" aria-label="Últimas visitas recibidas"><h2>Últimas visitas recibidas</h2><p className="operations-help">Más recientes por recepción. El período se aplica a cuándo llegaron al servidor.</p><div className="operations-history-columns" aria-hidden="true"><span>Farmacia y actividad</span><span>Visita y recepción</span><span>Acciones</span></div>{recent.error&&<p role="alert">{recent.error}<button onClick={refresh}>Reintentar actividad</button></p>}{!recent.data&&!recent.error&&<OfficeSkeleton label="Consultando visitas recibidas…"/>}{recent.data?.items.length===0&&<div className="operations-empty"><p>No hay visitas recibidas con estos filtros.</p><button onClick={reset}>Ver todo el historial</button></div>}
 {recent.data?.items.map(v=><article className="operations-recent-row" key={v.id} data-visit-id={v.id}><h3>{v.pharmacy_name}</h3><p className="operations-row-worker">{v.worker_name} · {v.city}</p><dl><div><dt>Visita</dt><dd><time dateTime={v.recorded_at}>{dateTime(v.recorded_at)}</time></dd></div><div><dt>Recibida</dt><dd><time dateTime={v.received_at}>{dateTime(v.received_at)}</time></dd></div></dl><p>{v.activities.map(a=>a.label).join(' · ')||'Sin actividades registradas'}</p><p className="operations-photo-count"><OfficeIcon name="photo"/>{v.photos.length?`${v.photos.length} ${v.photos.length===1?'fotografía':'fotografías'}${v.photos.some(p=>p.state!=='ready')?' · con pendientes de envío':''}`:'Sin fotografías'}</p><div className="operations-row-actions"><button id={`recent-map-${v.id}`} onClick={()=>open(v.pharmacy_id,v.id,v.master_latitude,v.master_longitude,true,`#recent-map-${v.id}`)}><OfficeIcon name="map"/>Ver en mapa</button><button id={`recent-detail-${v.id}`} onClick={()=>open(v.pharmacy_id,v.id,v.master_latitude,v.master_longitude,false,`#recent-detail-${v.id}`)}>Ver detalles<OfficeIcon name="arrow"/></button></div></article>)}{recent.data?.has_more&&<button disabled={recent.busy} onClick={()=>void recent.more()}>Ver más visitas recibidas</button>}</section>:<section aria-label="Búsqueda de farmacias"><h2>Farmacias registradas</h2>{pharmacies.error&&<p role="alert">{pharmacies.error}<button onClick={refresh}>Reintentar farmacias</button></p>}{!pharmacies.data&&!pharmacies.error&&<OfficeSkeleton label="Consultando establecimientos…"/>}{pharmacies.data?.items.length===0&&<div className="operations-empty"><p>No hay farmacias que coincidan.</p><button onClick={reset}>Restablecer filtros</button></div>}{pharmacies.data?.items.map(p=><button id={`pharmacy-${p.id}`} className="operations-pharmacy-row" key={p.id} onClick={()=>open(p.id,undefined,p.latitude,p.longitude,false,`#pharmacy-${p.id}`)}><strong>{p.name}</strong><span>{p.city} · {p.chain_label}</span><span>{p.address||'Sin dirección registrada'}</span><small>{p.latitude===null?'Sin marcador; abre su ficha':`${p.visit_count} visitas del período`}</small></button>)}{pharmacies.data?.has_more&&<button disabled={pharmacies.busy} onClick={()=>void pharmacies.more()}>Cargar más farmacias</button>}</section>}
 <section className="operations-new"><h2>Farmacias recién creadas</h2><p className="operations-help">Por fecha de alta dentro del período.</p>{newPharmacies.error&&<p role="alert">{newPharmacies.error}<button onClick={refresh}>Reintentar altas</button></p>}{!newPharmacies.data&&!newPharmacies.error&&<OfficeSkeleton label="Consultando altas…" rows={2}/>}{newPharmacies.data?.items.length===0&&<p>No hay altas en este período.</p>}{newPharmacies.data?.items.map(p=><button id={`new-pharmacy-${p.id}`} className="operations-pharmacy-row" key={p.id} onClick={()=>open(p.id,undefined,p.latitude,p.longitude,false,`#new-pharmacy-${p.id}`)}><strong>{p.name}</strong><span>{p.city} · {dateTime(p.created_at)}</span>{p.latitude===null&&<small>Sin coordenadas maestras</small>}</button>)}{newPharmacies.data?.has_more&&<button disabled={newPharmacies.busy} onClick={()=>void newPharmacies.more()}>Ver más altas</button>}</section>
 </>}
 </aside></div>}
 <footer className="operations-footer">{import.meta.env.MODE==='pilot-lab'?'Vista previa aislada · Datos de ensayo':'APP MAPEO 2.0 · Consulta comercial autorizada'} · Horarios UTC−5</footer>
 </main></div>
}
