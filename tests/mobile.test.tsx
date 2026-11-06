import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { inflateSync } from 'node:zlib'
import { preparePhoto } from '../src/features/execution/repository'
import { Signature } from '../src/features/execution/Signature'
import { AuthScreen } from '../src/features/auth/AuthScreen'
import { pendingWork } from '../src/features/offline/types'
import type { Operation } from '../src/features/offline/types'
import { IndexedStore } from '../src/features/offline/storage'
import { offlineShell } from '../tools/offline-shell'

afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks()})
const file=()=>new File(['image'],'prueba.png',{type:'image/png'})
function canvas(context:object|null={drawImage:vi.fn()}) {
 const c={width:0,height:0,getContext:()=>context,toBlob:(done:(b:Blob|null)=>void)=>done(new Blob(['jpeg'],{type:'image/jpeg'}))}
 vi.stubGlobal('document',{createElement:()=>c});return c
}
function imageFallback(fail=false) {
 const revoke=vi.spyOn(URL,'revokeObjectURL').mockImplementation(()=>{})
 vi.spyOn(URL,'createObjectURL').mockReturnValue('blob:prueba')
 vi.stubGlobal('Image',class { naturalWidth=1000;naturalHeight=500;onload?:()=>void;onerror?:()=>void;set src(_value:string){queueMicrotask(()=>fail?this.onerror?.():this.onload?.())} })
 return revoke
}
describe('Móvil · preparación de fotografías sin ampliar formatos privados',()=>{
 it('reduce el lado mayor y libera el bitmap tras convertir a JPEG',async()=>{const close=vi.fn();vi.stubGlobal('createImageBitmap',async()=>({width:4000,height:2000,close}));const c=canvas();const out=await preparePhoto(file());expect([c.width,c.height]).toEqual([2048,1024]);expect(out.type).toBe('image/jpeg');expect(out.name).toBe('evidencia.jpg');expect(close).toHaveBeenCalledOnce()})
 it('usa Image cuando createImageBitmap no está disponible',async()=>{vi.stubGlobal('createImageBitmap',undefined);const revoke=imageFallback();const c=canvas();await preparePhoto(file());expect([c.width,c.height]).toEqual([1000,500]);expect(revoke).toHaveBeenCalledWith('blob:prueba')})
 it('reintenta con Image si falla el decodificador bitmap',async()=>{vi.stubGlobal('createImageBitmap',async()=>{throw Error('decode')});const revoke=imageFallback();canvas();await expect(preparePhoto(file())).resolves.toBeInstanceOf(File);expect(revoke).toHaveBeenCalledOnce()})
 it('un archivo ilegible informa alternativa y libera su URL',async()=>{vi.stubGlobal('createImageBitmap',undefined);const revoke=imageFallback(true);canvas();await expect(preparePhoto(file())).rejects.toThrow('Selecciona otra imagen');expect(revoke).toHaveBeenCalledOnce()})
 it('fallo de canvas no deja el bitmap abierto ni confirma preparación',async()=>{const close=vi.fn();vi.stubGlobal('createImageBitmap',async()=>({width:10,height:10,close}));canvas(null);await expect(preparePhoto(file())).rejects.toThrow('Conserva el trabajo');expect(close).toHaveBeenCalledOnce()})
 it('fallo de codificación conserva un error explícito',async()=>{const close=vi.fn();vi.stubGlobal('createImageBitmap',async()=>({width:10,height:10,close}));const c=canvas();c.toBlob=done=>done(null);await expect(preparePhoto(file())).rejects.toThrow('Vuelve a seleccionar');expect(close).toHaveBeenCalledOnce()})
 it('HEIC no se envía sin validar ni se abre un decodificador',async()=>{const bitmap=vi.fn();vi.stubGlobal('createImageBitmap',bitmap);await expect(preparePhoto(new File(['x'],'prueba.heic',{type:'image/heic'}))).rejects.toThrow('JPEG');expect(bitmap).not.toHaveBeenCalled()})
})
describe('Móvil · acceso, firma y recursos PWA',()=>{
 it('el resumen no confunde colas con recibos o archivados',()=>{const rows=['queued','sending','pending','accepted','rejected','intervention','abandoned'].map(state=>({state}) as Operation);expect(pendingWork(rows)).toEqual({pending:5,attention:3});expect(pendingWork([])).toEqual({pending:0,attention:0})})
 it('campo tiene accesos de jornada, agenda y offline; otros roles no los heredan',()=>{for(const role of ['field','supervisor','admin'] as const){const html=renderToStaticMarkup(<AuthScreen state={{status:'authorized',access:{status:'active',role,scope_mode:role==='admin'?'global':'zones'}}} hash={`#/${role}/agenda`} login={()=>{}} logout={()=>{}} retry={()=>{}}/>);expect(html.includes('aria-label="Accesos de campo"')).toBe(role==='field');if(role==='field'){expect(html).toContain('href="#/field/offline"');expect(html).toContain('aria-current="page"')}}})
 it('firma conserva canvas proporcional y bloquea guardado sin trazo o mientras está deshabilitada',()=>{const html=renderToStaticMarkup(<Signature upload={()=>{}} disabled/>);expect(html).toContain('width="600" height="320"');expect(html).toContain('Área para trazar firma');expect(html.match(/disabled=""/g)).toHaveLength(2)})
 it('build autenticado tiene iconos PNG, enlace Apple y caché coherente sin interceptar API',async()=>{
  const root=mkdtempSync(join(tmpdir(),'mapeo-pwa-test-'))
  try{
   writeFileSync(join(root,'index.html'),'<html><head></head><body>app</body></html>');writeFileSync(join(root,'main.js'),'app')
   const hook=offlineShell(true).writeBundle as (options:object,bundle:object)=>void
   hook.call({}, {dir:root}, {})
   const manifest=JSON.parse(readFileSync(join(root,'manifest.webmanifest'),'utf8'))
   expect(manifest.display).toBe('standalone');expect(manifest.start_url).toBe('/#/field/offline')
   expect(readFileSync(join(root,'index.html'),'utf8')).toContain('apple-touch-icon')
   for(const size of [180,192,512]){const png=readFileSync(join(root,`mapeo-icon-${size}.png`));expect(png.subarray(0,8)).toEqual(Buffer.from([137,80,78,71,13,10,26,10]));expect(png.readUInt32BE(16)).toBe(size);expect(png.readUInt32BE(20)).toBe(size);const length=png.readUInt32BE(33);expect(inflateSync(png.subarray(41,41+length)).length).toBe((size*3+1)*size)}
   expect(manifest.icons.filter((i:{type:string})=>i.type==='image/png')).toHaveLength(2)
   const events:Record<string,(e:unknown)=>void>={},open=vi.fn(async()=>({match:async()=>({version:'active-shell'})})),fetch=vi.fn()
   runInNewContext(readFileSync(join(root,'sw.js'),'utf8'),{self:{location:{origin:'http://local'},addEventListener:(name:string,fn:(e:unknown)=>void)=>{events[name]=fn},clients:{claim:vi.fn()}},caches:{open},fetch,URL,Response})
   let result:Promise<unknown>|undefined
   events.fetch!({request:{method:'GET',url:'http://local/',mode:'navigate',headers:new Headers()},respondWith:(p:Promise<unknown>)=>{result=p}})
   expect(await result).toEqual({version:'active-shell'});expect(fetch).not.toHaveBeenCalled()
   const respondWith=vi.fn()
   for(const url of ['http://api/auth/v1','http://local/api','http://local/?token=secret'])events.fetch!({request:{method:'GET',url,mode:'cors',headers:new Headers()},respondWith})
   expect(respondWith).not.toHaveBeenCalled();expect(readFileSync(join(root,'sw.js'),'utf8')).not.toContain('skipWaiting')
  }finally{rmSync(root,{recursive:true})}
 })
 it('una apertura IDB bloqueada no deja una conexión tardía abierta',async()=>{
  const close=vi.fn(),request={result:{close},onblocked:null as null|(()=>void),onsuccess:null as null|(()=>void)}
  const store=new IndexedStore({open:()=>request} as unknown as IDBFactory),reading=store.snapshot('prueba')
  request.onblocked!();await expect(reading).rejects.toThrow('Cierra otras pestañas');request.onsuccess!();expect(close).toHaveBeenCalledOnce()
 })
})

describe('SW tras una puerta HTTPS autenticada',()=>{
 for(const invalid of [false,true])it(invalid?'no instala HTML de acceso como JavaScript':'descarga recursos sin seguir redirecciones de identidad',async()=>{
  const root=mkdtempSync(join(tmpdir(),'mapeo-sw-auth-'))
  try{
   writeFileSync(join(root,'index.html'),'<html><head></head></html>');writeFileSync(join(root,'main.js'),'app')
   const hook=offlineShell(true).writeBundle as (options:object,bundle:object)=>void;hook.call({}, {dir:root},{})
   const events:Record<string,(e:unknown)=>void>={},put=vi.fn(async()=>{}),fetch=vi.fn(async(path:string)=>new Response('static',{headers:{'content-type':path.endsWith('.js')?(invalid?'text/html':'application/javascript'):path.endsWith('.css')?'text/css':(path==='/'||path.endsWith('.html'))?'text/html':path.endsWith('.png')?'image/png':path.endsWith('.svg')?'image/svg+xml':'application/manifest+json'}}))
   runInNewContext(readFileSync(join(root,'sw.js'),'utf8'),{self:{location:{origin:'https://trial.invalid'},addEventListener:(name:string,fn:(e:unknown)=>void)=>{events[name]=fn}},caches:{open:async()=>({put}),delete:vi.fn(async()=>true)},fetch})
   let installation:Promise<void>|undefined;events.install!({waitUntil:(p:Promise<void>)=>{installation=p}})
   if(invalid)await expect(installation).rejects.toThrow('Recurso público');else await expect(installation).resolves.toBeUndefined()
   expect(fetch).toHaveBeenCalledWith(expect.any(String),{redirect:'error',credentials:'same-origin',cache:'reload'})
  }finally{rmSync(root,{recursive:true})}
 })
})
