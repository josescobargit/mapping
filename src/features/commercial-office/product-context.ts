import {useEffect,useState} from 'react'
import type {Filters,OfficeRepository,ProductMatch} from './types'
export type ProductContext={mode:'neutral'|'loading'|'ready'|'ambiguous'|'empty'|'error';label:string|null;count:number|null;id?:string;presentation?:string}
export function resolveProductContext(match:ProductMatch):ProductContext{
 if(!Number.isSafeInteger(match.count)||match.count<0)return {mode:'error',label:null,count:null}
 return {mode:match.count===0?'empty':match.count===1&&match.label?'ready':match.count>1?'ambiguous':'error',label:match.count===1?match.label:null,count:match.count,...(match.count===1?{id:match.id,presentation:match.presentation}:{})}
}
export function contextMessage(context:ProductContext){
 switch(context.mode){
  case 'ready':return `Disponibilidad de ${context.label}. Última revisión conocida por farmacia.`
  case 'neutral':return 'Vista general neutral. Elige un producto para ver su disponibilidad.'
  case 'loading':return 'Verificando producto y presentación…'
  case 'ambiguous':return 'Hay varias variantes o presentaciones. Elige sabor y presentación para ver sus estados.'
  case 'empty':return 'No hay una variante del catálogo que coincida con estos filtros. Prueba otro producto o sabor.'
  case 'error':return 'No se pudo verificar la variante. El mapa permanece neutral; pulsa Actualizar datos para reintentar.'
 }
}
export function useProductContext(repo:OfficeRepository,filters:Filters,enabled=true,revision=0,denied?:(e:unknown)=>void):ProductContext{
 const product=filters.product??'',variant=filters.variant??'',product_id=filters.product_id??'',key=JSON.stringify([product,variant,product_id,revision])
 const [result,setResult]=useState<{key:string;context:ProductContext}|null>(null)
 useEffect(()=>{
  if(!enabled||(!product&&!variant&&!product_id))return
  const abort=new AbortController()
  const request=repo.productMatch?repo.productMatch({product,variant,product_id},abort.signal):Promise.reject(Error('Contexto no disponible'))
  request.then(match=>{if(!abort.signal.aborted)setResult({key,context:resolveProductContext(match)})}).catch(error=>{if(!abort.signal.aborted){denied?.(error);setResult({key,context:{mode:'error',label:null,count:null}})}})
  return()=>abort.abort()
 },[repo,product,variant,product_id,key,enabled,denied])
 if(!enabled||(!product&&!variant&&!product_id))return {mode:'neutral',label:null,count:null}
 return result?.key===key?result.context:{mode:'loading',label:null,count:null}
}
