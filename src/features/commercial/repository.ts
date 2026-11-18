import type { SupabaseClient } from '@supabase/supabase-js'
import { validatePharmacy, validateSubmission } from './domain'
import type { Catalogue, CommercialRepository, LocalPhoto, Pharmacy, Submission, VisitHistory } from './types'

export class CommercialError extends Error {
  constructor(message: string, readonly code: string) { super(message) }
}
function fail(error: { code?: string; message?: string } | null) {
  if (!error) return
  if (['42501', 'PGRST301', 'PGRST302'].includes(error.code ?? '')) throw new CommercialError('La sesión no permite esta operación. Vuelve a ingresar con la cuenta que registró el pendiente.', 'access')
  if (error.code === '23505' || error.code === '40001') throw new CommercialError('La clave de envío tiene otro contenido. Conservamos el pendiente para revisión.', 'conflict')
  if (['22023', '23514', '22P02'].includes(error.code ?? '')) throw new CommercialError('El servidor rechazó los datos. Conservamos la visita para revisión.', 'validation')
  throw new CommercialError('No se pudo confirmar el envío. Revisa la conexión y reintenta; el pendiente se conserva.', 'network')
}
function rows<T>(data: unknown): T[] {
  if (!Array.isArray(data)) throw Error('Respuesta del servidor inválida. Reintenta la consulta.')
  return data as T[]
}
export function createCommercialRepository(client: SupabaseClient): CommercialRepository {
  async function rpc<T>(name: string, input: Record<string, unknown> = {}): Promise<T> {
    const { data, error } = await client.rpc(name, input)
    fail(error)
    return data as T
  }
  async function identity(owner: string) {
    const { data, error } = await client.auth.getUser()
    fail(error)
    if (!data.user || data.user.id !== owner) throw new CommercialError('El pendiente pertenece a otra identidad. Ingresa con su cuenta para enviarlo.', 'access')
  }
  function path(owner: string, visit: string, photo: LocalPhoto) {
    const extension = photo.mime === 'image/jpeg' ? 'jpg' : photo.mime === 'image/png' ? 'png' : 'webp'
    return `${owner}/${visit}/${photo.id}.${extension}`
  }
  return {
    async catalogue() {
      const value = await rpc<Catalogue>('commercial_catalogue')
      if (!value || !['products', 'activities', 'categories', 'chains'].every(key => Array.isArray(value[key as keyof Catalogue]))) throw Error('Catálogo no disponible. Reintenta con conexión.')
      return value
    },
    async search(name, offset = 0) { return rows<Pharmacy>(await rpc('commercial_search_pharmacies', { search_name: name, page_offset: offset })) },
    async history(offset = 0) { return rows<VisitHistory>(await rpc('commercial_own_history', { page_offset: offset })) },
    async createPharmacy(owner, pharmacy) {
      const problem = validatePharmacy(pharmacy)
      if (problem) throw new CommercialError(problem, 'validation')
      await identity(owner)
      const id = await rpc<string>('commercial_create_pharmacy', { pharmacy })
      if (id !== pharmacy.id) throw Error('El servidor no confirmó la farmacia. Conservamos el pendiente.')
      return id
    },
    async submit(owner: string, submission: Submission, photos: LocalPhoto[]) {
      const problem = validateSubmission(submission)
      if (problem) throw new CommercialError(problem, 'validation')
      await identity(owner)
      const receipt = await rpc<string>('commercial_submit_visit', { submission })
      if (receipt !== submission.visit_id) throw Error('Respuesta de guardado inválida; la visita sigue pendiente.')
      for (const photo of photos) {
        // Revalidate before each network write; a different logged-in user must never send this data.
        await identity(owner)
        const status = await client.from('commercial_photos').select('state').eq('id', photo.id).eq('visit_id', receipt).single()
        fail(status.error)
        if (status.data?.state === 'ready') continue
        if (status.data?.state !== 'pending') throw Error('La reserva de la fotografía no está confirmada. Conservamos el pendiente.')
        const result = await client.storage.from('mapeo-commercial').upload(path(owner, receipt, photo), photo.blob, { upsert: false, contentType: photo.mime, cacheControl: '0' })
        if (result.error) {
          // The upload may already exist after a lost response or a concurrent tab.
          // Only the backend's metadata/ownership verification can acknowledge it.
          try { await rpc('commercial_finish_photo', { photo_id: photo.id }); continue }
          catch (error) {
            if (error instanceof CommercialError && error.code === 'access') throw error
            throw Error('Visita recibida; falta enviar una fotografía privada. Reintenta la sincronización.')
          }
        }
        await rpc('commercial_finish_photo', { photo_id: photo.id })
      }
      await identity(owner)
      const acknowledged = await rpc<boolean>('commercial_visit_acknowledged', { visit_id: receipt })
      if (acknowledged !== true) throw Error('La visita aún tiene fotografías sin confirmar. Conservamos los archivos para reintentar.')
      return receipt
    },
    async photoUrl(photoId) { return rpc<string>('commercial_photo_path', { photo_id: photoId }).then(async objectPath => {
      const { data, error } = await client.storage.from('mapeo-commercial').createSignedUrl(objectPath, 60)
      fail(error)
      if (!data?.signedUrl) throw Error('No se pudo abrir la fotografía privada.')
      return data.signedUrl
    }) },
  }
}
