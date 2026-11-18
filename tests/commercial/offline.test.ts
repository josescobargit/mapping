import { beforeEach, describe, expect, it, vi } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import { CommercialIndexedStore } from '../../src/features/commercial/storage'
import { CommercialSynchronizer, enqueuePharmacy, enqueueVisit } from '../../src/features/commercial/sync'
import { CommercialError } from '../../src/features/commercial/repository'
import { emptyCatalogue } from '../../src/features/commercial/types'
import type { CommercialRepository } from '../../src/features/commercial/types'
import { ids, pharmacy, submission } from './fixtures'

let store: CommercialIndexedStore
beforeEach(() => { store = new CommercialIndexedStore(new IDBFactory()) })
describe('Contingencia · IndexedDB real de prueba', () => {
  it('farmacia sin GPS y visita dependiente se conservan y sincronizan sin duplicar', async () => {
    const value = { ...pharmacy(), initial_location: null }
    await enqueuePharmacy(store, ids.owner, value)
    await enqueueVisit(store, ids.owner, submission({ new_pharmacy: value }), [], 'Prueba')
    const calls: string[] = []
    const repo = { createPharmacy: async () => { calls.push('farmacia'); return ids.pharmacy }, submit: async () => { calls.push('visita'); return ids.visit } }
    const sync = new CommercialSynchronizer(store, repo as unknown as CommercialRepository, () => true)
    await sync.send(ids.owner)
    expect(calls.sort()).toEqual(['farmacia', 'visita'])
    // Offline declared time may precede an entry created after it; submit is independently transactional
    // and carries the identical pharmacy creation payload, so either order remains safe and idempotent.
    expect((await store.list(ids.owner)).every(entry => entry.state === 'synced')).toBe(true)
  })
  it('acuse local espera el commit y los pendientes sobreviven a una nueva instancia', async () => {
    const factory = new IDBFactory(), first = new CommercialIndexedStore(factory)
    await enqueueVisit(first, ids.owner, submission(), [], 'Farmacia ficticia')
    const reopened = new CommercialIndexedStore(factory)
    expect((await reopened.list(ids.owner))[0]?.state).toBe('pending')
    expect(await reopened.list(ids.other)).toEqual([])
  })
  it('error de almacenamiento no confirma guardado', async () => {
    await expect(enqueueVisit(new CommercialIndexedStore(undefined), ids.owner, submission(), [], 'Prueba')).rejects.toThrow('almacenamiento')
  })
  it('guarda fotos como bytes y recupera el contenido exacto sin depender de Blob en IndexedDB', async () => {
    const factory = new IDBFactory(), first = new CommercialIndexedStore(factory)
    const entry = await enqueueVisit(first, ids.owner, submission(), [], 'Prueba')
    const payload = new Uint8Array([137, 80, 78, 71, 0, 255])
    const photo = { id: ids.pharmacy, mime: 'image/png' as const, bytes: payload.length, sha256: 'a'.repeat(64), blob: new Blob([payload], { type: 'image/png' }) }
    await first.put({ ...entry, photos: [photo] })
    const db = await new Promise<IDBDatabase>((resolve, reject) => { const q = factory.open('mapeo-commercial-v1'); q.onsuccess = () => resolve(q.result); q.onerror = () => reject(q.error) })
    const raw = await new Promise<{ photos: { buffer: ArrayBuffer; blob?: Blob }[] }>(resolve => { const q = db.transaction('visits').objectStore('visits').get(entry.id); q.onsuccess = () => resolve(q.result) })
    expect(raw.photos[0]!.blob).toBeUndefined()
    expect(new Uint8Array(raw.photos[0]!.buffer)).toEqual(payload)
    const recovered = (await new CommercialIndexedStore(factory).list(ids.owner))[0]!.photos[0]!
    expect(recovered.blob.type).toBe('image/png')
    expect(new Uint8Array(await recovered.blob.arrayBuffer())).toEqual(payload)
    // Simulate an older client record: the new reader still preserves it.
    await new Promise<void>((resolve, reject) => { const tx = db.transaction('visits', 'readwrite'); tx.objectStore('visits').put({ ...entry, photos: [photo] }); tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error) })
    expect(new Uint8Array(await (await first.list(ids.owner))[0]!.photos[0]!.blob.arrayBuffer())).toEqual(payload)
    db.close()
    expect(await first.list(ids.other)).toEqual([])
  })
  it('reintento reutiliza ID y contenido; no acepta editar un pendiente sellado', async () => {
    const entry = await enqueueVisit(store, ids.owner, submission(), [], 'Prueba')
    await store.put(entry)
    expect(await store.list(ids.owner)).toHaveLength(1)
    await expect(store.put({ ...entry, submission: submission({ reviews: [] }) })).rejects.toThrow('guardar')
    expect((await store.list(ids.owner))[0]!.submission!.reviews).toHaveLength(1)
  })
  it('no permite reemplazar una operación de otra identidad', async () => {
    const entry = await enqueueVisit(store, ids.owner, submission(), [], 'Prueba')
    await expect(store.put({ ...entry, owner: ids.other })).rejects.toThrow()
    expect(await store.list(ids.other)).toEqual([])
  })
  it('fallo de red conserva carga y UUID; recuperación acusa y libera adjuntos', async () => {
    await enqueueVisit(store, ids.owner, submission(), [], 'Prueba')
    const submit = vi.fn().mockRejectedValueOnce(Error('Sin conexión')).mockResolvedValue(ids.visit)
    const sync = new CommercialSynchronizer(store, { submit } as unknown as CommercialRepository, () => true)
    await sync.send(ids.owner)
    expect((await store.list(ids.owner))[0]).toMatchObject({ state: 'error', error: 'Sin conexión', submission: { visit_id: ids.visit } })
    await sync.send(ids.owner)
    expect(submit.mock.calls[0]![1]).toEqual(submit.mock.calls[1]![1])
    expect((await store.list(ids.owner))[0]).toMatchObject({ state: 'synced', submission: null, photos: [], receipt: ids.visit })
    await sync.send(ids.owner); expect(submit).toHaveBeenCalledTimes(2)
  })
  it('sin autorización local o al cambiar identidad no envía pendientes', async () => {
    await enqueueVisit(store, ids.owner, submission(), [], 'Prueba')
    const submit = vi.fn(), sync = new CommercialSynchronizer(store, { submit } as unknown as CommercialRepository, () => false)
    await sync.send(ids.owner); expect(submit).not.toHaveBeenCalled()
    expect((await store.list(ids.owner))[0]!.state).toBe('pending')
  })
  it('acuse equivocado no elimina el pendiente', async () => {
    await enqueueVisit(store, ids.owner, submission(), [], 'Prueba')
    const sync = new CommercialSynchronizer(store, { submit: async () => ids.pharmacy } as unknown as CommercialRepository, () => true)
    await sync.send(ids.owner)
    expect((await store.list(ids.owner))[0]).toMatchObject({ state: 'error', submission: { visit_id: ids.visit } })
  })
  describe('SYNC-01 · un rechazo permanente no bloquea la cola', () => {
    const second = '70000000-0000-4000-8000-000000000002'
    async function enqueueTwo() {
      await enqueueVisit(store, ids.owner, submission({ recorded_at: '2026-11-05T18:01:00Z' }), [], 'Primera')
      await enqueueVisit(store, ids.owner, submission({ visit_id: second, recorded_at: '2026-11-05T18:05:00Z' }), [], 'Segunda')
    }
    const byId = async () => Object.fromEntries((await store.list(ids.owner)).map(entry => [entry.id, entry]))

    it('primera entrada inválida y segunda válida: la segunda se sincroniza y la primera queda para revisión', async () => {
      await enqueueTwo()
      const submit = vi.fn(async (_owner: string, value: { visit_id: string }) => {
        if (value.visit_id === ids.visit) throw new CommercialError('El servidor rechazó los datos. Conservamos la visita para revisión.', 'validation')
        return value.visit_id
      })
      const sync = new CommercialSynchronizer(store, { submit } as unknown as CommercialRepository, () => true)
      await sync.send(ids.owner)
      expect(submit.mock.calls.map(call => call[1].visit_id)).toEqual([ids.visit, second])
      const entries = await byId()
      expect(entries[ids.visit]).toMatchObject({ state: 'review', error: 'El servidor rechazó los datos. Conservamos la visita para revisión.', submission: { visit_id: ids.visit } })
      expect(entries[second]).toMatchObject({ state: 'synced', receipt: second, submission: null })
    })

    it('error de red: se detiene y conserva todas las entradas', async () => {
      await enqueueTwo()
      const submit = vi.fn().mockRejectedValue(new CommercialError('No se pudo confirmar el envío. Revisa la conexión y reintenta; el pendiente se conserva.', 'network'))
      const sync = new CommercialSynchronizer(store, { submit } as unknown as CommercialRepository, () => true)
      await sync.send(ids.owner)
      expect(submit).toHaveBeenCalledTimes(1)
      const entries = await byId()
      expect(entries[ids.visit]).toMatchObject({ state: 'error', submission: { visit_id: ids.visit } })
      expect(entries[second]).toMatchObject({ state: 'pending', submission: { visit_id: second } })
    })

    it('error de sesión también detiene la cola sin marcar revisión', async () => {
      await enqueueTwo()
      const submit = vi.fn().mockRejectedValue(new CommercialError('La sesión no permite esta operación.', 'access'))
      const sync = new CommercialSynchronizer(store, { submit } as unknown as CommercialRepository, () => true)
      await sync.send(ids.owner)
      expect(submit).toHaveBeenCalledTimes(1)
      expect((await byId())[second]).toMatchObject({ state: 'pending' })
    })

    it('la entrada en revisión no se reenvía sola; el reintento manual sí la incluye', async () => {
      await enqueueVisit(store, ids.owner, submission(), [], 'Prueba')
      const submit = vi.fn().mockRejectedValueOnce(new CommercialError('Rechazada', 'conflict')).mockResolvedValue(ids.visit)
      const sync = new CommercialSynchronizer(store, { submit } as unknown as CommercialRepository, () => true)
      await sync.send(ids.owner)
      await sync.send(ids.owner)
      expect(submit).toHaveBeenCalledTimes(1)
      expect((await store.list(ids.owner))[0]).toMatchObject({ state: 'review' })
      await sync.send(ids.owner, { retryReview: true })
      expect(submit).toHaveBeenCalledTimes(2)
      expect((await store.list(ids.owner))[0]).toMatchObject({ state: 'synced', receipt: ids.visit })
    })
  })
  it('respuesta tardía de otra pestaña no resucita un envío ya confirmado', async () => {
    const entry = await enqueueVisit(store, ids.owner, submission(), [], 'Prueba')
    await store.put({ ...entry, state: 'synced', submission: null, receipt: entry.id })
    await store.put({ ...entry, state: 'error' })
    expect((await store.list(ids.owner))[0]!.state).toBe('synced')
  })
  it('catálogo y búsqueda de emergencia quedan separados por identidad', async () => {
    await store.cache(ids.owner, emptyCatalogue, [{ id: ids.pharmacy, name: 'Prueba', city: 'Prueba', province: 'Prueba', address: '', chain_label: 'Independiente' }])
    expect(await store.readCache(ids.other)).toBeNull()
    expect((await store.readCache(ids.owner))!.pharmacies).toHaveLength(1)
  })
})
