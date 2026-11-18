// @vitest-environment happy-dom
import {describe,it,expect} from 'vitest'
import {masterBounds,mapFilters,quickPeriod} from '../../src/features/commercial-office/operations-domain'
describe('Centro de operaciones · reglas de navegación',()=>{
 it('períodos rápidos usan día de Ecuador, no UTC, y no ocultan farmacias por defecto',()=>{expect(quickPeriod(1,new Date('2026-11-11T01:00:00Z'))).toEqual({from:'2026-11-10',to:'2026-11-10'});expect(quickPeriod(7,new Date('2026-11-11T01:00:00Z'))).toEqual({from:'2026-11-04',to:'2026-11-10'});expect(mapFilters({from:'2026-11-10'})).toEqual({from:'2026-11-10',visibility:'all'});expect(mapFilters({visibility:'activity'}).visibility).toBe('activity')})
 it('sin coordenadas no inventa punto; acepta cero y centra únicamente el maestro recibido',()=>{expect(masterBounds(null,-78)).toBeNull();expect(masterBounds(-2,null)).toBeNull();expect(masterBounds(NaN,0)).toBeNull();expect(masterBounds(0,0)).toEqual({west:-.0002,east:.0002,south:-.0002,north:.0002})})
})
