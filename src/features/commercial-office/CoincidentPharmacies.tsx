import { useEffect, useRef, useState } from 'react'
import { dateTime, labels, number } from './domain'
import type { DisplayFeature } from './map-layout'

const shownChoices=new WeakMap<DisplayFeature,number>()

type Props={feature:DisplayFeature;select:(id:string)=>void;close:()=>void}
/** Local hit choices use the complete viewport already read from the server. */
export function CoincidentPharmacies({feature,select,close}:Props){
 const heading=useRef<HTMLHeadingElement>(null),[limit,setLimit]=useState(()=>shownChoices.get(feature)??20)
 const candidates=feature.overlapping??[]
 useEffect(()=>{heading.current?.focus({preventScroll:true})},[])
 return <section className="office-cluster-explorer office-marker-choices" aria-label="Elegir farmacia superpuesta" onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();close()}}}>
  <header><div><h3 tabIndex={-1} ref={heading}>{number(candidates.length)} farmacias en esta posición</h3><p>Elige el establecimiento exacto</p></div><button aria-label="Cerrar coincidencias" onClick={close}>Cerrar</button></header>
  <p className="office-help">Los marcadores conservan sus coordenadas originales. Cada nombre abre una farmacia distinta.</p>
  <div className="office-cluster-list">{candidates.slice(0,limit).map(row=><button key={row.id} data-cluster-pharmacy-id={row.id} data-overlap-pharmacy-id={row.id} onClick={()=>row.id&&select(row.id)}>
   <strong>{row.name}</strong><span className="office-marker-choice-state"><i className={`office-point office-point-${row.status}`} aria-hidden="true"/>{row.status==='cluster'?'':row.status==='general'?'Farmacia registrada':labels[row.status]}</span>
   {row.status!=='general'&&<span>{row.verified_at?`Última revisión: ${dateTime(row.verified_at)}`:'Sin revisión registrada'}</span>}
  </button>)}</div>
  {limit<candidates.length&&<button onClick={()=>setLimit(value=>{const next=value+20;shownChoices.set(feature,next);return next})}>Ver más coincidencias</button>}
 </section>
}
