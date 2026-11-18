import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { captureGps, gpsProblem, prepareCommercialPhoto, productLastObservations, validatePharmacy, validateSubmission } from '../../src/features/commercial/domain'
import { VisitForm } from '../../src/features/commercial/VisitForm'
import { authRoute, commercialFieldSessionAllowed, routeAllowed } from '../../src/features/auth/types'
import { emptyCatalogue } from '../../src/features/commercial/types'
import { gps, ids, pharmacy, submission } from './fixtures'

describe('Impulsación · reglas confirmadas', () => {
  it('no completa visita sin GPS ni con confirmación ausente', () => {
    expect(gpsProblem(null)).toContain('GPS')
    expect(gpsProblem({ ...gps(), confirmed_at: null })).toContain('Confirma')
    expect(validateSubmission(submission({ gps: { ...gps(), latitude: Number.NaN } }))).toContain('GPS')
  })
  it('50 m permite confirmar; 51 m advierte y admite confirmación expresa', () => {
    expect(gpsProblem(gps(50))).toBeNull()
    expect(gpsProblem({ ...gps(51), confirmed_at: null })).toContain('supera 50')
    expect(gpsProblem(gps(51))).toBeNull()
    expect(validateSubmission(submission({ gps: gps(51) }))).toBeNull()
  })
  it('acepta coordenadas cero y Galápagos, rechaza lecturas incompletas o no finitas', () => {
    expect(gpsProblem({ ...gps(), latitude: 0, longitude: 0 })).toBeNull()
    expect(gpsProblem({ ...gps(), latitude: -0.95, longitude: -90.95 })).toBeNull()
    for (const changes of [{ latitude: 91 }, { longitude: -181 }, { accuracy: Infinity }, { accuracy: -1 }, { captured_at: 'invalid' }]) expect(gpsProblem({ ...gps(), ...changes })).not.toBeNull()
  })
  it('farmacia puede existir sin GPS aunque una visita no', () => {
    expect(validatePharmacy({ ...pharmacy(), initial_location: null })).toBeNull()
  })
  it('un producto o una actividad bastan; comentario y foto no sustituyen ambos', () => {
    expect(validateSubmission(submission())).toBeNull()
    expect(validateSubmission(submission({ reviews: [], activity_ids: [ids.activity] }))).toBeNull()
    expect(validateSubmission(submission({ reviews: [], observation: { category_id: ids.category, comment: 'Observación ficticia' } }))).toContain('al menos')
  })
  it('no asigna estados por defecto a productos no revisados', () => {
    expect(submission().reviews).toHaveLength(1)
    expect(validateSubmission(submission({ reviews: [{ product_id: ids.product, proposal: null, availability: '' as never }] }))).toContain('disponibilidad')
  })
  it('propuestas quedan como propuestas y admite múltiples actividades', () => {
    const value = submission({ reviews: [{ product_id: null, proposal: { name: 'Producto propuesto', variant: 'Sabor nuevo', presentation: '' }, availability: 'agotado' }], activity_ids: [ids.activity] })
    expect(validateSubmission(value)).toBeNull()
    expect(value.reviews[0]!.product_id).toBeNull()
    expect(validateSubmission({ ...value, activity_ids: [ids.activity, ids.activity] })).toContain('repetidas')
  })
  it('rechaza producto duplicado y observación sin categoría', () => {
    const value = submission()
    expect(validateSubmission({ ...value, reviews: [...value.reviews, ...value.reviews] })).toContain('repeticiones')
    expect(validateSubmission({ ...value, observation: { category_id: null, comment: 'texto' } })).toContain('categoría')
  })
  it('último estado conserva producto no revisado en visita posterior', () => {
    const visits = [
      { id: '1', recorded_at: '2026-11-01', received_at: '2026-11-01', commercial_reviews: [{ product_id: ids.product, availability: 'agotado' }, { product_id: ids.product2, availability: 'disponible' }] },
      { id: '2', recorded_at: '2026-11-02', received_at: '2026-11-02', commercial_reviews: [{ product_id: ids.product, availability: 'disponible' }] },
    ]
    const latest = productLastObservations(visits)
    expect(latest.get(ids.product)?.visit.id).toBe('2')
    expect(latest.get(ids.product2)?.visit.id).toBe('1')
    expect(visits[0]!.commercial_reviews).toHaveLength(2)
  })
  it('GPS se solicita puntual, de alta precisión y sin lectura cacheada', async () => {
    const getCurrentPosition = vi.fn((success: PositionCallback) => success({ coords: { latitude: 0, longitude: -78, accuracy: 51 }, timestamp: Date.now() } as GeolocationPosition))
    const value = await captureGps({ getCurrentPosition } as unknown as Geolocation)
    expect(value.confirmed_at).toBeNull()
    expect(getCurrentPosition).toHaveBeenCalledWith(expect.any(Function), expect.any(Function), { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 })
  })
  it('denegación GPS conserva un error recuperable y nunca inventa coordenadas', async () => {
    const getCurrentPosition = (_success: PositionCallback, error: PositionErrorCallback) => error({ code: 1 } as GeolocationPositionError)
    await expect(captureGps({ getCurrentPosition } as unknown as Geolocation)).rejects.toThrow('Permite')
  })
  it('rechaza fecha GPS imposible o cacheada sin convertir ni inventar la captura', async () => {
    for (const timestamp of [Date.now() * 1000, Date.now() - 120000, NaN]) {
      const getCurrentPosition = (success: PositionCallback) => success({ coords: { latitude: 0, longitude: -78, accuracy: 8 }, timestamp } as GeolocationPosition)
      await expect(captureGps({ getCurrentPosition } as Geolocation)).rejects.toThrow('fecha reciente válida')
    }
  })
  it('campo no tiene rutas de mapa/dashboard ni hereda rutas de oficina', () => {
    const field = { status: 'active', role: 'field', scope_mode: 'zones' } as const
    expect(authRoute('#/field/comercial', field)).toBe('comercial')
    for (const route of ['#/field/mapa', '#/field/dashboard', '#/admin/mapa', '#/supervisor/comercial']) expect(routeAllowed(route, field)).toBe(false)
  })
  it('respaldo local ante caída de servicio no equivale a autorizar una cuenta denegada o de otro rol', () => {
    expect(commercialFieldSessionAllowed({ status: 'error' }, false)).toBe(true)
    expect(commercialFieldSessionAllowed({ status: 'initializing' }, true)).toBe(true)
    for (const status of ['blocked', 'signedOut'] as const) expect(commercialFieldSessionAllowed({ status }, true)).toBe(false)
    expect(commercialFieldSessionAllowed({ status: 'authorized', access: { status: 'active', role: 'supervisor', scope_mode: 'zones' } }, true)).toBe(false)
  })
  it('pantalla de campo tiene tres pasos y no monta mapa, proximidad o coordenadas manuales', () => {
    const html = renderToStaticMarkup(<VisitForm catalogue={emptyCatalogue} search={async () => []} online save={async () => {}} savePharmacy={async () => {}} />)
    expect(html).toContain('Farmacia y GPS'); expect(html).toContain('Registro comercial'); expect(html).toContain('Revisar y guardar')
    expect(html).not.toContain('leaflet'); expect(html).not.toContain('Latitud'); expect(html).not.toContain('proximidad')
    expect(html).toContain('Es un establecimiento nuevo'); expect(html).not.toContain('Buscar farmacia')
  })
})
describe('Fotografías opcionales', () => {
  it('rechaza MIME falso, HEIC y tamaño fuera del límite antes de enviar', async () => {
    await expect(prepareCommercialPhoto(new File(['text'], 'x.jpg', { type: 'image/jpeg' }))).rejects.toThrow('contenido')
    await expect(prepareCommercialPhoto(new File(['x'], 'x.heic', { type: 'image/heic' }))).rejects.toThrow('JPEG')
    await expect(prepareCommercialPhoto(new File([], 'empty.png', { type: 'image/png' }))).rejects.toThrow('5 MiB')
  })
  it('genera huella estable y no convierte una foto en requisito de visita', async () => {
    const file = new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0])], 'lab.png', { type: 'image/png' })
    const a = await prepareCommercialPhoto(file), b = await prepareCommercialPhoto(file)
    expect(a.sha256).toBe(b.sha256); expect(a.id).not.toBe(b.id)
    expect(validateSubmission(submission({ photos: [] }))).toBeNull()
  })
})
