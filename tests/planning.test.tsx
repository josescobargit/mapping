import {describe,it,expect,vi} from 'vitest'
import type {SupabaseClient} from '@supabase/supabase-js'
import {renderToStaticMarkup} from 'react-dom/server'
import {authRoute,routeAllowed} from '../src/features/auth/types'
import {AuthScreen} from '../src/features/auth/AuthScreen'
import {createPlanningRepository} from '../src/features/planning/repository'
import {localDate,localTime,validateWindow,taskLabels} from '../src/features/planning/types'
describe('M03 contratos, fechas y aislamiento',()=>{
 it('usa hora de Ecuador independientemente de la zona del navegador',()=>{expect(localDate(new Date('2026-11-02T02:00:00Z'))).toBe('2026-11-01');expect(localTime('2026-11-02T14:15:00Z')).toBe('09:15')})
 it('admite ventana dentro del día',()=>expect(()=>validateWindow('2026-11-02','09:00','10:00')).not.toThrow())
 for(const [start,end]of [['10:00','09:00'],['09:00','09:00'],['23:00','24:00'],['09:80','10:00'],['9:00','10:00']])it('rechaza ventana '+start+'–'+end,()=>expect(()=>validateWindow('2026-11-02',start!,end!)).toThrow())
 for(const role of ['admin','supervisor','field'] as const)it('agenda y rutas sólo del perfil '+role,()=>{const access={status:'active',role,scope_mode:'zones'} as const;expect(authRoute(`#/${role}/agenda`,access)).toBe('agenda');expect(routeAllowed(`#/${role}/rutas`,access)).toBe(true);expect(routeAllowed(`#/${role}/checkin`,access)).toBe(false);if(role!=='admin')expect(routeAllowed('#/admin/agenda',access)).toBe(false)})
 it('no ofrece formularios de ejecución en el vocabulario del plan',()=>expect(Object.keys(taskLabels)).toHaveLength(5))
 it('persistencia usa RPC autorizada con versión e idempotencia',async()=>{const rpc=vi.fn(async()=>({data:'id',error:null}));const repo=createPlanningRepository({rpc} as unknown as SupabaseClient);await repo.save({id:null,worker:'worker',store:'store',date:'2026-11-02',start:'09:00',end:'10:00',activities:['audit'],notes:'',exception:'Cobertura',version:null,key:'key',reason:'Motivo'});expect(rpc).toHaveBeenCalledWith('m03_save_assignment',expect.objectContaining({worker:'worker',exception_reason:'Cobertura',operation_key:'key',expected_version:null}))})
 it('cancelación usa la versión y no DML del cliente',async()=>{const rpc=vi.fn(async()=>({data:null,error:null}));await createPlanningRepository({rpc} as unknown as SupabaseClient).cancel('id',3,'key','Motivo');expect(rpc).toHaveBeenCalledWith('m03_cancel_assignment',{target:'id',expected_version:3,operation_key:'key',reason:'Motivo'})})
 for(const code of ['42501','PT409','23514','XX000'])it('propaga error '+code+' sin fallback demo',async()=>{const repo=createPlanningRepository({rpc:async()=>({data:null,error:{code}})} as unknown as SupabaseClient);await expect(repo.context('id')).rejects.toThrow()})
 it('sesión bloqueada no renderiza la planificación',()=>{const html=renderToStaticMarkup(<AuthScreen state={{status:'blocked'}} hash="#/field/agenda" workspace={<b>Plan protegido</b>} login={()=>{}} logout={()=>{}} retry={()=>{}}/>);expect(html).not.toContain('Plan protegido')})
})
