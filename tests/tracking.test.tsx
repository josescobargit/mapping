import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { AuthScreen } from '../src/features/auth/AuthScreen'
import { ago, distanceM, freshness } from '../src/features/tracking/types'

describe('Ubicación en tiempo real', () => {
  const now = Date.parse('2026-12-08T12:00:00Z')
  const at = (seconds: number) => new Date(now - seconds * 1000).toISOString()
  it('clasifica la frescura de la última ubicación', () => {
    expect(freshness(null, now)).toBe('none')
    expect(freshness(at(30), now)).toBe('live')
    expect(freshness(at(10 * 60), now)).toBe('recent')
    expect(freshness(at(60 * 60), now)).toBe('stale')
  })
  it('muestra el tiempo transcurrido en texto simple', () => {
    expect(ago(null, now)).toBe('Sin ubicación todavía')
    expect(ago(at(12), now)).toBe('hace 12 s')
    expect(ago(at(5 * 60), now)).toBe('hace 5 min')
    expect(ago(at(3 * 3600), now)).toBe('hace 3 h')
  })
  it('calcula distancias para no enviar ubicaciones repetidas', () => {
    const quito = { latitude: -0.1807, longitude: -78.4678 }
    expect(distanceM(quito, quito)).toBe(0)
    expect(Math.round(distanceM(quito, { latitude: -0.1807, longitude: -78.4669 }))).toBeGreaterThan(90)
  })
  it('el aviso de ubicación solo se muestra con sesión autorizada', () => {
    const banner = <p>Activa tu ubicación</p>
    expect(renderToStaticMarkup(<AuthScreen state={{ status: 'signedOut' }} hash="#/login" banner={banner} login={() => {}} logout={() => {}} retry={() => {}} />)).not.toContain('Activa tu ubicación')
    expect(renderToStaticMarkup(<AuthScreen state={{ status: 'authorized', access: { status: 'active', role: 'field', scope_mode: 'zones' } }} hash="#/field/jornada" banner={banner} login={() => {}} logout={() => {}} retry={() => {}} />)).toContain('Activa tu ubicación')
  })
})
