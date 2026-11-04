import type{SupabaseClient}from'@supabase/supabase-js'
import type{Dashboard,DashboardRepository,Options}from'./types'
export function createDashboardRepository(client:SupabaseClient):DashboardRepository{
 async function rpc<T>(name:string,args:Record<string,unknown>):Promise<T>{const{data,error}=await client.rpc(name,args);if(error){if(error.code==='42501')throw Error('Sin autorización para consultar este ámbito.');if(['22023','22P02','22007','22008'].includes(error.code))throw Error('Revisa las fechas y filtros: rango máximo de 93 días.');throw Error('No se pudieron consultar los indicadores. Reintenta; no se muestran datos demo.')}return data as T}
 return{visits:(filters,page)=>rpc('m08_map_visits',{filters,page}),load:(filters,alert_page,map_page,missing_page)=>rpc<Dashboard>('m06_dashboard',{filters,alert_page,map_page,missing_page}),options:(from_date,to_date)=>rpc<Options>('m06_options',{from_date,to_date})}
}
