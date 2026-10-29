import{describe,it,expect,vi}from'vitest'
import{renderToStaticMarkup}from'react-dom/server'
import{readGPS,validateImage,blankDefinition,gpsLabels}from'../src/features/execution/types'
import{createExecutionRepository}from'../src/features/execution/repository'
import{routeAllowed}from'../src/features/auth/types'
import{AuthScreen}from'../src/features/auth/AuthScreen'
import type{SupabaseClient}from'@supabase/supabase-js'
describe('M04 GPS y evidencias privadas',()=>{
 it('solicita una lectura puntual de alta precisión sin posición cacheada',async()=>{const getCurrentPosition=vi.fn((success:PositionCallback)=>success({coords:{latitude:-0.2,longitude:-78.5,accuracy:8}} as GeolocationPosition));expect(await readGPS({getCurrentPosition})).toEqual({availability:'ok',latitude:-0.2,longitude:-78.5,accuracy:8});expect(getCurrentPosition).toHaveBeenCalledWith(expect.any(Function),expect.any(Function),{enableHighAccuracy:true,maximumAge:0,timeout:12000})})
 it('un bloqueo síncrono del navegador no deja GPS pendiente ni inventa ubicación',async()=>expect(await readGPS({getCurrentPosition:()=>{throw new DOMException('Bloqueado','SecurityError')}})).toEqual({availability:'unavailable'}))
 it('ausencia de GPS no inventa coordenadas',async()=>expect(await readGPS(undefined)).toEqual({availability:'unavailable'}))
 for(const [code,availability]of [[1,'denied'],[2,'unavailable'],[3,'timeout']] as const)it('registra error GPS '+availability,async()=>{const getCurrentPosition=vi.fn((_s:PositionCallback,error?:PositionErrorCallback|null)=>error?.({code} as GeolocationPositionError));expect(await readGPS({getCurrentPosition})).toEqual({availability})})
 for(const type of ['image/jpeg','image/png','image/webp'])it('acepta imagen '+type,()=>expect(()=>validateImage({type,size:512})).not.toThrow())
 for(const file of [{type:'text/html',size:100},{type:'image/svg+xml',size:100},{type:'image/jpeg',size:0},{type:'image/jpeg',size:10485761}])it('rechaza tipo/tamaño '+JSON.stringify(file),()=>expect(()=>validateImage(file)).toThrow())
 it('aprobación de excepción no se presenta como GPS verificado',()=>{expect(gpsLabels.exception_approved).toContain('no verificada');expect(gpsLabels.exception_pending).toContain('pendiente')})
 it('definición inicial no precarga productos ni materiales comerciales',()=>{expect(blankDefinition.lines).toEqual([]);expect(blankDefinition.fields[0]?.required_for).toEqual(['complete','partial'])})
})
describe('M04 rutas, permisos y RPC',()=>{
 const id='12345678-1234-1234-1234-123456789012'
 for(const [role,scope]of [['admin','global'],['admin','zones'],['supervisor','zones'],['field','zones']] as const)it('limita rutas y editor '+role+'/'+scope,()=>{const a={status:'active',role,scope_mode:scope} as const;expect(routeAllowed(`#/${role}/ejecucion`,a)).toBe(true);expect(routeAllowed(`#/${role}/ejecucion/${id}`,a)).toBe(true);expect(routeAllowed(`#/${role}/formularios`,a)).toBe(role==='admin'&&scope==='global');expect(routeAllowed(`#/${role}/mapa-analitico`,a)).toBe(false)})
 it('check-in envía datos puntuales y clave, no hora oficial o identidad del navegador',async()=>{const rpc=vi.fn(async()=>({data:'id',error:null}));await createExecutionRepository({rpc} as unknown as SupabaseClient).checkin(id,{availability:'denied'},'Motivo','key');expect(rpc).toHaveBeenCalledWith('m04_checkin',{assignment:id,gps:{availability:'denied'},exception_reason:'Motivo',operation_key:'key'})})
 for(const code of ['42501','PT409','23514','XX000'])it('deniega o informa error sin fixtures '+code,async()=>{const repo=createExecutionRepository({rpc:async()=>({data:null,error:{code}})} as unknown as SupabaseClient);await expect(repo.detail(id)).rejects.toThrow()})
 it('sesión revocada no renderiza ejecución',()=>{const html=renderToStaticMarkup(<AuthScreen state={{status:'blocked'}} hash="#/field/ejecucion" workspace={<b>Evidencias protegidas</b>} login={()=>{}} logout={()=>{}} retry={()=>{}}/>);expect(html).not.toContain('Evidencias protegidas')})
})
