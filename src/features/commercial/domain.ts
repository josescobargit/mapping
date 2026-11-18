import type { GpsReading, LocalPhoto, NewPharmacy, Submission } from './types'

export const PHOTO_LIMIT = 5 * 1024 * 1024
export const PHOTO_COUNT_LIMIT = 5
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
export const isId = (value: string) => uuid.test(value)
const timestamp = (value: string) => Number.isFinite(Date.parse(value))

export function validGps(gps: GpsReading | null): gps is GpsReading {
  return gps !== null && Number.isFinite(gps.latitude) && Math.abs(gps.latitude) <= 90 &&
    Number.isFinite(gps.longitude) && Math.abs(gps.longitude) <= 180 &&
    Number.isFinite(gps.accuracy) && gps.accuracy >= 0 && gps.accuracy < 100000 && timestamp(gps.captured_at)
}
export function gpsProblem(gps: GpsReading | null): string | null {
  if (!validGps(gps)) return 'Obtén una lectura GPS válida para completar la visita.'
  if (!gps.confirmed_at || !timestamp(gps.confirmed_at)) return gps.accuracy > 50
    ? 'La precisión supera 50 m. Reintenta o confirma expresamente esta lectura.'
    : 'Confirma la ubicación capturada antes de continuar.'
  return null
}
export function validatePharmacy(value: NewPharmacy): string | null {
  if (!isId(value.id)) return 'Identificador de farmacia inválido.'
  for (const [label, text, max] of [['nombre', value.name, 160], ['provincia', value.province, 120], ['ciudad', value.city, 120]] as const) {
    if (text.trim().length < 2 || text.length > max) return `Revisa el ${label} de la farmacia.`
  }
  if (value.address.length > 500) return 'La dirección admite hasta 500 caracteres.'
  if (value.chain_kind === 'catalogue' && (!value.chain_id || !isId(value.chain_id))) return 'Selecciona una cadena del catálogo.'
  if (value.chain_kind === 'other' && (value.chain_proposal.trim().length < 2 || value.chain_proposal.length > 160)) return 'Escribe el nombre de la cadena propuesta.'
  if (value.initial_location && gpsProblem(value.initial_location)) return 'La ubicación inicial debe estar confirmada.'
  return null
}
export function validateSubmission(value: Submission): string | null {
  if (!isId(value.visit_id) || !isId(value.pharmacy_id)) return 'Selecciona una farmacia válida.'
  if (value.new_pharmacy) {
    const problem = validatePharmacy(value.new_pharmacy)
    if (problem) return problem
    if (value.new_pharmacy.id !== value.pharmacy_id) return 'La farmacia no coincide con la visita.'
  }
  const gps = gpsProblem(value.gps)
  if (gps) return gps
  if (!timestamp(value.recorded_at)) return 'Fecha de registro inválida.'
  if (!value.reviews.length && !value.activity_ids.length) return 'Revisa al menos un producto o selecciona una actividad realizada.'
  if (value.reviews.length > 100 || value.activity_ids.length > 50) return 'Hay demasiados productos o actividades en esta visita.'
  const products = new Set<string>()
  for (const review of value.reviews) {
    if (!['disponible', 'agotado', 'no_comercializa'].includes(review.availability)) return 'Selecciona disponibilidad para cada producto revisado.'
    if (review.product_id) {
      if (!isId(review.product_id) || review.proposal || products.has(review.product_id)) return 'Revisa los productos seleccionados; no se permiten repeticiones.'
      products.add(review.product_id)
    } else if (!review.proposal || review.proposal.name.trim().length < 2 || review.proposal.name.length > 160 ||
      review.proposal.variant.length > 160 || review.proposal.presentation.length > 160) return 'Completa el nombre del producto propuesto.'
  }
  if (new Set(value.activity_ids).size !== value.activity_ids.length || value.activity_ids.some(id => !isId(id))) return 'Actividades inválidas o repetidas.'
  if (value.observation.comment.length > 2000) return 'La observación admite hasta 2000 caracteres.'
  if (value.observation.category_id && !isId(value.observation.category_id)) return 'Categoría de observación inválida.'
  if (value.observation.comment.trim() && !value.observation.category_id) return 'Selecciona una categoría para la observación.'
  if (value.photos.length > PHOTO_COUNT_LIMIT || new Set(value.photos.map(p => p.id)).size !== value.photos.length) return 'Puedes adjuntar hasta cinco fotografías diferentes.'
  for (const photo of value.photos) if (!isId(photo.id) || !['image/jpeg', 'image/png', 'image/webp'].includes(photo.mime) ||
    !Number.isInteger(photo.bytes) || photo.bytes <= 0 || photo.bytes > PHOTO_LIMIT || !/^[a-f0-9]{64}$/.test(photo.sha256)) return 'Fotografía inválida: usa JPEG, PNG o WebP de hasta 5 MiB.'
  return null
}
export function captureGps(geolocation: Geolocation | undefined = globalThis.navigator?.geolocation): Promise<GpsReading> {
  if (!geolocation) return Promise.reject(Error('GPS no disponible. Abre la aplicación en un navegador con permiso de ubicación.'))
  return new Promise((resolve, reject) => geolocation.getCurrentPosition(position => {
    if (!Number.isFinite(position.timestamp) || Math.abs(position.timestamp - Date.now()) > 60000) {
      reject(Error('La lectura GPS no tiene una fecha reciente válida. Revisa la fecha del dispositivo y vuelve a obtener ubicación.')); return
    }
    const gps: GpsReading = { latitude: position.coords.latitude, longitude: position.coords.longitude,
      accuracy: position.coords.accuracy, captured_at: new Date(position.timestamp).toISOString(), confirmed_at: null }
    if (!validGps(gps)) reject(Error('La lectura GPS no es válida. Reintenta.'))
    else resolve(gps)
  }, error => reject(Error(error.code === 1 ? 'Permite el acceso a ubicación y vuelve a intentar.' : 'No se pudo obtener ubicación. Reintenta en un lugar con mejor señal.')),
  { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }))
}
export async function prepareCommercialPhoto(file: File): Promise<LocalPhoto> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size <= 0 || file.size > PHOTO_LIMIT) throw Error('Selecciona JPEG, PNG o WebP de hasta 5 MiB.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const match = file.type === 'image/jpeg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
    : file.type === 'image/png' ? [137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => bytes[i] === b)
      : String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  if (!match) throw Error('El contenido de la fotografía no coincide con su formato. Selecciona otra imagen.')
  const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))).map(b => b.toString(16).padStart(2, '0')).join('')
  return { id: crypto.randomUUID(), mime: file.type as LocalPhoto['mime'], bytes: file.size, sha256, blob: file }
}
export function productLastObservations<T extends { recorded_at: string; received_at: string; id: string; commercial_reviews: { product_id: string | null }[] }>(visits: T[]) {
  const latest = new Map<string, { visit: T; review: T['commercial_reviews'][number] }>()
  const sorted = [...visits].sort((a, b) => b.recorded_at.localeCompare(a.recorded_at) || b.received_at.localeCompare(a.received_at) || b.id.localeCompare(a.id))
  for (const visit of sorted) for (const review of visit.commercial_reviews) if (review.product_id && !latest.has(review.product_id)) latest.set(review.product_id, { visit, review })
  return latest
}
