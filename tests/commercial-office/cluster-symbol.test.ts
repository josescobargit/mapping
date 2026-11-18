// @vitest-environment happy-dom
import {describe,it,expect} from 'vitest'
import {clusterSegments,clusterSymbol,clusterDescription} from '../../src/features/commercial-office/cluster-symbol'
import {pharmacySymbol} from '../../src/features/commercial-office/map-symbol'
import {resolveProductContext} from '../../src/features/commercial-office/product-context'
import {layoutMapFeatures} from '../../src/features/commercial-office/map-layout'
import type {MapFeature} from '../../src/features/commercial-office/types'
const states={disponible:20,agotado:15,no_comercializa:5,sin_informacion:10}
describe('Composición exacta del grupo y variante inequívoca',()=>{
 it('50 farmacias producen segmentos 40/30/10/20, nunca visitas ni filas de variantes',()=>{
  expect(clusterSegments(states,50)).toEqual([{state:'disponible',count:20,start:0,length:40},{state:'agotado',count:15,start:40,length:30},{state:'no_comercializa',count:5,start:70,length:10},{state:'sin_informacion',count:10,start:80,length:20}])
  const node=clusterSymbol(50,states,true);expect(node.textContent).toBe('50');expect(node.querySelectorAll('circle')).toHaveLength(4);expect(node.querySelector('[data-state="agotado"]')?.getAttribute('stroke-dasharray')).toBe('30 70')
  expect(clusterDescription(50,states,true)).toContain('Agotado: 15')
 })
 it('rechaza sumas parciales, negativas, fracciones y datos incompletos',()=>{
  for(const invalid of [{...states,agotado:14},{...states,agotado:-1},{...states,agotado:15.5},{...states,agotado:NaN}]){expect(clusterSegments(invalid,50)).toBeNull();expect(clusterSymbol(50,invalid,true).querySelector('svg')).toBeNull()}
  expect(clusterSegments(states,0)).toBeNull()
 })
 it('general y coincidencias múltiples conservan contador neutral',()=>{
  expect(clusterSymbol(50,states,false).querySelector('svg')).toBeNull();expect(clusterDescription(50,states,false)).not.toContain('Disponible')
  expect(resolveProductContext({count:2,label:'Arbitrario'}).mode).toBe('ambiguous')
  expect(resolveProductContext({count:1,label:'Producto · Sabor · 370 ml'}).mode).toBe('ready')
  expect(resolveProductContext({count:1,label:null}).mode).toBe('error');expect(resolveProductContext({count:0,label:null}).mode).toBe('empty')
 })
 it('suma distribuciones disjuntas sin cambiar GPS ni UUID',()=>{
  const feature=(key:string,x:number,s:typeof states):MapFeature=>({key,id:null,name:null,count:Object.values(s).reduce((n,v)=>n+v,0),latitude:0,longitude:x,status:'cluster',verified_at:null,verified_product:null,states:s,bounds:{west:x,east:x,north:0,south:0}})
  const input=[feature('a',0,{disponible:20,agotado:0,no_comercializa:5,sin_informacion:0}),feature('b',10,{disponible:0,agotado:15,no_comercializa:0,sin_informacion:10})],original=structuredClone(input)
  const result=layoutMapFeatures(input,f=>({x:f.longitude,y:0}),52)[0]!
  expect(result.count).toBe(50);expect(result.states).toEqual(states);expect(clusterSegments(result.states,result.count)).toHaveLength(4);expect(input).toEqual(original)
 })
 it('el símbolo circular usa anclaje central y mantiene símbolo propio sin información',()=>{
  const symbol=pharmacySymbol('sin_informacion');expect(symbol.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 32 32');expect(symbol.className).toContain('sin_informacion');expect(symbol.querySelector('.office-pin-glyph')?.innerHTML).toContain('M16 18')
 })
})
