// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { cleanFilters, dateTime, filterProblem, labels, markerDescription, stateOrder } from '../../src/features/commercial-office/domain'
import { authTarget, buildEnvironment } from '../../src/features/auth/environment'
import { AuthScreen } from '../../src/features/auth/AuthScreen'
import { authRoute } from '../../src/features/auth/types'
afterEach(cleanup)
describe('Contrato de supervisión comercial', () => {
  it('sin filtro de producto el marcador general no insinúa disponibilidad de una variante', () => {
    expect(markerDescription('general', 'Sucursal de ensayo', 'Variante sin revisión', null)).toBe('Sucursal de ensayo · Farmacia registrada')
  })
  it('sin revisión se declara desconocido y no agotado ni desactualizado', () => {
    const text = markerDescription('sin_informacion', 'Sucursal de ensayo', 'Variante de ensayo', null)
    expect(text).toContain('Sin información'); expect(text).toContain('Sin revisión registrada')
    expect(text).not.toMatch(/agotado|desactualizad/i)
    expect(stateOrder.map(state => labels[state])).toEqual(['Disponible', 'Agotado', 'No comercializa', 'Sin información'])
  })
  it('fechas visibles usan UTC-5 sin reinterpretar la hora como vigencia', () => {
    expect(dateTime('2026-11-06T01:30:00Z')).toContain('5 nov')
    expect(dateTime(null)).toBe('Sin verificación')
  })
  it('disponibilidad requiere producto o sabor, pero sabor puede buscarse entre productos', () => {
    expect(filterProblem({ availability: 'agotado' })).toContain('producto o sabor')
    expect(filterProblem({ variant: 'Naranja', availability: 'sin_informacion' })).toBeNull()
    expect(filterProblem({ product: 'Producto de ensayo', availability: 'inventado' })).toContain('válida')
  })
  it.each([{ from: '2026-02-30' }, { to: '2026-13-01' }, { from: '2026-11-09', to: '2026-11-01' }])('rango inválido no llega al servidor: %j', value => {
    expect(filterProblem(value)).not.toBeNull()
  })
  it('un día inclusivo y búsqueda limpia conservan ceros como datos y no agregan filtros implícitos', () => {
    expect(filterProblem({ from: '2026-11-08', to: '2026-11-08' })).toBeNull()
    expect(cleanFilters({ pharmacy: '  Sucursal  ', city: '', province: undefined })).toEqual({ pharmacy: 'Sucursal' })
  })
  it('origen de Fase 2 no puede apuntar al laboratorio validado ni a otro navegador', () => {
    const origin = 'http://127.0.0.1:5221', environment = buildEnvironment('commercial-office-lab', origin, origin)
    expect(authTarget(origin, environment)).toBe(origin)
    for (const other of ['http://127.0.0.1:5211', 'http://127.0.0.1:54321', 'http://localhost:5221', 'https://example.invalid']) expect(() => authTarget(other, environment)).toThrow()
    expect(() => authTarget(origin, buildEnvironment('commercial-office-lab', origin, 'http://127.0.0.1:5211'))).toThrow()
  })
  it('campo no obtiene rutas de oficina aunque conozca sus nombres', () => {
    const access = { status: 'active', role: 'field', scope_mode: 'zones' } as const
    expect(authRoute('#/admin/comercial', access)).toBeNull()
    expect(authRoute('#/supervisor/comercial', access)).toBeNull()
    expect(authRoute('#/field/mapa', access)).toBeNull()
    expect(authRoute('#/field/comercial', access)).toBe('comercial')
  })
  it.each([false, true])('el acceso visual de oficina requiere bandera explícita: %s', enabled => {
    render(<AuthScreen commercialOfficeEnabled={enabled} state={{ status: 'authorized', access: { status: 'active', role: 'supervisor', scope_mode: 'zones' } }} hash="#/supervisor/comercial" login={() => {}} logout={() => {}} retry={() => {}} workspace={<p>Contenido nacional autorizado</p>} />)
    expect(Boolean(screen.queryByText('Contenido nacional autorizado'))).toBe(enabled)
    expect(Boolean(screen.queryByText('Vista no autorizada'))).toBe(!enabled)
  })
})
