import {describe,it,expect} from 'vitest'
import {insideFeature,layoutMapFeatures} from '../../src/features/commercial-office/map-layout'
import type {MapFeature} from '../../src/features/commercial-office/types'
function point(id:string,x:number,count=1):MapFeature{return {key:id,id:count===1?id:null,name:id,count,latitude:0,longitude:x,status:count===1?'general':'cluster',verified_at:null,verified_product:null,bounds:{south:0,north:0,west:x,east:x},states:{disponible:count,agotado:0,no_comercializa:0,sin_informacion:0}}}
const project=(f:MapFeature)=>({x:f.longitude,y:f.latitude})
describe('Clustering de presentación sin alterar identidades',()=>{
 it('evita colisiones, suma farmacias y conserva los puntos originales',()=>{const input=[point('a',0,2),point('b',20,24),point('c',100,5)],original=structuredClone(input);const output=layoutMapFeatures(input,project);expect(output.map(f=>f.count)).toEqual([26,5]);expect(output.reduce((n,f)=>n+f.count,0)).toBe(31);expect(output[0]!.states.disponible).toBe(26);expect(input).toEqual(original);expect(output[0]!.longitude).toBeCloseTo(480/26);expect(output[0]!.id).toBeNull()})
 it('farmacias independientes con el mismo GPS siguen sumando dos, no una',()=>{const merged=layoutMapFeatures([point('uuid-a',0),point('uuid-b',0)],project);expect(merged).toHaveLength(1);expect(merged[0]!.count).toBe(2);expect(merged[0]!.key).toContain('uuid-a');expect(merged[0]!.key).toContain('uuid-b')})
 it('un punto aislado conserva UUID y coordenadas; no inventa ubicación ausente',()=>{const input=point('id',100);const result=layoutMapFeatures([input],project)[0]!;expect(result.id).toBe('id');expect(result.latitude).toBe(0);expect(result.longitude).toBe(100);expect(insideFeature(null,100,result)).toBe(false);expect(insideFeature(0,100,result)).toBe(true)})
 it('exploración excluye puntos ajenos dentro del rectángulo combinado',()=>{const result=layoutMapFeatures([point('a',0),point('b',20)],project)[0]!;expect(insideFeature(0,10,result)).toBe(false);expect(insideFeature(0,0,result)).toBe(true);expect(insideFeature(0,20,result)).toBe(true)})
 it('grupos separados no se mezclan y las cifras concuerdan con 1000 puntos',()=>{const input=Array.from({length:1000},(_,i)=>point(String(i),i*60));const output=layoutMapFeatures(input,project);expect(output).toHaveLength(1000);expect(output.reduce((n,f)=>n+f.count,0)).toBe(1000)})
})
