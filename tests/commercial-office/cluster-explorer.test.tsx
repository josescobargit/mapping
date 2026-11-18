// @vitest-environment happy-dom
import {afterEach,describe,it,expect,vi} from 'vitest'
import {cleanup,fireEvent,render,screen} from '@testing-library/react'
import {ClusterExplorer} from '../../src/features/commercial-office/ClusterExplorer'
import type {OfficeRepository} from '../../src/features/commercial-office/types'
import type {DisplayFeature} from '../../src/features/commercial-office/map-layout'
afterEach(cleanup)
const feature:DisplayFeature={key:'a|b',count:2,id:null,name:null,latitude:0,longitude:1,status:'cluster',verified_at:null,verified_product:null,states:{disponible:0,agotado:0,no_comercializa:0,sin_informacion:2},bounds:{south:0,north:0,west:0,east:2},members:[{south:0,north:0,west:0,east:0},{south:0,north:0,west:2,east:2}]}
describe('Paginación de la agrupación',()=>{
 it('no declara vacío cuando una página del área solo contiene registros ajenos al grupo',async()=>{
  const pharmacies=vi.fn().mockResolvedValueOnce({items:[{id:'gap',name:'Fuera del grupo',latitude:0,longitude:1}],has_more:true,cursor:{id:'gap'}}).mockResolvedValueOnce({items:[{id:'member',name:'Farmacia del grupo',latitude:0,longitude:2,city:'Quito',chain_label:'Independiente',address:''}],has_more:false,cursor:null})
  const select=vi.fn();render(<ClusterExplorer feature={feature} repo={{pharmacies} as unknown as OfficeRepository} filters={{}} select={select} close={()=>{}} zoom={()=>{}} canZoom={false} denied={()=>{}}/> )
  expect(await screen.findByText('Continúa para ver las farmacias de la agrupación.')).toBeTruthy();expect(screen.queryByText(/No hay farmacias/)).toBeNull();expect(screen.queryByText('Fuera del grupo')).toBeNull()
  fireEvent.click(screen.getByRole('button',{name:'Cargar más de esta zona'}));fireEvent.click(await screen.findByRole('button',{name:/Farmacia del grupo/}));expect(select).toHaveBeenCalledWith('member');expect(pharmacies.mock.calls[1]?.[1]).toEqual({id:'gap'})
 })
})
