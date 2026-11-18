import { useEffect, useRef, useState } from 'react'
import { expandedBounds, number } from './domain'
import { OfficeSkeleton } from './OfficeSkeleton'
import { insideFeature } from './map-layout'
import type { DisplayFeature } from './map-layout'
import type { Filters, OfficeRepository, Page, PharmacyRow } from './types'
import { CoincidentPharmacies } from './CoincidentPharmacies'

type Props = { feature: DisplayFeature; repo: OfficeRepository; filters: Filters; select: (id:string)=>void; close:()=>void; zoom:()=>void; canZoom:boolean; denied:(error:unknown)=>void }
/** Paged exploration preserves UUIDs, including independent shops at the same GPS. */
export function ClusterExplorer({feature,repo,filters,select,close,zoom,canZoom,denied}:Props) {
 return feature.overlapping?<CoincidentPharmacies key={feature.key} feature={feature} select={select} close={close}/>:<GroupedPharmacies feature={feature} repo={repo} filters={filters} select={select} close={close} zoom={zoom} canZoom={canZoom} denied={denied}/>
}
function GroupedPharmacies({feature,repo,filters,select,close,zoom,canZoom,denied}:Props) {
 const [data,setData]=useState<Page<PharmacyRow>|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(true),[retry,setRetry]=useState(0)
 const heading=useRef<HTMLHeadingElement>(null),controller=useRef<AbortController|null>(null)
 useEffect(()=>{
  const abort=new AbortController();controller.current=abort;heading.current?.focus({preventScroll:true});const frame=requestAnimationFrame(()=>{if(window.matchMedia('(max-width: 600px)').matches)heading.current?.scrollIntoView({block:'nearest',behavior:'instant'})})
  queueMicrotask(()=>{if(!abort.signal.aborted){setBusy(true);setError('');setData(null)}})
  repo.pharmacies(filters,null,expandedBounds(feature.bounds),abort.signal).then(page=>{if(!abort.signal.aborted)setData({...page,items:page.items.filter(row=>insideFeature(row.latitude,row.longitude,feature))})}).catch(e=>{if(!abort.signal.aborted){denied(e);setError('No se pudieron consultar las farmacias de esta zona.')}}).finally(()=>{if(!abort.signal.aborted)setBusy(false)})
  return()=>{abort.abort();cancelAnimationFrame(frame)}
 },[feature,repo,filters,denied,retry])
 async function more(){if(!data?.has_more||busy)return;const abort=controller.current;setBusy(true);setError('');try{const page=await repo.pharmacies(filters,data.cursor,expandedBounds(feature.bounds),abort?.signal);if(!abort?.signal.aborted)setData({...page,items:[...data.items,...page.items.filter(row=>insideFeature(row.latitude,row.longitude,feature))]})}catch(e){if(!abort?.signal.aborted){denied(e);setError('No se pudieron cargar más farmacias. Las anteriores se conservan.')}}finally{if(!abort?.signal.aborted)setBusy(false)}}
 return <section className="office-cluster-explorer" aria-label="Explorar agrupación" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close()}}}>
  <header><div><h3 ref={heading} tabIndex={-1}>{number(feature.count)} farmacias únicas</h3><p>Agrupadas en esta zona</p></div><button onClick={close} aria-label="Cerrar agrupación">Cerrar</button></header>
  <p className="office-help">Cada establecimiento conserva su identidad, incluso si comparte coordenadas.</p>
  {canZoom&&<button className="office-cluster-zoom" onClick={zoom}>Acercar al grupo</button>}
  {!data&&!error&&<OfficeSkeleton label="Consultando farmacias de la agrupación…" rows={2}/>}
  {error&&<div role="alert"><p>{error}</p><button onClick={()=>data?void more():setRetry(n=>n+1)}>Reintentar agrupación</button></div>}
  <div className="office-cluster-list" aria-busy={busy}>{data?.items.map(row=><button key={row.id} data-cluster-pharmacy-id={row.id} onClick={()=>select(row.id)}><strong>{row.name}</strong><span>{row.city} · {row.chain_label}</span><span>{row.address||'Sin dirección registrada'}</span></button>)}</div>
  {data?.items.length===0&&data.has_more&&<p>Continúa para ver las farmacias de la agrupación.</p>}
  {data?.items.length===0&&!data.has_more&&<p>No hay farmacias con estos filtros en la zona. Cierra el grupo y actualiza el mapa.</p>}
  {data?.has_more&&<button disabled={busy} onClick={()=>void more()}>{busy?'Consultando…':'Cargar más de esta zona'}</button>}
 </section>
}
