import type {Cursor,Filters,OfficeRepository,Page,PharmacyRow} from './types'
/** Preserve access to unlocated matches separately, after a complete filtered read. */
export async function unlocatedPharmacies(repo:OfficeRepository,filters:Filters,expected:number,signal:AbortSignal):Promise<Page<PharmacyRow>>{
 const items:PharmacyRow[]=[],ids=new Set<string>(),cursors=new Set<string>();let cursor:Cursor|null=null
 for(;;){
  signal.throwIfAborted();const page=await repo.pharmacies(filters,cursor,null,signal);signal.throwIfAborted()
  for(const row of page.items){if(ids.has(row.id))throw Error('El conjunto cambió. Reintenta la consulta.');ids.add(row.id);if(row.latitude===null)items.push(row)}
  if(!page.has_more)break
  const key=JSON.stringify(page.cursor);if(!page.cursor||!page.items.length||cursors.has(key))throw Error('Paginación incompleta. Reintenta la consulta.')
  cursors.add(key);cursor=page.cursor
 }
 if(items.length!==expected)throw Error('Las coincidencias cambiaron. Actualiza para reintentar.')
 return {items,has_more:false,cursor:null}
}
