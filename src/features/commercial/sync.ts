import { validatePharmacy, validateSubmission } from './domain'
import { CommercialError } from './repository'
import type { CommercialRepository, CommercialStore, LocalPhoto, NewPharmacy, PendingVisit, Submission } from './types'

export async function enqueueVisit(store: CommercialStore, owner: string, submission: Submission, photos: LocalPhoto[], pharmacyName: string): Promise<PendingVisit> {
  const problem = validateSubmission(submission)
  if (problem) throw Error(problem)
  if (photos.length !== submission.photos.length || photos.some(photo => !submission.photos.some(p =>
    p.id === photo.id && p.sha256 === photo.sha256 && p.bytes === photo.blob.size && p.mime === photo.blob.type))) throw Error('Falta una fotografía o sus datos no coinciden. Vuelve a seleccionarla.')
  const entry: PendingVisit = { id: submission.visit_id, kind: 'visit', owner, pharmacy_name: pharmacyName, created_at: submission.recorded_at,
    state: 'pending', submission, pharmacy_submission: null, photos, receipt: null, error: null }
  // Await IndexedDB's transaction commit before reporting any local success.
  await store.put(entry)
  return entry
}
export async function enqueuePharmacy(store: CommercialStore, owner: string, pharmacy: NewPharmacy): Promise<void> {
  const problem = validatePharmacy(pharmacy)
  if (problem) throw Error(problem)
  await store.put({ id: pharmacy.id, kind: 'pharmacy', owner, pharmacy_name: pharmacy.name, created_at: new Date().toISOString(),
    state: 'pending', submission: null, pharmacy_submission: pharmacy, photos: [], receipt: null, error: null })
}

// Rejections tied to the entry itself: retrying unchanged will fail again, so they must not block the queue.
const permanentCodes = new Set(['validation', 'conflict'])
export function isPermanentSyncError(error: unknown): boolean {
  return error instanceof CommercialError && permanentCodes.has(error.code)
}

export class CommercialSynchronizer {
  private running = false
  constructor(private store: CommercialStore, private repo: CommercialRepository,
    private authorized: (owner: string) => boolean, private changed: () => void = () => {}) {}
  /** retryReview: also resend entries held for review (manual retry); automatic retries skip them. */
  async send(owner: string, { retryReview = false }: { retryReview?: boolean } = {}) {
    if (this.running || !this.authorized(owner)) return
    this.running = true
    try {
      for (const entry of [...await this.store.list(owner)].reverse()) {
        if (entry.owner !== owner || entry.state === 'synced') continue
        if (entry.state === 'review' && !retryReview) continue
        if (entry.kind === 'visit' ? !entry.submission : !entry.pharmacy_submission) continue
        if (!this.authorized(owner)) break
        try {
          await this.store.put({ ...entry, state: 'syncing', error: null })
          this.changed()
          const receipt = entry.kind === 'pharmacy' ? await this.repo.createPharmacy(owner, entry.pharmacy_submission!) : await this.repo.submit(owner, entry.submission!, entry.photos)
          if (receipt !== entry.id) throw Error('El servidor no confirmó esta visita. Conservamos el pendiente.')
          // Keep a minimal receipt, release sensitive blobs only after complete acknowledgement.
          await this.store.put({ ...entry, state: 'synced', submission: null, pharmacy_submission: null, photos: [], error: null, receipt })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'No se pudo enviar. El trabajo sigue guardado en este dispositivo.'
          if (isPermanentSyncError(error)) {
            // The server rejected this entry: keep it (payload and photos) for review and continue with the rest.
            await this.store.put({ ...entry, state: 'review', error: message })
            continue
          }
          await this.store.put({ ...entry, state: 'error', error: message })
          // Connectivity and authorization failures affect every entry: stop and keep the whole queue.
          break
        } finally { this.changed() }
      }
    } finally { this.running = false }
  }
}
