import { labels } from './domain'
import type { Filters } from './types'
const names:Record<string,string>={search:'Búsqueda',province:'Provincia',city:'Ciudad',chain:'Cadena',actor:'Impulsador',product:'Producto',variant:'Sabor',product_id:'Presentación',availability:'Disponibilidad',from:'Desde',to:'Hasta',pharmacy:'Farmacia',visibility:'Visibilidad'}
export function activeFilterEntries(filters:Filters,display:Record<string,string>={}){
 return Object.entries(filters).filter(([key,value])=>value?.trim()&&!(key==='visibility'&&value==='all')).map(([key,value])=>({key,name:names[key]??key,value:key==='availability'?labels[value as keyof typeof labels]??value:key==='visibility'?'Con visitas en el período':display[key]||value!}))
}
export function withoutFilter(filters:Filters,key:string):Filters{
 const next={...filters};delete next[key as keyof Filters]
 if(key==='province')delete next.city
 if(key==='product'){delete next.variant;delete next.product_id;delete next.availability}
 if(key==='variant'){delete next.product_id;delete next.availability}
 if(key==='product_id')delete next.availability
 if(key==='variant'&&!next.product)delete next.availability
 if(key==='visibility')next.visibility='all'
 return next
}
