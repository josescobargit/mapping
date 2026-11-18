import type { Bounds, Cursor, MapFeature, MapResult, Page, PharmacyRow } from './types'

// Measured with Leaflet fitBounds at 320/390/768/1440: urban Quito fits at
// 9–10, Guayaquil at 10–11, national at 5–6 and the regional frame at 7.
export const INDIVIDUAL_MARKERS_ZOOM = 9
export const individualMarkersAt = (zoom:number) => zoom >= INDIVIDUAL_MARKERS_ZOOM

/** Read the entire authorized viewport, never turn aggregate centroids into shops.
 * No partial set is returned on paging failure, cancellation or concurrent drift.
 */
export async function individualMap(
 readPage:(cursor:Cursor|null)=>Promise<Page<PharmacyRow>>, bounds:Bounds,
 zoom:number, expectedTotal:number, signal?:AbortSignal,
):Promise<MapResult> {
 const features:MapFeature[]=[],ids=new Set<string>(),cursors=new Set<string>()
 let cursor:Cursor|null=null
 for(;;){
  signal?.throwIfAborted()
  const page=await readPage(cursor)
  signal?.throwIfAborted()
  for(const row of page.items){
   const {latitude,longitude}=row
   if(!row.id||ids.has(row.id)||latitude===null||longitude===null||!Number.isFinite(latitude)||!Number.isFinite(longitude)||latitude<bounds.south||latitude>bounds.north||longitude<bounds.west||longitude>bounds.east)throw Error('Conjunto de farmacias inconsistente. Actualiza el mapa.')
   ids.add(row.id)
   const states={disponible:0,agotado:0,no_comercializa:0,sin_informacion:0}
   if(row.status!=='general')states[row.status]=1
   features.push({key:row.id,id:row.id,name:row.name,count:1,latitude,longitude,status:row.status,verified_at:row.verified_at,verified_product:row.verified_product,states,bounds:{west:longitude,east:longitude,south:latitude,north:latitude}})
  }
  if(!page.has_more)break
  const signature=JSON.stringify(page.cursor)
  if(!page.items.length||!page.cursor||cursors.has(signature)||features.length>=expectedTotal)throw Error('La paginación cambió. Actualiza el mapa.')
  cursors.add(signature);cursor=page.cursor
 }
 if(features.length!==expectedTotal)throw Error('Los resultados cambiaron durante la consulta. Actualiza el mapa.')
 return {features,total:features.length,effective_zoom:zoom}
}
