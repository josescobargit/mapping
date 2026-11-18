import {describe,it,expect} from 'vitest'
import {individualMap,individualMarkersAt} from '../../src/features/commercial-office/individual-map'
import {markerHitIndex} from '../../src/features/commercial-office/marker-overlap'
import type {Bounds,MapFeature,PharmacyRow} from '../../src/features/commercial-office/types'
const bounds:Bounds={west:-80,east:-78,south:-3,north:0}
const row=(id:string,longitude=-78.5,status:PharmacyRow['status']='disponible'):PharmacyRow=>({id,name:id,province:'Ensayo',city:'Quito',address:'',chain_label:'Independiente',chain_key:'',latitude:-.2,longitude,created_at:'',visit_count:0,last_visit_at:null,status,verified_at:null,verified_product:null,client_clock_suspect:false})
describe('Vista cercana completa y coordenadas inalteradas',()=>{
 it('urbano desde9, regional/nacional hasta8; transición depende del zoom',()=>{expect(individualMarkersAt(8)).toBe(false);for(const z of [9,10,13,19])expect(individualMarkersAt(z)).toBe(true)})
 it('recorre más de una página conservando UUID, GPS compartido, estado y total',async()=>{let calls=0;const input=[row('a'),row('b',-78.5,'agotado')],result=await individualMap(async cursor=>{calls++;return cursor?{items:[input[1]!],has_more:false,cursor:null}:{items:[input[0]!],has_more:true,cursor:{id:'a'}}},bounds,12,2);expect(calls).toBe(2);expect(result.total).toBe(2);expect(result.features.map(f=>[f.id,f.count,f.latitude,f.longitude,f.status])).toEqual([['a',1,-.2,-78.5,'disponible'],['b',1,-.2,-78.5,'agotado']]);expect(result.features[1]!.states.agotado).toBe(1);expect(result.features.every(f=>f.key===f.id)).toBe(true)})
 it('no presenta como completo un conjunto truncado, duplicado o fuera de la zona',async()=>{
  for(const items of [[row('a')],[row('a'),row('a')],[row('a'),row('b',-77)]])await expect(individualMap(async()=>({items,has_more:false,cursor:null}),bounds,12,2)).rejects.toThrow()
 })
 it('no acepta cursor repetido ni pérdida de acceso en una página intermedia',async()=>{
  let n=0;await expect(individualMap(async()=>({items:[row(String(n++))],has_more:true,cursor:{id:'same'}}),bounds,12,5)).rejects.toThrow('paginación')
  await expect(individualMap(async cursor=>{if(cursor)throw Error('Acceso denegado');return {items:[row('a')],has_more:true,cursor:{id:'a'}}},bounds,12,2)).rejects.toThrow('Acceso denegado')
 })
 it('cancelar al cambiar zoom/filtro impide publicar resultados tardíos',async()=>{const c=new AbortController();await expect(individualMap(async()=>{c.abort();return {items:[row('a')],has_more:false,cursor:null}},bounds,12,1,c.signal)).rejects.toThrow()})
 it('mantiene sin información separado de agotado, y neutral sin un producto',async()=>{for(const status of ['general','sin_informacion'] as const){const result=await individualMap(async()=>({items:[row('a',-78.5,status)],has_more:false,cursor:null}),bounds,12,1);expect(result.features[0]!.status).toBe(status);expect(result.features[0]!.states.agotado).toBe(0)}})
})
describe('Interacción de superposición sin coalescencia',()=>{
 const feature=(id:string,x:number):MapFeature=>({key:id,id,count:1,name:id,latitude:0,longitude:x,status:'general',verified_at:null,verified_product:null,states:{disponible:0,agotado:0,no_comercializa:0,sin_informacion:0},bounds:{west:x,east:x,south:0,north:0}})
 it('identifica coincidencias exactas y objetivos próximos sin mover ni fusionar puntos',()=>{const input=[feature('a',10),feature('b',10),feature('c',12),feature('d',100)],saved=structuredClone(input),index=markerHitIndex(input,f=>({x:f.longitude,y:0}));expect(index.coincident(input[0]!)).toBe(2);expect(index.overlapping(input[0]!)).toBe(3);expect(index.at({x:11,y:0}).map(f=>f.id)).toEqual(['a','b','c']);expect(index.at({x:100,y:0}).map(f=>f.id)).toEqual(['d']);expect(input).toEqual(saved)})
 it('no cuenta candidatos fuera de la huella tocada aunque estén en celdas vecinas',()=>{const index=markerHitIndex([feature('a',0),feature('b',44)],f=>({x:f.longitude,y:0}));expect(index.at({x:0,y:0}).map(f=>f.id)).toEqual(['a'])})
})
