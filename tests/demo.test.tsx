import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { activities, fieldUserId, implementations, metrics, stores, visits } from '../src/data/demo'
import { DemoView } from '../src/features/DemoViews'
import { StatusBadge } from '../src/components/StatusBadge'
import { href, pagesFor, parseRoute } from '../src/lib/navigation'
import { localDate, localTime } from '../src/lib/format'

describe('Navegación de demostración', () => {
  for (const role of ['field', 'supervisor', 'admin'] as const) {
    for (const [page, label] of pagesFor(role)) {
      it(`${role}: ${label} tiene ruta y vista renderizable`, () => {
        expect(parseRoute(href(role, page))).toEqual({ role, page, id: undefined })
        const html = renderToStaticMarkup(<DemoView role={role} page={page} />)
        expect(html.length).toBeGreaterThan(100)
        expect(html).not.toContain('undefined')
      })
    }
  }
  it('regresa al acceso demo para rutas desconocidas o de otro perfil', () => {
    for (const hash of ['', '#/login', '#/unknown/dashboard', '#/field/usuarios', '#/admin/actividad', '#/admin/mapa/x/extra']) expect(parseRoute(hash)).toBeNull()
  })
  it('conserva el identificador de una ficha', () => {
    expect(parseRoute('#/field/punto-de-venta/pdv-02')?.id).toBe('pdv-02')
  })
})
describe('Coherencia de datos y estados', () => {
  it('no cuenta un reporte presentado como trabajo aprobado', () => {
    expect(metrics(visits)).toEqual({ scheduled: 3, finished: 1, submitted: 1, approved: 0, pending: 1 })
    expect(metrics([])).toEqual({ scheduled: 0, finished: 0, submitted: 0, approved: 0, pending: 0 })
    expect(metrics(visits.filter((visit) => visit.fieldUserId === fieldUserId)).scheduled).toBe(2)
  })
  it('todas las visitas, actividades e implementaciones referencian ejemplos existentes', () => {
    for (const visit of visits) { expect(stores.some((store) => store.id === visit.storeId)).toBe(true); expect(Date.parse(visit.windowEnd)).toBeGreaterThan(Date.parse(visit.windowStart)) }
    for (const activity of activities) expect(visits.some((visit) => visit.id === activity.visitId)).toBe(true)
    for (const item of implementations) expect(stores.some((store) => store.id === item.storeId)).toBe(true)
  })
  it('representa por separado visita finalizada, reporte en revisión e implementación parcial', () => {
    expect(renderToStaticMarkup(<StatusBadge kind="visit" status="finished" />)).toContain('Finalizada')
    expect(renderToStaticMarkup(<StatusBadge kind="activity" status="submitted" />)).toContain('En revisión')
    expect(renderToStaticMarkup(<StatusBadge kind="implementation" status="partial" />)).toContain('Parcial')
  })
  it('la jornada de campo muestra solo sus ejemplos y señala la ausencia de aprobación', () => {
    const html = renderToStaticMarkup(<DemoView role="field" page="jornada" />)
    expect(html).toContain('VIS-001')
    expect(html).toContain('VIS-002')
    expect(html).not.toContain('VIS-003')
    expect(html).toContain('aún no está aprobado')
  })
  it('un local ajeno al ejemplo de campo muestra una salida recuperable', () => {
    expect(renderToStaticMarkup(<DemoView role="field" page="punto-de-venta" id="pdv-03" />)).toContain('Local no disponible')
  })
  it('formulario y revisión no habilitan envíos ni decisiones', () => {
    for (const page of ['actividad', 'revisiones'] as const) {
      const html = renderToStaticMarkup(<DemoView role={page === 'actividad' ? 'field' : 'supervisor'} page={page} />)
      expect(html).toContain('disabled=""')
      expect(html).toContain('no disponible en esta demo')
    }
  })
  it('interpreta UTC en America/Guayaquil, incluso al cambiar de día', () => {
    expect(localTime('2026-10-23T13:00:00Z')).toBe('08:00')
    expect(localDate('2026-10-24T02:00:00Z')).toBe('23 de octubre de 2026')
  })
})
