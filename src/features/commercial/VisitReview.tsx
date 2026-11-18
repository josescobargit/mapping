import { PhotoPreview } from './PhotoPreview'
import type { Availability, Catalogue, GpsReading, LocalPhoto } from './types'
import { availabilityLabels } from './types'

type Props = {
  pharmacy: { name: string; city: string; address: string; chain_label: string }
  catalogue: Catalogue; reviews: Record<string, Availability | ''>
  proposal: { name: string; variant: string; presentation: string }; other: boolean; otherAvailability: Availability | ''
  activityIds: string[]; categoryId: string; comment: string; gps: GpsReading | null; photos: LocalPhoto[]
  edit: (step: number) => void
}
export function VisitReview({ pharmacy, catalogue, reviews, proposal, other, otherAvailability, activityIds, categoryId, comment, gps, photos, edit }: Props) {
  const photoCount = photos.length
  const productCount = Object.keys(reviews).length + Number(other)
  const label = (p: { name: string; variant: string; presentation: string }) => [p.name, p.variant, p.presentation].filter(Boolean).join(' · ')
  return <section className="commercial-review-summary" aria-label="Resumen de la visita">
    <h3>Resumen de la visita</h3>
    <p>Revisa lo observado antes de guardar. Puedes volver y corregirlo.</p>
    <div className="commercial-review-heading"><h4>Farmacia</h4><button className="field-secondary" type="button" onClick={() => edit(1)}>Editar farmacia y GPS</button></div>
    <strong>{pharmacy.name}</strong><p>{pharmacy.city} · {pharmacy.chain_label}</p><p>{pharmacy.address || 'Sin dirección o referencia'}</p>
    <div className="commercial-review-heading"><h4>Productos revisados · {productCount}</h4><button className="field-secondary" type="button" onClick={() => edit(2)}>Editar información</button></div>
    {Object.entries(reviews).map(([id, state]) => {
      const product = catalogue.products.find(p => p.id === id)
      return <div className="commercial-review-product" key={id}><span>{product ? label(product) : 'Producto seleccionado del catálogo'}</span><strong>{state ? availabilityLabels[state] : 'Falta elegir disponibilidad'}</strong></div>
    })}
    {other && <div className="commercial-review-product"><span>{label(proposal)} · Propuesta</span><strong>{otherAvailability ? availabilityLabels[otherAvailability] : 'Falta elegir disponibilidad'}</strong></div>}
    {!productCount && <p>Sin productos revisados. Para guardar, selecciona al menos una actividad realizada.</p>}
    <h4>Actividades · {activityIds.length}</h4>
    {activityIds.length ? <ul>{activityIds.map(id => <li key={id}>{catalogue.activities.find(a => a.id === id)?.name || 'Actividad seleccionada'}</li>)}</ul> : <p>Sin actividades seleccionadas.</p>}
    <h4>Observación</h4><p>{categoryId ? catalogue.categories.find(c => c.id === categoryId)?.name || 'Categoría seleccionada' : 'Sin observación'}</p>
    {categoryId && comment.trim() && <p className="commercial-review-comment">{comment.trim()}</p>}
    <h4>GPS de esta visita</h4><p>{gps?.confirmed_at ? `Ubicación confirmada · precisión ${Math.round(gps.accuracy)} m${gps.accuracy > 50 ? ' · precisión baja aceptada' : ''}` : 'Falta obtener y confirmar la ubicación'}</p>
    <h4>Fotografías · {photoCount}</h4><p>{photoCount ? `${photoCount} ${photoCount === 1 ? 'foto adjunta' : 'fotos adjuntas'} · envío privado` : 'Sin fotografías; son opcionales.'}</p>
    {!!photos.length && <div className="commercial-review-photos">{photos.map((photo, index) => <PhotoPreview key={photo.id} photo={photo} number={index + 1} />)}</div>}
    <p className="commercial-help">Se guardará una visita nueva en este dispositivo. El envío al servidor se confirma en Mis visitas. Las visitas anteriores se conservan.</p>
  </section>
}
