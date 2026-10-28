import{describe,it,expect,vi}from'vitest'
import{renderToStaticMarkup}from'react-dom/server'
import type{SupabaseClient}from'@supabase/supabase-js'
import{authRoute,routeAllowed}from'../src/features/auth/types'
import{AuthScreen}from'../src/features/auth/AuthScreen'
import{createReviewRepository}from'../src/features/reviews/repository'
import{reportLabels,actionLabels,dateTime}from'../src/features/reviews/types'
import type{Case}from'../src/features/reviews/types'
const id='12345678-1234-1234-1234-123456789012'
describe('M05 rutas y separación de decisiones',()=>{
 for(const role of ['admin','supervisor','field'] as const)it('expone sólo las rutas propias de revisión '+role,()=>{const access={status:'active',role,scope_mode:'zones'} as const;for(const path of ['reportes','incidencias','acciones']){expect(routeAllowed(`#/${role}/${path}`,access)).toBe(true);expect(authRoute(`#/${role}/${path}/${id}`,access)).toBe(`${path}/${id}`)}expect(routeAllowed(`#/${role}/dashboard-gerencial`,access)).toBe(false);if(role!=='admin')expect(routeAllowed('#/admin/reportes',access)).toBe(false)})
 it('no confunde aprobación documental con finalización o cierre de acción',()=>{expect(reportLabels.approved).toBe('Aprobado');expect(actionLabels.closed).toBe('Cierre verificado');expect(reportLabels.pending).toBe('Pendiente')})
 it('fechas de seguimiento muestran la zona operativa y el vacío explícito',()=>{expect(dateTime(null)).toBe('Sin definir');expect(dateTime('2026-10-28T01:00:00Z')).toContain('27')})
 it('el bloqueo de sesión retira las evidencias y bandeja',()=>{const html=renderToStaticMarkup(<AuthScreen state={{status:'blocked'}} hash="#/field/reportes" workspace={<b>Reporte protegido</b>} login={()=>{}} logout={()=>{}} retry={()=>{}}/>);expect(html).not.toContain('Reporte protegido')})
})
describe('M05 contratos RPC y anexos inmutables',()=>{
 function fixture(){const rpc=vi.fn(async()=>({data:'id',error:null}));return{rpc,repo:createReviewRepository({rpc} as unknown as SupabaseClient)}}
 it('decide sobre la revisión esperada, con motivo y clave',async()=>{const{repo,rpc}=fixture();await repo.review('report','revision','observed','Aclarar','key');expect(rpc).toHaveBeenCalledWith('m05_review',{report:'report',expected_revision:'revision',decision:'observed',reason:'Aclarar',operation_key:'key'})})
 it('una propuesta documental no envía datos de GPS o resultados de ejecución',async()=>{const{repo,rpc}=fixture();await repo.prepareResponse('report','revision','correction_proposal','Propuesta','Motivo','key');expect(rpc).toHaveBeenCalledWith('m05_prepare_response',{report:'report',expected_revision:'revision',kind:'correction_proposal',statement:'Propuesta',reason:'Motivo',operation_key:'key'})})
 it('la verificación de implementación usa su propia operación',async()=>{const{repo,rpc}=fixture();await repo.verify('impl','revision','verified','Coherente','key');expect(rpc).toHaveBeenCalledWith('m05_verify_implementation',expect.objectContaining({verification:'impl',expected_revision:'revision',decision:'verified'}))})
 it('presentar reporte y resolución usan padres distintos',async()=>{const{repo,rpc}=fixture();await repo.submit('report','r','key-r');await repo.submit('action','s','key-s');expect(rpc).toHaveBeenCalledWith('m05_submit_response',{revision:'r',operation_key:'key-r'});expect(rpc).toHaveBeenCalledWith('m05_submit_action',{submission:'s',operation_key:'key-s'})})
 it('abandonar no borra ni reemplaza el contenido',async()=>{const{repo,rpc}=fixture();await repo.abandon('report','r','key');expect(rpc).toHaveBeenCalledWith('m05_abandon',{kind:'report',target:'r',operation_key:'key'})})
 it('clasificación conserva la versión esperada para concurrencia',async()=>{const{repo,rpc}=fixture();await repo.triage({id:'case',version:4} as Case,'Clase','priority','owner','Motivo','key');expect(rpc).toHaveBeenCalledWith('m05_triage',expect.objectContaining({case_id:'case',expected_version:4}))})
 for(const code of ['42501','PT409','23514','XX000'])it('informa error '+code+' sin datos demo',async()=>{const repo=createReviewRepository({rpc:async()=>({data:null,error:{code}})} as unknown as SupabaseClient);await expect(repo.report(id)).rejects.toThrow()})
})
