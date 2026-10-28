import{describe,it,expect,vi}from'vitest'
import{renderToStaticMarkup}from'react-dom/server'
import type{SupabaseClient}from'@supabase/supabase-js'
import{coordinateValid,layerVisible,pointStatus}from'../src/features/dashboard/types'
import type{Point,Filters}from'../src/features/dashboard/types'
import{createDashboardRepository}from'../src/features/dashboard/repository'
import{DashboardWorkspace}from'../src/features/dashboard/DashboardWorkspace'
import{AuthScreen}from'../src/features/auth/AuthScreen'
const base={id:'pdv',name:'PDV sintético',latitude:0,longitude:0,planned:0,in_progress:0,finished:0,cancelled:0,overdue:0,partial:0,implementations:0,verification_pending:0,incidents:0,incidents_total:0} as Point
const filters={from:'2026-10-27',to:'2026-10-27',city:'',zone:'',chain:'',store:'',worker:'',supervisor:'',state:'all',activity:''} as Filters
const repo={load:vi.fn(),options:vi.fn()}
describe('M06 mapa y separación operativa',()=>{
 it.each([[0,0,true],[-90,-180,true],[90,180,true],[null,0,false],[91,0,false],[0,181,false],[NaN,0,false],[0,Infinity,false],['0',0,false]])('valida ubicación %s/%s', (lat,lng,valid)=>{expect(coordinateValid(lat,lng)).toBe(valid)})
 it('las capas no hacen aparecer actividad inexistente',()=>{expect(layerVisible(base,{visits:true,implementations:true,incidents:true})).toBe(true);expect(layerVisible({...base,implementations:1},{visits:false,implementations:true,incidents:false})).toBe(true);expect(layerVisible({...base,finished:1},{visits:false,implementations:true,incidents:false})).toBe(false)})
 it('planificación nunca declara presencia confirmada',()=>{expect(pointStatus({...base,planned:1})).toBe('Visita programada');expect(pointStatus({...base,finished:1,partial:1})).toBe('Implementación parcial')})
 it('campo conserva jornada sin controles generales de mapa o de equipo',()=>{const html=renderToStaticMarkup(<DashboardWorkspace repo={repo} access={{status:'active',role:'field',scope_mode:'zones'}} drafts={new Map()}/>);expect(html).toContain('Mi jornada');expect(html).not.toContain('OpenStreetMap');expect(html).not.toContain('Supervisor vigente')})
 it('el supervisor obtiene encabezado de mapa y filtros colapsables',()=>{const html=renderToStaticMarkup(<DashboardWorkspace repo={repo} access={{status:'active',role:'supervisor',scope_mode:'zones'}} drafts={new Map()}/>);expect(html).toContain('Mapa de supervisión');expect(html).toContain('Filtros territoriales');expect(html).toContain('Calculando indicadores')})
 it('sesión bloqueada no monta ni filtra agregados protegidos',()=>{expect(renderToStaticMarkup(<AuthScreen state={{status:'blocked'}} hash="#/admin/dashboard" workspace={<b>Indicadores privados</b>} login={()=>{}} logout={()=>{}} retry={()=>{}}/>)).not.toContain('Indicadores privados')})
 it('propaga errores de permiso y conexión sin recurrir a demo',async()=>{for(const code of ['42501','22023','XX000']){const r=createDashboardRepository({rpc:async()=>({error:{code},data:null})} as unknown as SupabaseClient);await expect(r.load(filters,0,0,0)).rejects.toThrow()}})
})
