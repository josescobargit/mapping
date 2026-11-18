import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {NationalMap} from '../../src/features/commercial-office/NationalMap'
import type {OfficeRepository} from '../../src/features/commercial-office/types'
const props={repo:{} as OfficeRepository,filters:{},revision:0,focusBounds:null,select:()=>{},area:()=>{},denied:()=>{}}
describe('Límite de presentación V3 y oficina anterior',()=>{
 it('la oficina anterior conserva sus controles sin un selector ni conteo duplicado de V3',()=>{const html=renderToStaticMarkup(<NationalMap {...props}/>);expect(html).not.toContain('Ir a región');expect(html).not.toContain('office-map-count-short');expect(html).toContain('Todo Ecuador')})
 it('el Centro V3 solicita explícitamente el control compacto',()=>{const html=renderToStaticMarkup(<NationalMap {...props} modernMarkers/>);expect(html).toContain('Ir a región');expect(html).toContain('office-map-count-short')})
})
