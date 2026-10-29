import { useCallback } from 'react'
import { useQuery } from '../stores/useQuery'
import type { LocalStore } from './types'
import { pendingWork } from './types'

export function LocalWorkStatus({owner,store}:{owner:string|null;store:LocalStore}) {
  const query=useQuery(useCallback(async()=>{
    if(!owner)return null
    const [drafts,operations]=await Promise.all([store.drafts(owner),store.operations(owner)])
    return {drafts:drafts.length,...pendingWork(operations)}
  },[owner,store]))
  return <aside className="m07-local-status" aria-label="Trabajo local de esta cuenta">
    {query.loading||!owner?<p role="status">Comprobando pendientes guardados en este navegador…</p>:query.error?<p role="alert">No se pudieron leer los pendientes locales. No se ha confirmado su ausencia. {query.error}</p>:query.data&&<p>{query.data.drafts} borradores guardados · {query.data.pending} operaciones sin confirmar{query.data.attention>0?` · ${query.data.attention} requieren atención`:''}. Nada se envía automáticamente.</p>}
    <a className="button" href="#/field/offline">Revisar borradores y sincronización</a>
  </aside>
}
