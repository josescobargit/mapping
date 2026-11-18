import {describe,it,expect} from 'vitest'
import {filterChoice} from '../../src/features/commercial-office/filter-choice'
import {unlocatedPharmacies} from '../../src/features/commercial-office/unlocated-pharmacies'
import type {OfficeRepository,PharmacyRow} from '../../src/features/commercial-office/types'
describe('Transacciones y dependencias del filtro',()=>{
 it('ciudad y cadena se combinan y no eliminan SKU/estado',()=>{const a=filterChoice({product_id:'sku',availability:'agotado'},{},'city',{value:'Quito',label:'Quito'}),b=filterChoice(a.filters,a.display,'chain',{value:'independent',label:'Independiente'});expect(b.filters).toEqual({product_id:'sku',availability:'agotado',city:'Quito',chain:'independent'})})
 it('cambiar producto elimina los valores y etiquetas dependientes',()=>{const r=filterChoice({city:'Quito',product:'A',variant:'Limón',product_id:'sku',availability:'agotado'},{variant:'Limón',product_id:'370 ml',availability:'Agotado'},'product',{value:'B',label:'Producto B'});expect(r.filters).toEqual({city:'Quito',product:'B'});expect(r.display).toEqual({product:'Producto B'})})
 it('presentación establece su sabor y retira el estado anterior',()=>{const r=filterChoice({city:'Quito',product:'A',variant:'Limón',availability:'agotado'},{},'presentation',{value:'uuid',label:'750 ml',variant:'Naranja'});expect(r.filters).toEqual({city:'Quito',product:'A',variant:'Naranja',product_id:'uuid'});expect(r.display).toMatchObject({variant:'Naranja',product_id:'750 ml'})})
 it('limpiar presentación retira también su etiqueta y disponibilidad',()=>{const r=filterChoice({product:'A',product_id:'sku',availability:'agotado'},{product_id:'370 ml',availability:'Agotado'},'presentation',{value:'',label:'Todos'});expect(r.filters).toEqual({product:'A'});expect(r.display).toEqual({})})
 it('provincia elimina ciudad y su etiqueta, conservando filtros independientes',()=>{const r=filterChoice({city:'Quito',chain:'independent'},{city:'Quito'},'province',{value:'Guayas',label:'Guayas'});expect(r.filters).toEqual({chain:'independent',province:'Guayas'});expect(r.display.city).toBeUndefined()})
})
describe('Sin ubicación se consulta por completo y se separa del mapa',()=>{
 const row=(id:string,latitude:number|null)=>({id,latitude} as PharmacyRow)
 it('recorre todas las páginas con los mismos filtros antes de publicar desconocidas',async()=>{const filters={city:'Quito',chain:'independent'},seen:unknown[]=[];const repo={pharmacies:async(f:unknown,c:unknown,b:unknown)=>{seen.push([f,b]);return c?{items:[row('2',null)],has_more:false,cursor:null}:{items:[row('1',0)],has_more:true,cursor:{id:'1'}}}} as unknown as OfficeRepository;const r=await unlocatedPharmacies(repo,filters,1,new AbortController().signal);expect(r.items.map(x=>x.id)).toEqual(['2']);expect(seen).toEqual([[filters,null],[filters,null]])})
 it('rechaza cambios de conteo y cursor repetido',async()=>{const repo={pharmacies:async()=>({items:[row('a',0)],has_more:false,cursor:null})} as unknown as OfficeRepository;await expect(unlocatedPharmacies(repo,{},1,new AbortController().signal)).rejects.toThrow('cambiaron')})
})
