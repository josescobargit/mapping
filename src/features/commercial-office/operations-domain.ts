import type { Bounds, Filters } from './types'
export function masterBounds(latitude: number | null, longitude: number | null): Bounds | null {
 if(latitude===null||longitude===null||!Number.isFinite(latitude)||!Number.isFinite(longitude))return null
 return {west:longitude-.0002,east:longitude+.0002,south:latitude-.0002,north:latitude+.0002}
}
export function quickPeriod(days:number|null,now=new Date()):Pick<Filters,'from'|'to'> {
 if(days===null)return {}
 const date=new Date(now.getTime()-5*3600000).toISOString().slice(0,10)
 return {from:new Date(Date.parse(date+'T12:00:00Z')-(days-1)*86400000).toISOString().slice(0,10),to:date}
}
export function mapFilters(filters:Filters):Filters{return {...filters,visibility:filters.visibility??'all'}}
