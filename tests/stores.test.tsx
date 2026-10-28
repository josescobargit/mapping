import { describe,it,expect,vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { storeData } from '../src/features/stores/types'
import { authRoute,routeAllowed } from '../src/features/auth/types'
import { AuthScreen } from '../src/features/auth/AuthScreen'
import { StoreForm } from '../src/features/stores/StoreForm'
import { createStoreRepository } from '../src/features/stores/repository'
import type { StoreRepository } from '../src/features/stores/types'
import type { SupabaseClient } from '@supabase/supabase-js'
const input={name:' Local ficticio ',address:' Calle ficticia ',reference:' ',latitude:'',longitude:''}
describe('M02: validaciones y contrato persistente',()=>{
 it('normaliza datos y representa el independiente sin identificación inventada',()=>expect(storeData(input)).toEqual({name:'Local ficticio',address:'Calle ficticia',business_reference:null,latitude:null,longitude:null}))
 it('admite los límites WGS84',()=>expect(storeData({...input,latitude:'-90',longitude:'180'}).longitude).toBe(180))
 for(const coords of [{latitude:'1',longitude:''},{latitude:'',longitude:'2'},{latitude:'91',longitude:'1'},{latitude:'1',longitude:'181'},{latitude:'NaN',longitude:'0'}])it('rechaza coordenadas parciales o inválidas '+JSON.stringify(coords),()=>expect(()=>storeData({...input,...coords})).toThrow())
 it('rechaza nombre y dirección vacíos',()=>{expect(()=>storeData({...input,name:' '})).toThrow();expect(()=>storeData({...input,address:''})).toThrow()})
 it('utiliza RPC y no DML directo para guardar un PDV',async()=>{const rpc=vi.fn(async()=>({data:'uuid',error:null}));const repo=createStoreRepository({rpc} as unknown as SupabaseClient);const payload={id:null,zone:'zone',chain:null,data:storeData(input),active:true,version:null,key:'op',reason:'Prueba',duplicateReason:null};expect(await repo.save(payload)).toBe('uuid');expect(rpc).toHaveBeenCalledWith('m02_save_store',expect.objectContaining({zone:'zone',target:null,chain:null,operation_key:'op'}))})
 for(const [code,message]of [['40001','Recarga'],['42501','permiso'],['23505','existe'],['XX000','conexión']] as const)it('mapea error '+code+' sin datos demo',async()=>{const repo=createStoreRepository({rpc:async()=>({data:null,error:{code}})} as unknown as SupabaseClient);await expect(repo.history('id')).rejects.toThrow(new RegExp(message,'i'))})
})
describe('M02: rutas y formularios por perfil',()=>{
 for(const role of ['admin','supervisor','field'] as const)it('permite sólo rutas del perfil '+role,()=>{const access={status:'active',role,scope_mode:'zones'} as const;expect(authRoute(`#/${role}/locales`,access)).toBe('locales');expect(routeAllowed(`#/${role}/solicitudes`,access)).toBe(true);expect(routeAllowed(`#/${role}/locales/nuevo`,access)).toBe(role==='admin');expect(routeAllowed(`#/${role}/cadenas`,access)).toBe(role==='admin');expect(routeAllowed(`#/${role}/visitas`,access)).toBe(false);expect(routeAllowed(`#/${role}/locales/id-invalido`,access)).toBe(false);if(role!=='admin')expect(routeAllowed('#/admin/locales',access)).toBe(false)})
 it('no renderiza contenido protegido cuando el acceso fue revocado',()=>{const html=renderToStaticMarkup(<AuthScreen workspace={<b>PDV secreto</b>} state={{status:'blocked'}} hash="#/admin/locales" login={()=>{}} logout={()=>{}} retry={()=>{}}/>);expect(html).not.toContain('PDV secreto')})
 it('formulario de solicitud no ofrece estado ni motivo administrativo',()=>{const html=renderToStaticMarkup(<StoreForm repo={{} as StoreRepository} catalogues={{cities:[],zones:[],chains:[]}} request drafts={new Map()} onSaved={()=>{}} onCancel={()=>{}}/>);expect(html).toContain('Enviar solicitud');expect(html).toContain('Negocio independiente');expect(html).not.toContain('Motivo del registro');expect(html).not.toContain('VIS-001')})
})
