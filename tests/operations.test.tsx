import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { activities, implementations, visits } from '../src/data/demo'
import { DemoView } from '../src/features/DemoViews'
import { nextAssignedVisit, operationSummary, verifiedCount, visitsForCity } from '../src/lib/operations'

describe('Resumen operativo y filtros locales', () => {
  it('calcula cumplimiento de visitas, separado de aprobación e implementación', () => {
    const summary = operationSummary(visits)
    expect(summary.completion).toBe(33)
    expect(summary.finished).toBe(1)
    expect(summary.approved).toBe(0)
    expect(summary.verified).toBe(0)
    expect(summary.partial.map((item) => item.id)).toEqual(['IMP-001'])
  })

  it('aplica el ámbito de Quito a visitas, reportes, locales y pendientes', () => {
    const summary = operationSummary(visitsForCity('Quito'))
    expect(summary.scheduled).toBe(2)
    expect(summary.completion).toBe(50)
    expect(summary.pending).toBe(1)
    expect(summary.stores).toHaveLength(2)
    expect(summary.incidents).toHaveLength(1)
  })

  it('Guayaquil no hereda pendientes ni reportes de Quito', () => {
    const summary = operationSummary(visitsForCity('Guayaquil'))
    expect(summary.scheduled).toBe(1)
    expect(summary.pending).toBe(0)
    expect(summary.partial).toHaveLength(0)
    expect(summary.incidents).toHaveLength(0)
    expect(summary.stores.map((store) => store.city)).toEqual(['Guayaquil'])
  })

  it('la selección vacía produce ceros coherentes y ningún dato ajeno', () => {
    const summary = operationSummary([])
    expect(summary.completion).toBe(0)
    expect(summary.verified).toBe(0)
    expect(summary.stores).toEqual([])
    expect(summary.reports).toEqual([])
    expect(summary.incidents).toEqual([])
  })

  it('una instalación declarada exige un reporte aprobado explícitamente vinculado', () => {
    const installed = { ...implementations[0]!, status: 'installed' as const }
    const approved = { ...activities[0]!, status: 'approved' as const }
    expect(verifiedCount([installed], activities)).toBe(0)
    expect(verifiedCount([installed], [{ ...approved, implementationId: 'otra-implementacion' }])).toBe(0)
    expect(verifiedCount([installed], [approved, approved])).toBe(1)
    expect(verifiedCount(implementations, [approved])).toBe(0)
  })

  it('elige la próxima visita programada por ventana sin mutar el origen', () => {
    const source = [...visits].reverse()
    const order = source.map((visit) => visit.id)
    expect(nextAssignedVisit(source)?.id).toBe('VIS-002')
    expect(source.map((visit) => visit.id)).toEqual(order)
    expect(nextAssignedVisit([])).toBeUndefined()
  })

  it('el filtro modifica el resumen renderizado sin inventar un mapa', () => {
    const html = renderToStaticMarkup(<DemoView role="supervisor" page="dashboard" city="Guayaquil" />)
    expect(html).toContain('0 reportes por revisar')
    expect(html).not.toContain('VIS-001')
    expect(html).toContain('VIS-003')
    expect(html).toContain('Vista de mapa pendiente')
    expect(html).toContain('Sin ubicaciones representadas')
  })

  it('cada inicio prioriza la tarea del perfil conservando sus destinos', () => {
    const admin = renderToStaticMarkup(<DemoView role="admin" page="dashboard" />)
    const field = renderToStaticMarkup(<DemoView role="field" page="jornada" />)
    expect(admin).toContain('Configuración y estado del sistema')
    expect(admin).toContain('#/admin/usuarios')
    expect(admin).toContain('disabled=""')
    expect(field.indexOf('Próxima visita asignada')).toBeLessThan(field.indexOf('Mis visitas asignadas'))
    expect(field).toContain('#/field/punto-de-venta/pdv-02')
  })
})
