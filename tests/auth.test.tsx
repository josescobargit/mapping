import { afterEach,describe,expect,it,vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { browserAuthPort } from '../src/features/auth/client'
import { AuthController } from '../src/features/auth/controller'
import { AuthScreen } from '../src/features/auth/AuthScreen'
import { IDLE_MS,authorizedHome,parseAccess,routeAllowed } from '../src/features/auth/types'
import type { Access,AuthPort,SessionRef } from '../src/features/auth/types'

function fixture() {
  const memory=new Map<string,string>()
  const storage={getItem:(key:string)=>memory.get(key)??null,setItem:(key:string,value:string)=>{memory.set(key,value)},removeItem:(key:string)=>{memory.delete(key)}}
  let session:SessionRef|null=null
  const port={
    session:vi.fn(async()=>session),login:vi.fn(async(code:string)=>{if(code!=='valid')throw Error();session={userId:'synthetic'}}),
    register:vi.fn(async()=>{}),access:vi.fn(async():Promise<Access>=>({status:'active',role:'admin',scope_mode:'global'})),
    activity:vi.fn(async()=>{}),logout:vi.fn(async()=>{session=null}),clear:vi.fn(()=>{}),listen:vi.fn(()=>()=>{}),
  } satisfies AuthPort
  const controller=new AuthController(port,storage)
  return {controller,storage,memory,port}
}
const controllers:AuthController[]=[]
afterEach(()=>{controllers.forEach(c=>c.stop());controllers.length=0;vi.useRealTimers()})
async function loggedIn() {vi.useFakeTimers();vi.setSystemTime(new Date('2026-10-26T12:00:00Z'));const f=fixture();controllers.push(f.controller);await f.controller.start();await f.controller.login('valid');return f}

describe('Sesión autenticada independiente',()=>{
 it('no autoriza por tener la URL de administrador',async()=>{const f=fixture();controllers.push(f.controller);await f.controller.start();expect(f.controller.snapshot().status).toBe('signedOut');expect(f.port.access).not.toHaveBeenCalled()})
 it('verifica código, registra sesión y resuelve el rol únicamente en servidor',async()=>{const f=await loggedIn();expect(f.controller.snapshot()).toEqual({status:'authorized',access:{status:'active',role:'admin',scope_mode:'global'}});expect(f.port.register).toHaveBeenCalled();expect(f.port.access).toHaveBeenCalled();expect(f.memory.get('mapeo.lastActivity')).toBe(String(Date.now()))})
 it('persiste al recargar la pestaña sin convertir la verificación en actividad',async()=>{const f=await loggedIn();f.controller.stop();const restored=new AuthController(f.port,f.storage);controllers.push(restored);await restored.start();expect(restored.snapshot().status).toBe('authorized');expect(f.port.activity).not.toHaveBeenCalled()})
 it('cierra exactamente al límite de 24 horas',async()=>{const f=await loggedIn();vi.setSystemTime(Date.now()+IDLE_MS-100);await f.controller.refresh();expect(f.controller.snapshot().status).toBe('authorized');await vi.advanceTimersByTimeAsync(99);expect(f.controller.snapshot().status).toBe('authorized');await vi.advanceTimersByTimeAsync(1);expect(f.controller.snapshot().status).toBe('signedOut');expect(f.port.logout).toHaveBeenCalled();expect(f.memory.has('mapeo.lastActivity')).toBe(false)})
 it('volver de suspensión después del límite no renueva la sesión',async()=>{const f=await loggedIn();vi.setSystemTime(Date.now()+IDLE_MS+1);f.controller.activity();await vi.waitFor(()=>expect(f.controller.snapshot().status).toBe('signedOut'));expect(f.port.activity).not.toHaveBeenCalled()})
 it('actividad real renueva el plazo y llama al servidor, las consultas pasivas no',async()=>{const f=await loggedIn();const initial=Date.now();vi.setSystemTime(initial+3600000);f.controller.activity();await vi.advanceTimersByTimeAsync(1000);expect(f.port.activity).toHaveBeenCalledOnce();expect(f.memory.get('mapeo.lastActivity')).toBe(String(initial+3600000));await f.controller.refresh();expect(f.memory.get('mapeo.lastActivity')).toBe(String(initial+3600000))})
 it('una caída de red al verificar actividad queda como error, conservando distinción de revocación',async()=>{const f=await loggedIn();f.port.activity.mockRejectedValueOnce(Error('network'));f.controller.activity();await vi.advanceTimersByTimeAsync(1000);expect(f.controller.snapshot().status).toBe('error')})
 it('una denegación explícita de actividad bloquea el acceso',async()=>{const f=await loggedIn();f.port.activity.mockRejectedValueOnce(Object.assign(Error('denied'),{accessDenied:true}));f.controller.activity();await vi.advanceTimersByTimeAsync(1000);expect(f.controller.snapshot().status).toBe('blocked')})
 it('usuario inactivo o sin permiso bloquea inmediatamente el contenido',async()=>{const f=await loggedIn();f.port.register.mockRejectedValueOnce(Error());f.port.access.mockResolvedValue({status:'denied'});await f.controller.refresh();expect(f.controller.snapshot().status).toBe('blocked')})
 it('fallo de red deniega contenido y no carga mocks',async()=>{const f=await loggedIn();f.port.session.mockRejectedValueOnce(Error('network'));await f.controller.refresh();expect(f.controller.snapshot().status).toBe('error')})
 it('logout limpia sesión local aunque falle la conexión remota',async()=>{const f=await loggedIn();f.port.logout.mockRejectedValueOnce(Error('offline'));await f.controller.logout();expect(f.controller.snapshot().status).toBe('signedOut');expect(f.memory.size).toBe(0);expect(f.port.clear).toHaveBeenCalled()})
 it('un rechazo tardío de actividad no sustituye la pantalla de salida ni otra identidad',async()=>{const f=await loggedIn();let reject!:(e:Error)=>void;f.port.activity.mockImplementationOnce(()=>new Promise<void>((_,r)=>{reject=r}));f.controller.activity();await vi.advanceTimersByTimeAsync(1000);await f.controller.logout();reject(Object.assign(Error('denied'),{accessDenied:true}));await Promise.resolve();expect(f.controller.snapshot().status).toBe('signedOut')})
 it('respuesta tardía no resucita permisos después de salir',async()=>{const f=await loggedIn();let release!:(access:Access)=>void;f.port.access.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve}));const refresh=f.controller.refresh();await vi.waitFor(()=>expect(release).toBeTypeOf('function'));await f.controller.logout();release({status:'active',role:'admin',scope_mode:'global'});await refresh;expect(f.controller.snapshot().status).toBe('signedOut')})
 it('código inválido deja al usuario fuera y limpia estado',async()=>{const f=await loggedIn();await f.controller.logout();await f.controller.login('bad');expect(f.controller.snapshot().status).toBe('signedOut');expect(f.memory.size).toBe(0)})
})
describe('Contratos y rutas protegidas',()=>{
 it('rechaza destinos remotos o rutas de API inesperadas antes de conectar',()=>{for(const url of ['https://example.invalid','http://127.0.0.1:54321/otro','http://localhost:54321'])expect(()=>browserAuthPort(url,'unused',{} as Storage)).toThrow()})
 it('rechaza claves de servicio y configuración pública inválida',()=>{for(const key of ['sb_secret_forbidden','bad-key'])expect(()=>browserAuthPort('http://127.0.0.1:54321',key,{} as Storage)).toThrow()})

 it('rechaza roles y ámbitos incoherentes',()=>{for(const value of [null,{status:'active',role:'root',scope_mode:'global'},{status:'active',role:'field',scope_mode:'global'},{}])expect(()=>parseAccess(value)).toThrow();expect(parseAccess({status:'denied',role:'admin'})).toEqual({status:'denied'})})
 for(const [role,scope]of [['admin','global'],['admin','zones'],['supervisor','zones'],['field','zones']] as const){
  it(`${role}/${scope}: su inicio está autorizado y no muestra fixtures`,()=>{
   const access={status:'active',role,scope_mode:scope} as const
   expect(routeAllowed(authorizedHome(role),access)).toBe(true)
   expect(routeAllowed('#/admin/usuarios',access)).toBe(role==='admin'&&scope==='global')
   for(const hash of ['#/admin/visitas','#/supervisor/revisiones','#/field/actividad'])expect(routeAllowed(hash,access)).toBe(false)
   const html=renderToStaticMarkup(<AuthScreen state={{status:'authorized',access}} hash={authorizedHome(role)} login={()=>{}} logout={()=>{}} retry={()=>{}} />)
   expect(html).toContain('Acceso autorizado');expect(html).not.toContain('VIS-001');expect(html).not.toContain('SKU DEMO');expect(html).not.toContain('Cambiar perfil demo')
   const wrong=renderToStaticMarkup(<AuthScreen state={{status:'authorized',access}} hash={role==='admin'?'#/field/jornada':'#/admin/dashboard'} login={()=>{}} logout={()=>{}} retry={()=>{}} />)
   expect(wrong).toContain('Vista no autorizada');expect(wrong).not.toContain('Acceso autorizado')
  })
 }
 it('carga y denegación no renderizan el espacio protegido',()=>{for(const status of ['initializing','checking','signedOut','blocked','error'] as const){const html=renderToStaticMarkup(<AuthScreen state={{status}} hash="#/admin/dashboard" login={()=>{}} logout={()=>{}} retry={()=>{}} />);expect(html).not.toContain('Acceso autorizado');expect(html).not.toContain('Navegación principal')}})
})
