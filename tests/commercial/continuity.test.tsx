// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useSyncExternalStore } from 'react'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { AuthController } from '../../src/features/auth/controller'
import { commercialFieldSessionAllowed } from '../../src/features/auth/types'
import { leaseValid } from '../../src/features/offline/types'
import { CommercialWorkspace } from '../../src/features/commercial/CommercialWorkspace'
import type { CommercialRepository, CommercialStore } from '../../src/features/commercial/types'
import { emptyCatalogue } from '../../src/features/commercial/types'
import { ids } from './fixtures'

const access = { status: 'active', role: 'field', scope_mode: 'zones' } as const
const controllers: AuthController[] = []
afterEach(() => { cleanup(); controllers.forEach(c => c.stop()); controllers.length = 0; vi.useRealTimers(); vi.restoreAllMocks() })
async function fixture() {
  const values = new Map([['mapeo.lastActivity', String(Date.now())]])
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) }, removeItem: (key: string) => { values.delete(key) } }
  const port = {
    session: vi.fn(async () => ({ userId: ids.owner })), login: vi.fn(async () => {}),
    register: vi.fn(async () => {}), access: vi.fn(async () => access), activity: vi.fn(async () => {}),
    logout: vi.fn(async () => {}), clear: vi.fn(), listen: vi.fn(() => () => {}),
  }
  const controller = new AuthController(port, storage)
  controllers.push(controller)
  await controller.start()
  port.register.mockRejectedValue(Error('network'))
  port.access.mockRejectedValue(Error('network'))
  await controller.refresh()
  expect(controller.snapshot().status).toBe('error')
  const lease = { owner: ids.owner, confirmedAt: Date.now(), expiresAt: Date.now() + 86400000 }
  const store: CommercialStore = { list: async () => [], put: async () => {}, readCache: async () => ({ catalogue: emptyCatalogue, pharmacies: [] }), cache: async () => {} }
  const repo: CommercialRepository = { catalogue: async () => emptyCatalogue, search: async () => [], history: async () => [],
    createPharmacy: async () => { throw Error('No writes in continuity test') }, submit: async () => { throw Error('No writes in continuity test') }, photoUrl: async () => { throw Error('No photos in server fixture') } }
  const verify = vi.fn(() => { void controller.refresh() })
  function Harness() {
    const state = useSyncExternalStore(controller.subscribe, controller.snapshot, controller.snapshot)
    return leaseValid(lease) && commercialFieldSessionAllowed(state, false)
      ? <CommercialWorkspace key={lease.owner} owner={lease.owner} expiresAt={lease.expiresAt} repo={repo} store={store} sessionUnverified={state.status !== 'authorized'} verify={verify} logout={() => {}} />
      : <p>Formulario desmontado</p>
  }
  return { port, controller, Harness, verify }
}

describe('Contingencia · componente real y controlador Auth', () => {
  it('reintento manual conserva el mismo formulario y sus campos tanto en fallo como en éxito', async () => {
    const f = await fixture()
    await act(async () => { render(<f.Harness />) })
    const input = screen.getByRole('textbox', { name: 'Nombre de la farmacia' }) as HTMLInputElement
    fireEvent.change(input, { target: { value: 'Farmacia que estoy registrando' } })
    let reject!: (error: Error) => void
    f.port.register.mockImplementationOnce(() => new Promise<void>((_resolve, fail) => { reject = fail }))
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Verificar sesión' })) })
    expect(f.controller.snapshot().status).toBe('checking')
    expect(screen.getByRole('textbox', { name: 'Nombre de la farmacia' })).toBe(input)
    expect(input.value).toBe('Farmacia que estoy registrando')
    await act(async () => { reject(Error('network')) })
    expect(f.controller.snapshot().status).toBe('error')
    expect(screen.getByRole('textbox', { name: 'Nombre de la farmacia' })).toBe(input)
    expect(input.value).toBe('Farmacia que estoy registrando')
    f.port.register.mockResolvedValue(undefined); f.port.access.mockResolvedValue(access)
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Verificar sesión' })) })
    expect(f.controller.snapshot().status).toBe('authorized')
    expect(screen.getByRole('textbox', { name: 'Nombre de la farmacia' })).toBe(input)
    expect(input.value).toBe('Farmacia que estoy registrando')
  })
  it('reintento automático conserva campos durante checking, tras fallo y al recuperar autorización', async () => {
    vi.useFakeTimers()
    const f = await fixture()
    // Isolate the workspace's retry interval from the legacy controller's prior authorized timer.
    vi.clearAllTimers()
    await act(async () => { render(<f.Harness />) })
    const input = screen.getByRole('textbox', { name: 'Nombre de la farmacia' }) as HTMLInputElement
    fireEvent.change(input, { target: { value: 'Farmacia en contingencia' } })
    let reject!: (error: Error) => void
    f.port.register.mockImplementationOnce(() => new Promise<void>((_resolve, fail) => { reject = fail }))
    await act(async () => { await vi.advanceTimersByTimeAsync(30000) })
    expect(f.verify).toHaveBeenCalledOnce()
    expect(f.controller.snapshot().status).toBe('checking')
    expect(screen.getByRole('textbox', { name: 'Nombre de la farmacia' })).toBe(input)
    expect(input.value).toBe('Farmacia en contingencia')
    await act(async () => { reject(Error('network')) })
    expect(f.controller.snapshot().status).toBe('error')
    expect(input.value).toBe('Farmacia en contingencia')
    f.port.register.mockResolvedValue(undefined); f.port.access.mockResolvedValue(access)
    await act(async () => { await vi.advanceTimersByTimeAsync(30000) })
    expect(f.controller.snapshot().status).toBe('authorized')
    expect(screen.getByRole('textbox', { name: 'Nombre de la farmacia' })).toBe(input)
    expect(input.value).toBe('Farmacia en contingencia')
  })
})
