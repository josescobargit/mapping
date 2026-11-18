import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {authTarget,buildEnvironment} from '../src/features/auth/environment'
import {browserAuthPort} from '../src/features/auth/client'
import {AuthScreen} from '../src/features/auth/AuthScreen'
const origin='https://mapeo-trial.example.invalid',trial={kind:'mobile-trial',origin,browserOrigin:origin} as const

describe('Entornos explícitos y mismo origen de ensayo',()=>{
 it('laboratorio comercial usa otro origen y rechaza los ensayos existentes o remotos',()=>{
  const value='http://127.0.0.1:5211',environment=buildEnvironment('commercial-lab',value,value)
  expect(authTarget(value,environment)).toBe(value)
  for(const target of ['http://127.0.0.1:54321','http://127.0.0.1:5203','http://localhost:5211','https://example.invalid'])expect(()=>authTarget(target,environment)).toThrow()
  expect(()=>authTarget(value,buildEnvironment('commercial-lab',value,'http://127.0.0.1:5186'))).toThrow()
 })
 it('conserva exclusivamente el loopback de desarrollo',()=>{expect(authTarget('http://127.0.0.1:54321')).toBe('http://127.0.0.1:54321');for(const url of [origin,'http://localhost:54321','http://127.0.0.1:54322'])expect(()=>authTarget(url)).toThrow()})
 it('admite sólo el HTTPS compilado y origen real coincidente',()=>expect(authTarget(origin,trial)).toBe(origin))
 it.each([origin+'/auth/v1',origin+'?url=http://evil.invalid',origin+'#fragment','https://a:b@mapeo-trial.example.invalid','http://mapeo-trial.example.invalid','https://evil.invalid'])('rechaza destino %s',url=>expect(()=>authTarget(url,trial)).toThrow())
 it.each(['http://127.0.0.1:5180','https://evil.invalid','null'])('el origen de navegación %s no cambia el destino autorizado',browserOrigin=>expect(()=>authTarget(origin,{...trial,browserOrigin})).toThrow())
 it.each(['https://localhost','https://127.0.0.1','https://[::1]','https://mapeo-trial.example.invalid:8443'])('no admite origen de ensayo ambiguo %s',value=>expect(()=>authTarget(value,{kind:'mobile-trial',origin:value,browserOrigin:value})).toThrow())
 it('un modo no reconocido no se convierte en demo ni autenticación',()=>expect(()=>buildEnvironment('other',origin,origin)).toThrow())
 it('no admite claves privilegiadas en ningún entorno',()=>expect(()=>browserAuthPort(origin,'sb_secret_no_permitida',{} as Storage,trial)).toThrow('pública'))
 it('ensayo identificado no enlaza al loopback de otro dispositivo',()=>{const html=renderToStaticMarkup(<AuthScreen environment="mobile-trial" state={{status:'signedOut'}} hash="#/login" login={()=>{}} logout={()=>{}} retry={()=>{}}/>);expect(html).toContain('Ensayo móvil');expect(html).not.toContain('http://127.0.0.1:5173')})
})

describe('PWA del ensayo autenticado',()=>{
 it('registra el SW en mobile-trial sin instalarlo en demo',async()=>{
  const{vi}=await import('vitest');const register=vi.fn(async()=>({}));vi.stubGlobal('navigator',{serviceWorker:{register}});vi.stubEnv('PROD',true)
  try{const{registerOfflineShell}=await import('../src/features/offline/pwa');vi.stubEnv('MODE','mobile-trial');await registerOfflineShell();expect(register).toHaveBeenCalledOnce();register.mockClear();vi.stubEnv('MODE','demo');await registerOfflineShell();expect(register).not.toHaveBeenCalled()}finally{vi.unstubAllEnvs();vi.unstubAllGlobals()}
 })
})

// Explicitly approved visual-preview loopback; all same-origin checks still apply.
describe('Vista previa visual aislada',()=>{
 it('admite solo el origen local aprobado con allowlist y navegador coincidentes',()=>{
  const value='http://127.0.0.1:5251'
  expect(authTarget(value,buildEnvironment('pilot-lab',value,value,[value]))).toBe(value)
  expect(()=>authTarget(value,buildEnvironment('pilot-lab',value,value,[]))).toThrow()
  expect(()=>authTarget(value,buildEnvironment('pilot-lab',value,'http://127.0.0.1:5241',[value]))).toThrow()
  for(const other of ['http://localhost:5251','http://127.0.0.1:5253','http://example.invalid:5251'])expect(()=>authTarget(other,buildEnvironment('pilot-lab',other,other,[other]))).toThrow()
 })
})
