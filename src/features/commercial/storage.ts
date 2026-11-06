import type { Catalogue, CommercialStore, PendingVisit, Pharmacy } from './types'

type Cached = { owner: string; catalogue: Catalogue; pharmacies: Pharmacy[] }
export class CommercialIndexedStore implements CommercialStore {
  constructor(private factory: IDBFactory | undefined = globalThis.indexedDB) {}
  private open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      if (!this.factory) { reject(Error('El navegador no permite guardar pendientes. No cierres esta visita; habilita almacenamiento local.')); return }
      const request = this.factory.open('mapeo-commercial-v1', 1)
      let blocked = false
      request.onupgradeneeded = () => {
        const db = request.result
        const queue = db.createObjectStore('visits', { keyPath: 'id' })
        queue.createIndex('owner', 'owner')
        db.createObjectStore('cache', { keyPath: 'owner' })
      }
      request.onerror = () => reject(Error('No se pudo abrir el almacenamiento del dispositivo. Conserva la visita y reintenta.'))
      request.onblocked = () => { blocked = true; reject(Error('Cierra otras pestañas de APP MAPEO y reintenta.')) }
      request.onsuccess = () => {
        if (blocked) { request.result.close(); return }
        request.result.onversionchange = () => request.result.close()
        resolve(request.result)
      }
    })
  }
  private async transaction<T>(name: string, mode: IDBTransactionMode, run: (store: IDBObjectStore, done: (value: T) => void) => void): Promise<T> {
    const db = await this.open()
    return new Promise((resolve, reject) => {
      const tx = db.transaction(name, mode)
      let value: T
      tx.oncomplete = () => { db.close(); resolve(value) }
      tx.onerror = tx.onabort = () => { db.close(); reject(Error('No se pudo guardar o leer el trabajo local. Revisa espacio disponible y reintenta.')) }
      try { run(tx.objectStore(name), result => { value = result }) } catch { tx.abort() }
    })
  }
  list(owner: string) {
    return this.transaction<PendingVisit[]>('visits', 'readonly', (store, done) => {
      const request = store.index('owner').getAll(owner)
      request.onsuccess = () => done((request.result as PendingVisit[]).sort((a, b) => b.created_at.localeCompare(a.created_at)))
    })
  }
  async put(visit: PendingVisit) {
    await this.transaction<void>('visits', 'readwrite', (store, done) => {
      const request = store.get(visit.id)
      request.onsuccess = () => {
        const old = request.result as PendingVisit | undefined
        if (old && old.owner !== visit.owner) { store.transaction.abort(); return }
        // A late response from another tab cannot resurrect an acknowledged payload.
        if (old?.state === 'synced') { done(); return }
        if (old && (old.kind !== visit.kind || (visit.state !== 'synced' && (JSON.stringify(old.submission) !== JSON.stringify(visit.submission) || JSON.stringify(old.pharmacy_submission) !== JSON.stringify(visit.pharmacy_submission))))) { store.transaction.abort(); return }
        if (!visit.owner || (!old && (visit.kind === 'visit' ? !visit.submission || visit.id !== visit.submission.visit_id : !visit.pharmacy_submission || visit.id !== visit.pharmacy_submission.id))) { store.transaction.abort(); return }
        store.put(visit)
        done()
      }
    })
  }
  readCache(owner: string) {
    return this.transaction<Cached | null>('cache', 'readonly', (store, done) => {
      const request = store.get(owner)
      request.onsuccess = () => done(request.result ?? null)
    })
  }
  async cache(owner: string, catalogue: Catalogue, pharmacies: Pharmacy[]) {
    await this.transaction<void>('cache', 'readwrite', (store, done) => {
      const request = store.get(owner)
      request.onsuccess = () => {
        const old = request.result as Cached | undefined
        const merged = new Map([...old?.pharmacies ?? [], ...pharmacies].map(p => [p.id, p]))
        store.put({ owner, catalogue, pharmacies: [...merged.values()].slice(-500) })
        done()
      }
    })
  }
}
