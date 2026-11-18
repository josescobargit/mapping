import {useEffect,useState} from 'react'
import type {Filters,OfficeRepository,ProductMatch} from './types'
export type ProductContext={mode:'neutral'|'loading'|'ready'|'ambiguous'|'empty'|'error';label:string|null;count:number|null}
export function resolveProductContext(match:ProductMatch):ProductContext{
 if(!Number.isSafeInteger(match.count)||match.count<0)return {mode:'error',label:null,count:null}
 return {mode:match.count===0?'empty':match.count===1&&match.label?'ready':match.count>1?'ambiguous':'error',label:match.count===1?match.label:null,count:match.count}
}
export function contextMessage(context:ProductContext){
 switch(context.mode){
  case 'ready':return `Disponibilidad de ${context.label}. Última revisión conocida por farmacia.`
  case 'neutral':return 'Vista general neutral. Elige un producto para ver su disponibilidad.'
  case 'loading':return 'Verificando producto y presentación…'
  case 'ambiguous':return 'Hay varias variantes o presentaciones. Elige un sabor para precisar el producto. Si aún coinciden varias presentaciones, el mapa conserva sus colores neutrales.'
  case 'empty':return 'No hay una variante del catálogo que coincida con estos filtros. Prueba otro producto o sabor.'
  case 'error':return 'No se pudo verificar la variante. El mapa permanece neutral; pulsa Actualizar datos para reintentar.'
 }
}
export function useProductContext(repo:OfficeRepository,filters:Filters,enabled=true,revision=0,denied?:(e:unknown)=>void):ProductContext{
 const product=filters.product??'',variant=filters.variant??'',key=JSON.stringify([product,variant,revision])
 const [result,setResult]=useState<{key:string;context:ProductContext}|null>(null)
 useEffect(()=>{
  if(!enabled||(!product&&!variant))return
  const abort=new AbortController()
  const request=repo.productMatch?repo.productMatch({product,variant},abort.signal):Promise.reject(Error('Contexto no disponible'))
  request.then(match=>{if(!abort.signal.aborted)setResult({key,context:resolveProductContext(match)})}).catch(error=>{if(!abort.signal.aborted){denied?.(error);setResult({key,context:{mode:'error',label:null,count:null}})}})
  return()=>abort.abort()
 },[repo,product,variant,key,enabled,denied])
 if(!enabled||(!product&&!variant))return {mode:'neutral',label:null,count:null}
 return result?.key===key?result.context:{mode:'loading',label:null,count:null}
}
