import type { SupabaseClient } from '@supabase/supabase-js'
import { CommercialError, createCommercialRepository } from '../commercial/repository'
import {actorFilterAvailable} from './filter-capabilities'
import { cleanFilters, filterProblem } from './domain'
import { individualMap, individualMarkersAt } from './individual-map'
import type { OfficeRepository, Filters, Page, MapResult, Overview, PharmacyDetail, Options } from './types'
export class OfficeError extends Error {
  constructor(message: string, readonly denied = false) { super(message) }
}
export function createOfficeRepository(client: SupabaseClient): OfficeRepository {
  async function rpc<T>(name: string, input: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
    const request = client.rpc(name, input)
    const { data, error } = await (signal ? request.abortSignal(signal) : request)
    if (signal?.aborted) throw new DOMException('Consulta cancelada', 'AbortError')
    if (error) {
      if (['42501', 'PGRST301', 'PGRST302'].includes(error.code)) throw new OfficeError('Tu sesión no autoriza esta consulta. Vuelve a verificar el acceso.', true)
      if (error.code === 'P0002') throw new OfficeError('La farmacia no está disponible. Actualiza el listado.')
      throw new OfficeError('No se pudo consultar el servidor. Conservamos los filtros; vuelve a intentar.')
    }
    if (!data || typeof data !== 'object') throw new OfficeError('El servidor devolvió una respuesta incompleta. Vuelve a intentar.')
    return data as T
  }
  function filters(value: Filters) { if(value.actor&&!actorFilterAvailable)throw new OfficeError('El filtro de impulsador no está disponible por ahora. Los demás filtros siguen disponibles.');const problem = filterProblem(value); if (problem) throw new OfficeError(problem); return cleanFilters(value) }
  function page<T>(value: Page<T>): Page<T> { if (!Array.isArray(value.items) || typeof value.has_more !== 'boolean') throw new OfficeError('Página incompleta. Vuelve a intentar.'); return value }
  return {
    async productMatch(f,signal){
      // Existing SELECT grant/RLS includes inactive historical catalogue rows
      // for office roles. Exact count is server-side, independent of the limit.
      let request=client.from('commercial_products').select('id,name,variant,presentation',{count:'exact'}).limit(1)
      if(f.product)request=request.eq('name',f.product)
      if(f.variant)request=request.eq('variant',f.variant)
      if(f.product_id)request=request.eq('id',f.product_id)
      const {data,error,count}=await (signal?request.abortSignal(signal):request)
      if(signal?.aborted)throw new DOMException('Consulta cancelada','AbortError')
      if(error||count===null)throw new OfficeError('No se pudo verificar la variante. Actualiza los datos.',error?.code==='42501')
      const item=data?.[0]
      return {count,label:count===1&&item?[item.name,item.variant,item.presentation].filter(Boolean).join(' · '):null,...(count===1&&item?{id:item.id,presentation:item.presentation}:{})}
    },
    async overview(f, signal) { const value = await rpc<Overview>('commercial_office_overview', { filters: filters(f) }, signal); if (!Number.isFinite(value.pharmacies) || !Array.isArray(value.activity) || !value.product_states) throw new OfficeError('Indicadores incompletos. Vuelve a intentar.'); return value },
    async pharmacies(f, cursor = null, bounds = null, signal) { return page(await rpc('commercial_office_pharmacies', { filters: filters(f), cursor, bounds, page_size: 20 }, signal)) },
    async map(f, bounds, zoom, signal) {
      const query=filters(f),value=await rpc<MapResult>('commercial_office_map',{filters:query,bounds,zoom},signal)
      if(!Array.isArray(value.features)||!Number.isFinite(value.total))throw new OfficeError('Puntos incompletos. Vuelve a intentar.')
      if(!individualMarkersAt(zoom))return value
      return individualMap(async cursor=>page(await rpc('commercial_office_pharmacies',{filters:query,bounds,cursor,page_size:100},signal)),bounds,zoom,value.total,signal)
    },
    detail(id, asOf, offset = 0, signal) { return rpc<PharmacyDetail>('commercial_office_detail', { pharmacy_id: id, as_of: asOf || null, product_offset: offset }, signal) },
    async history(id, cursor = null, signal) { return page(await rpc('commercial_office_history', { pharmacy_id: id, cursor, page_size: 20 }, signal)) },
    async options(kind, search = '', scope = '', after = '', signal) {
      if(kind==='presentation'){
        const context=JSON.parse(scope||'{}') as Filters
        if(!context.product)return {items:[],has_more:false,cursor:null}
        let request=client.from('commercial_products').select('id,name,variant,presentation,active').eq('name',context.product).order('id').limit(41)
        if(context.variant)request=request.eq('variant',context.variant)
        if(after)request=request.gt('id',after)
        // Search is literal and cannot alter the PostgREST filter grammar.
        if(search)request=request.ilike('presentation','%'+search.replace(/[\\%_]/g,'\\$&')+'%')
        const {data,error}=await (signal?request.abortSignal(signal):request)
        if(signal?.aborted)throw new DOMException('Consulta cancelada','AbortError')
        if(error||!data)throw new OfficeError('No se pudieron consultar las presentaciones.',error?.code==='42501')
        const rows=data.slice(0,40)
        return {items:rows.map(p=>({value:p.id,label:[!context.variant&&p.variant,p.presentation||'Sin presentación declarada',!p.active&&'Catálogo inactivo'].filter(Boolean).join(' · '),variant:p.variant,presentation:p.presentation})),has_more:data.length>40,cursor:rows.at(-1)?.id??null}
      }
      const value = await rpc<Options>('commercial_office_options', { kind, search, scope, after, page_size: 40 }, signal); if (!Array.isArray(value.items)) throw new OfficeError('Opciones incompletas. Vuelve a intentar.'); return value
    },
    async recent(f, cursor = null, signal) { return page(await rpc('commercial_office_recent', { filters: filters(f), cursor, page_size: 10 }, signal)) },
    async newPharmacies(f, cursor = null, signal) { return page(await rpc('commercial_office_new_pharmacies', { filters: filters(f), cursor, page_size: 5 }, signal)) },
    visit(id, signal) { return rpc('commercial_office_visit', { visit_id: id }, signal) },
    async photoUrl(id) {
      try { return await createCommercialRepository(client).photoUrl(id) }
      catch (error) { if (error instanceof CommercialError && error.code === 'access') throw new OfficeError('La sesión no autoriza esta fotografía.', true); throw error }
    },
  }
}
