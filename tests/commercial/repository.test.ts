import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createCommercialRepository } from '../../src/features/commercial/repository'
import { ids, submission } from './fixtures'

describe('Contrato con Supabase · sin sustituir persistencia real por mocks', () => {
  for (const state of ['ready', 'pending'] as const) it(`reintento con foto ${state} exige verificación del servidor sin sobrescribirla`, async () => {
    const upload = vi.fn(async () => ({ data: null, error: { statusCode: '403', code: 'AccessDenied' } }))
    const query = { select: vi.fn(), eq: vi.fn(), single: vi.fn(async () => ({ data: { state }, error: null })) }
    query.select.mockReturnValue(query); query.eq.mockReturnValue(query)
    const rpc = vi.fn(async (name: string) => ({ data: name === 'commercial_submit_visit' ? ids.visit : name === 'commercial_visit_acknowledged' ? true : null, error: null }))
    const client = { rpc, auth: { getUser: async () => ({ data: { user: { id: ids.owner } }, error: null }) }, from: vi.fn(() => query), storage: { from: () => ({ upload }) } }
    const repo = createCommercialRepository(client as unknown as SupabaseClient)
    const manifest = { id: ids.photo, mime: 'image/png' as const, bytes: 3, sha256: 'a'.repeat(64) }
    expect(await repo.submit(ids.owner, submission({ photos: [manifest] }), [{ ...manifest, blob: new Blob(['png'], { type: 'image/png' }) }])).toBe(ids.visit)
    expect(upload).toHaveBeenCalledTimes(state === 'ready' ? 0 : 1)
    expect(query.eq).toHaveBeenCalledWith('visit_id', ids.visit)
    if (state === 'pending') expect(rpc).toHaveBeenCalledWith('commercial_finish_photo', { photo_id: ids.photo })
  })
  it('un error de subida sin acuse válido no confirma la fotografía', async () => {
    const query = { select: vi.fn(), eq: vi.fn(), single: vi.fn(async () => ({ data: { state: 'pending' }, error: null })) }
    query.select.mockReturnValue(query); query.eq.mockReturnValue(query)
    const rpc = vi.fn(async (name: string) => name === 'commercial_submit_visit' ? { data: ids.visit, error: null } : { data: null, error: { code: '22023' } })
    const repo = createCommercialRepository({ rpc, from: () => query, auth: { getUser: async () => ({ data: { user: { id: ids.owner } }, error: null }) }, storage: { from: () => ({ upload: async () => ({ error: { statusCode: '503' } }) }) } } as unknown as SupabaseClient)
    const manifest = { id: ids.photo, mime: 'image/png' as const, bytes: 3, sha256: 'a'.repeat(64) }
    await expect(repo.submit(ids.owner, submission({ photos: [manifest] }), [{ ...manifest, blob: new Blob(['png'], { type: 'image/png' }) }])).rejects.toThrow('falta enviar')
    expect(rpc).not.toHaveBeenCalledWith('commercial_visit_acknowledged', expect.anything())
  })
  it('identidad distinta no envía ni reserva la visita de otra cuenta', async () => {
    const rpc = vi.fn(), getUser = vi.fn(async () => ({ data: { user: { id: ids.other } }, error: null }))
    const repo = createCommercialRepository({ rpc, auth: { getUser } } as unknown as SupabaseClient)
    await expect(repo.submit(ids.owner, submission(), [])).rejects.toThrow('otra identidad')
    expect(rpc).not.toHaveBeenCalled()
  })
  it('no confirma guardado si el backend no acusa el UUID exacto', async () => {
    const rpc = vi.fn(async () => ({ data: ids.pharmacy, error: null }))
    const repo = createCommercialRepository({ rpc, auth: { getUser: async () => ({ data: { user: { id: ids.owner } }, error: null }) } } as unknown as SupabaseClient)
    await expect(repo.submit(ids.owner, submission(), [])).rejects.toThrow('guardado inválida')
    expect(rpc).toHaveBeenCalledOnce()
  })
  it('acuse de visita con fotos pendientes conserva el error para reintento', async () => {
    const rpc = vi.fn(async (name: string) => ({ data: name === 'commercial_submit_visit' ? ids.visit : false, error: null }))
    const repo = createCommercialRepository({ rpc, auth: { getUser: async () => ({ data: { user: { id: ids.owner } }, error: null }) } } as unknown as SupabaseClient)
    await expect(repo.submit(ids.owner, submission(), [])).rejects.toThrow('fotografías sin confirmar')
  })
  it('consulta farmacias por nombre en servidor, sin filtro territorial ni descarga de mapa', async () => {
    const rpc = vi.fn(async () => ({ data: [], error: null }))
    const repo = createCommercialRepository({ rpc } as unknown as SupabaseClient)
    expect(await repo.search('Farmacia', 25)).toEqual([])
    expect(rpc).toHaveBeenCalledWith('commercial_search_pharmacies', { search_name: 'Farmacia', page_offset: 25 })
  })
  it('errores de permisos son explícitos y no contienen datos ni detalles SQL', async () => {
    const repo = createCommercialRepository({ rpc: async () => ({ data: null, error: { code: '42501', message: 'private.internal secret' } }) } as unknown as SupabaseClient)
    await expect(repo.history()).rejects.toMatchObject({ code: 'access' })
    await expect(repo.history()).rejects.not.toThrow('private.internal')
  })
})
