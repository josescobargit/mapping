import { commercialErrorMessage } from './storage-errors'
import { PhotoPreview } from './PhotoPreview'
import { VisitReview } from './VisitReview'
import { useFieldViewport } from './useFieldViewport'
import { useEffect, useRef, useState } from 'react'
import { captureGps, gpsProblem, PHOTO_COUNT_LIMIT, prepareCommercialPhoto, validatePharmacy, validateSubmission } from './domain'
import type { Availability, Catalogue, GpsReading, LocalPhoto, NewPharmacy, Pharmacy, Review, Submission } from './types'
import { availabilityLabels } from './types'

type Props = {
  catalogue: Catalogue; search: (name: string, offset?: number) => Promise<Pharmacy[]>; online: boolean
  save: (submission: Submission, photos: LocalPhoto[], pharmacyName: string) => Promise<void>; preview?: boolean
  savePharmacy: (pharmacy: NewPharmacy) => Promise<void>
}
type NewForm = { name: string; province: string; city: string; address: string; chain: string; chain_proposal: string }
const emptyPharmacy = (): NewForm => ({ name: '', province: '', city: '', address: '', chain: 'independent', chain_proposal: '' })
const productLabel = (p: { name: string; variant: string; presentation: string }) => [p.name, p.variant, p.presentation].filter(Boolean).join(' · ')

export function VisitForm({ catalogue, search, online, save, savePharmacy, preview = false }: Props) {
  const [step, setStep] = useState(1)
  const [query, setQuery] = useState(''), [results, setResults] = useState<Pharmacy[]>([])
  const [searched, setSearched] = useState(false), [offset, setOffset] = useState(0), [hasMore, setHasMore] = useState(false)
  const [selected, setSelected] = useState<Pharmacy | null>(null), [creating, setCreating] = useState(false)
  const [form, setForm] = useState<NewForm>(emptyPharmacy)
  const [pharmacyId, setPharmacyId] = useState(() => crypto.randomUUID()), [visitId, setVisitId] = useState(() => crypto.randomUUID())
  const [gps, setGps] = useState<GpsReading | null>(null)
  const [reviews, setReviews] = useState<Record<string, Availability | ''>>({})
  const [other, setOther] = useState(false), [proposal, setProposal] = useState({ name: '', variant: '', presentation: '' })
  const [otherAvailability, setOtherAvailability] = useState<Availability | ''>('')
  const [activityIds, setActivityIds] = useState<string[]>([])
  const [categoryId, setCategoryId] = useState(''), [comment, setComment] = useState('')
  const [photos, setPhotos] = useState<LocalPhoto[]>([])
  const [busy, setBusy] = useState(false), [busyLabel, setBusyLabel] = useState('Procesando…'), [error, setError] = useState('')
  const viewportRef = useFieldViewport(), errorRef = useRef<HTMLParagraphElement>(null)
  const heading = useRef<HTMLHeadingElement>(null), submitting = useRef(false), searchSequence = useRef(0)
  useEffect(() => { heading.current?.focus() }, [step])
  useEffect(() => { if (!error) return; const frame = requestAnimationFrame(() => { errorRef.current?.focus(); errorRef.current?.scrollIntoView({ block: 'center', behavior: 'instant' }) }); return () => cancelAnimationFrame(frame) }, [error])

  function newPharmacy(): NewPharmacy {
    return { id: pharmacyId, name: form.name.trim(), province: form.province.trim(), city: form.city.trim(), address: form.address.trim(),
      chain_kind: form.chain === 'independent' ? 'independent' : form.chain === 'other' ? 'other' : 'catalogue',
      chain_id: ['independent', 'other'].includes(form.chain) ? null : form.chain,
      chain_proposal: form.chain === 'other' ? form.chain_proposal.trim() : '', initial_location: gps }
  }
  function next() {
    setError('')
    if (step === 1) {
      if (!creating && !selected) { setError('Busca y selecciona una farmacia o registra una nueva.'); return }
      if (creating) {
        const problem = validatePharmacy({ ...newPharmacy(), initial_location: null })
        if (problem) { setError(problem); return }
      }
      const problem = gpsProblem(gps)
      if (problem) { setError(problem); return }
    }
    if (step === 2 && (Object.values(reviews).some(value => !value) || (other && (!otherAvailability || proposal.name.trim().length < 2)))) {
      setError('Indica disponibilidad de cada producto marcado y completa el producto propuesto.'); return
    }
    setStep(step + 1)
  }
  async function find(more = false) {
    if (query.trim().length < 2) { setError('Escribe al menos dos letras del nombre de la farmacia.'); return }
    const sequence = ++searchSequence.current
    setError(''); setBusyLabel('Buscando farmacias…'); setBusy(true)
    try {
      const page = more ? offset + 25 : 0
      const found = await search(query.trim(), page)
      if (sequence !== searchSequence.current) return
      setResults(current => more ? [...current, ...found] : found)
      setOffset(page); setHasMore(found.length === 25); setSearched(true)
    } catch (e) { if (sequence === searchSequence.current) setError(e instanceof Error ? e.message : 'No se pudo buscar. Reintenta.') }
    finally { if (sequence === searchSequence.current) setBusy(false) }
  }
  async function locate() {
    setError(''); setBusyLabel('Obteniendo ubicación…'); setBusy(true); setGps(null)
    try {
      setGps(preview ? { latitude: -0.18, longitude: -78.48, accuracy: 51, captured_at: new Date().toISOString(), confirmed_at: null } : await captureGps())
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo obtener GPS. Reintenta.') }
    finally { setBusy(false) }
  }
  async function addPhotos(files: FileList | null) {
    if (!files?.length) return
    setError(''); setBusyLabel('Preparando fotografías…'); setBusy(true)
    try {
      if (photos.length + files.length > PHOTO_COUNT_LIMIT) throw Error('Puedes adjuntar hasta cinco fotografías de 5 MiB cada una.')
      const prepared = await Promise.all([...files].map(prepareCommercialPhoto))
      setPhotos(current => [...current, ...prepared])
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo preparar la foto. Vuelve a seleccionarla.') }
    finally { setBusy(false) }
  }
  async function submit() {
    if (submitting.current || preview) return
    const problem = gpsProblem(gps)
    if (problem || !gps) { setError(problem ?? 'Obtén la ubicación.'); setStep(1); return }
    if (!creating && !selected) { setError('Selecciona una farmacia.'); setStep(1); return }
    if (Object.values(reviews).some(value => !value) || (other && !otherAvailability)) { setError('Completa disponibilidad de los productos revisados.'); setStep(2); return }
    submitting.current = true; setBusyLabel('Guardando en este dispositivo…'); setBusy(true); setError('')
    const reviewed: Review[] = Object.entries(reviews).map(([product_id, availability]) => ({ product_id, availability: availability as Availability, proposal: null }))
    if (other) reviewed.push({ product_id: null, proposal: { name: proposal.name.trim(), variant: proposal.variant.trim(), presentation: proposal.presentation.trim() }, availability: otherAvailability as Availability })
    const submission: Submission = { visit_id: visitId, pharmacy_id: creating ? pharmacyId : selected!.id,
      new_pharmacy: creating ? newPharmacy() : selected?.pending_creation ?? null, gps, recorded_at: new Date().toISOString(), reviews: reviewed, activity_ids: activityIds,
      observation: { category_id: categoryId || null, comment: comment.trim() }, photos: photos.map(({ id, mime, bytes, sha256 }) => ({ id, mime, bytes, sha256 })) }
    const validation = validateSubmission(submission)
    if (validation) { setError(validation); submitting.current = false; setBusy(false); return }
    try {
      await save(submission, photos, creating ? form.name.trim() : selected!.name)
      setQuery(''); setResults([]); setSearched(false); setSelected(null); setCreating(false); setForm(emptyPharmacy()); setGps(null)
      setReviews({}); setOther(false); setProposal({ name: '', variant: '', presentation: '' }); setOtherAvailability('')
      setActivityIds([]); setCategoryId(''); setComment(''); setPhotos([]); setPharmacyId(crypto.randomUUID()); setVisitId(crypto.randomUUID()); setStep(1)
    } catch (e) { setError(commercialErrorMessage(e, 'No se pudo guardar. Conservamos los campos; reintenta.')) }
    finally { submitting.current = false; setBusy(false) }
  }
  async function saveOnlyPharmacy() {
    if (submitting.current || preview) return
    const value = { ...newPharmacy(), initial_location: gps?.confirmed_at ? gps : null }
    const problem = validatePharmacy(value)
    if (problem) { setError(problem); return }
    submitting.current = true; setBusyLabel('Guardando en este dispositivo…'); setBusy(true); setError('')
    try {
      await savePharmacy(value)
      setSelected({ id: value.id, name: value.name, city: value.city, province: value.province, address: value.address,
        chain_label: form.chain === 'independent' ? 'Independiente' : form.chain === 'other' ? form.chain_proposal : catalogue.chains.find(c => c.id === form.chain)?.name ?? '', pending_creation: value })
      setCreating(false); setPharmacyId(crypto.randomUUID())
    } catch (e) { setError(commercialErrorMessage(e, 'No se pudo guardar. Conservamos los campos.')) }
    finally { submitting.current = false; setBusy(false) }
  }
  return <div className="commercial-visit-form" ref={viewportRef} aria-busy={busy}>
    <ol className="commercial-steps" aria-label="Pasos de la visita">{['Farmacia y GPS', 'Productos', 'Actividad y cierre'].map((name, index) =>
      <li key={name} aria-current={step === index + 1 ? 'step' : undefined}><span>{index + 1}</span><span>{name}</span></li>)}</ol>
    <div className="commercial-context"><span className="commercial-step-label">Paso {step} de 3</span><strong>{creating ? form.name || 'Farmacia nueva' : selected?.name || 'Selecciona una farmacia'}</strong>
      {selected && !creating && <p className="commercial-context-location">{selected.city} · {selected.chain_label}{selected.address ? ` · ${selected.address}` : ''}</p>}
      <span>{gps?.confirmed_at ? `GPS confirmado · precisión ${Math.round(gps.accuracy)} m` : 'GPS pendiente de confirmar'}</span></div>
    <form onSubmit={event => { event.preventDefault(); if (step === 3) void submit(); else next() }}>
      <fieldset disabled={busy} className="commercial-fields">
        <legend className="visually-hidden">Registro de visita</legend>
        <h2 ref={heading} tabIndex={-1}>{step === 1 ? '¿Qué farmacia visitas?' : step === 2 ? '¿Qué productos revisaste?' : '¿Qué hiciste en la visita?'}</h2>
        {busy && <p role="status" className="commercial-progress">{busyLabel}</p>}
        {error && <p role="alert" className="commercial-alert" tabIndex={-1} ref={errorRef}>{error}</p>}
        {step === 1 && <>
          <div className="commercial-mode"><button type="button" aria-pressed={!creating} onClick={() => { setCreating(false); setError('') }}>Buscar farmacia</button>
            <button type="button" aria-pressed={creating} onClick={() => { searchSequence.current++; setCreating(true); setSelected(null); setGps(null); setError('') }}>Registrar nueva</button></div>
          {!creating ? <>
            <label>Nombre de la farmacia<input value={query} maxLength={160} autoComplete="off" enterKeyHint="search" onChange={e => { searchSequence.current++; setQuery(e.target.value); setSearched(false); setHasMore(false) }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void find() } }} /></label>
            <button type="button" onClick={() => void find()}>Buscar</button>
            {!online && <p className="commercial-help">Sin conexión: la búsqueda incluye solo farmacias consultadas anteriormente en este dispositivo. Puedes registrar una nueva si no la encuentras.</p>}
            {selected && !searched && <div className="commercial-selected-pharmacy"><strong>{selected.name}</strong><span>{selected.city} · {selected.chain_label}</span><span>{selected.address || 'Sin dirección o referencia'}</span><button type="button" onClick={() => setSearched(true)}>Cambiar farmacia</button></div>}
            {searched && <div className="commercial-results" aria-label="Resultados de farmacias">{results.map(p => <button type="button" key={p.id} aria-pressed={selected?.id === p.id} onClick={() => { setSelected(p); setSearched(false); setGps(null); setError('') }}><strong>{p.name}</strong><span>{p.city}, {p.province}</span><span>{p.address || 'Sin dirección o referencia'} · {p.chain_label}</span></button>)}
              {!results.length && <p>No encontramos farmacias con ese nombre. Puedes registrar una nueva.</p>}
              {hasMore && <button type="button" onClick={() => void find(true)}>Ver más resultados</button>}</div>}
          </> : <>
            <p>Puedes crear la farmacia junto con la visita o guardar solo su ficha. Puede haber varios establecimientos muy cercanos; cada uno conserva su propia ficha.</p>
            <label>Nombre<input required minLength={2} maxLength={160} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
            <div className="commercial-two"><label>Provincia<input required minLength={2} maxLength={120} value={form.province} onChange={e => setForm({ ...form, province: e.target.value })} /></label>
              <label>Ciudad<input required minLength={2} maxLength={120} value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} /></label></div>
            <label>Dirección o referencia <span className="commercial-optional">(opcional)</span><input maxLength={500} value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} /></label>
            <label>Cadena<select value={form.chain} onChange={e => setForm({ ...form, chain: e.target.value })}><option value="independent">Independiente</option>{catalogue.chains.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}<option value="other">Otra: proponer nombre</option></select></label>
            {form.chain === 'other' && <label>Nombre de cadena propuesta<input required minLength={2} maxLength={160} value={form.chain_proposal} onChange={e => setForm({ ...form, chain_proposal: e.target.value })} /><small>Queda en esta ficha para revisión; no cambia el catálogo.</small></label>}
            <div className="commercial-section"><button type="button" disabled={preview} onClick={() => void saveOnlyPharmacy()}>Guardar solo farmacia</button><p className="commercial-help">Puedes guardar la ficha sin GPS. Para completar una visita sí necesitarás obtener y confirmar ubicación.</p></div>
          </>}
          {(creating || selected) && <section className="commercial-gps" aria-label="Ubicación de esta visita"><h3>Ubicación de esta visita</h3>
            <p>{preview ? 'Lectura ficticia para revisar la pantalla; no utiliza la ubicación del dispositivo.' : 'Captura el GPS desde la farmacia y confirma la lectura.'}</p><button type="button" onClick={() => void locate()}>{busy && busyLabel === 'Obteniendo ubicación…' ? busyLabel : preview ? 'Usar GPS ficticio' : gps ? 'Obtener otra lectura' : 'Obtener ubicación'}</button>
            {gps && <><p role="status">{gps.confirmed_at ? 'Ubicación confirmada. ' : 'Ubicación capturada; falta confirmar. '}Precisión reportada: <strong>{Math.round(gps.accuracy)} m</strong> · Captura {new Date(gps.captured_at).toLocaleTimeString('es-EC', { timeZone: 'America/Guayaquil' })}</p>
              {gps.accuracy > 50 && <p className="commercial-alert" role="status">La precisión supera 50 m. Puedes reintentar o confirmar esta lectura.</p>}
              <label className="commercial-check"><input type="checkbox" checked={Boolean(gps.confirmed_at)} onChange={e => { setGps({ ...gps, confirmed_at: e.target.checked ? new Date().toISOString() : null }); setError('') }} />{gps.accuracy > 50 ? 'Confirmo usar esta lectura con precisión mayor de 50 m' : 'Confirmo usar esta ubicación para la visita'}</label></>}
            {error.includes('Permite el acceso a ubicación') && <p className="commercial-help">Activa Ubicación en los permisos de este sitio en Safari o Chrome y vuelve a pulsar Obtener ubicación.</p>}
            <p className="commercial-help">{creating ? 'El GPS confirmado será la ubicación inicial de esta farmacia.' : 'Este GPS se guarda en la visita. La ubicación principal de la farmacia se conserva.'}</p>
          </section>}
        </>}
        {step === 2 && <>
          <p>Marca solo lo que revisaste y elige su disponibilidad. Lo demás queda sin información.</p>
          {!catalogue.products.length && <p className="commercial-help">Aún no hay productos configurados. Puedes proponer uno en «Otro» o continuar para registrar una actividad.</p>}
          <p className="commercial-selection-count" role="status">{Object.keys(reviews).length + Number(other)} seleccionados para revisar</p>
          <div className="commercial-products">{catalogue.products.map(product => <div className="commercial-product" data-reviewed={reviews[product.id] !== undefined} key={product.id}>
            <label className="commercial-check"><input type="checkbox" aria-label={productLabel(product)} checked={reviews[product.id] !== undefined} onChange={e => setReviews(current => { const next = { ...current }; if (e.target.checked) next[product.id] = ''; else delete next[product.id]; return next })} /><span><strong>{product.name}</strong><span className="commercial-product-variant">{[product.variant, product.presentation].filter(Boolean).join(' · ') || 'Sin variante declarada'}</span></span></label>
            {reviews[product.id] !== undefined && <label className="commercial-availability">Estado observado<select aria-label={`Disponibilidad de ${productLabel(product)}`} required value={reviews[product.id]} onChange={e => setReviews({ ...reviews, [product.id]: e.target.value as Availability })}><option value="">Selecciona disponibilidad</option>{Object.entries(availabilityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}
          </div>)}</div>
          <label className="commercial-check"><input type="checkbox" checked={other} onChange={e => setOther(e.target.checked)} />Otro producto o sabor: proponer</label>
          {other && <div className="commercial-proposal"><label>Producto propuesto<input required minLength={2} maxLength={160} value={proposal.name} onChange={e => setProposal({ ...proposal, name: e.target.value })} /></label>
            <div className="commercial-two"><label>Sabor o variante <span className="commercial-optional">(opcional)</span><input maxLength={160} value={proposal.variant} onChange={e => setProposal({ ...proposal, variant: e.target.value })} /></label><label>Presentación <span className="commercial-optional">(opcional)</span><input maxLength={160} value={proposal.presentation} onChange={e => setProposal({ ...proposal, presentation: e.target.value })} /></label></div>
            <label>Disponibilidad del producto propuesto<select required value={otherAvailability} onChange={e => setOtherAvailability(e.target.value as Availability)}><option value="">Selecciona disponibilidad</option>{Object.entries(availabilityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><p className="commercial-help">La propuesta queda vinculada a esta visita para revisión administrativa.</p></div>}
          <p className="commercial-help">Puedes continuar sin productos si registrarás al menos una actividad.</p>
        </>}
        {step === 3 && <>
          <section className="commercial-section"><h3>Actividades realizadas</h3>{catalogue.activities.map(activity => <label className="commercial-check" key={activity.id}><input type="checkbox" checked={activityIds.includes(activity.id)} onChange={e => setActivityIds(current => e.target.checked ? [...current, activity.id] : current.filter(id => id !== activity.id))} />{activity.name}</label>)}
            {!catalogue.activities.length && <p>Administración aún no configuró actividades. Para guardar, debes haber revisado al menos un producto.</p>}</section>
          <section className="commercial-section"><h3>Observación <span className="commercial-optional">(opcional)</span></h3>
            <label>Categoría<select value={categoryId} onChange={e => { setCategoryId(e.target.value); if (!e.target.value) setComment('') }}><option value="">Sin observación</option>{catalogue.categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
            {categoryId && <><label>Comentario <span className="commercial-optional">(opcional)</span><textarea aria-describedby="visit-comment-count" rows={4} maxLength={2000} value={comment} onChange={e => setComment(e.target.value)} /></label><small id="visit-comment-count" className="commercial-help">{comment.length} de 2000 caracteres</small></>}
            {!catalogue.categories.length && <p className="commercial-help">Las categorías están pendientes de configuración. Puedes guardar sin observación.</p>}</section>
          <section className="commercial-section"><h3>Fotografías privadas <span className="commercial-optional">(opcional)</span></h3>
            <label className="commercial-photo-picker">Tomar fotografía<input aria-label="Tomar fotografía" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={e => { void addPhotos(e.target.files); e.target.value = '' }} /></label><label className="commercial-photo-picker">Agregar fotografías<input aria-label="Agregar fotografías" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => { void addPhotos(e.target.files); e.target.value = '' }} /></label><p className="commercial-help">Hasta 5 fotos JPEG, PNG o WebP de 5 MiB cada una.</p>
            {photos.map((photo, index) => <div className="commercial-photo-row" key={photo.id}><PhotoPreview photo={photo} number={index + 1} /><div><span>Foto {index + 1} · {(photo.bytes / 1024).toFixed(0)} KiB</span><button type="button" onClick={() => setPhotos(current => current.filter(p => p.id !== photo.id))}>Quitar foto {index + 1}</button></div></div>)}</section>
          <VisitReview pharmacy={creating ? { name: form.name, city: form.city, address: form.address, chain_label: form.chain === 'independent' ? 'Independiente' : form.chain === 'other' ? form.chain_proposal : catalogue.chains.find(c => c.id === form.chain)?.name || 'Cadena registrada' } : selected!} catalogue={catalogue} reviews={reviews} proposal={proposal} other={other} otherAvailability={otherAvailability} activityIds={activityIds} categoryId={categoryId} comment={comment} gps={gps} photoCount={photos.length} edit={value => { setStep(value); setError('') }} />
          {preview && <p role="status">Evaluación visual: el envío está deshabilitado y no hay conexión a una base de datos.</p>}
        </>}
        <div className="commercial-form-actions">{step > 1 && <button type="button" onClick={() => { setStep(step - 1); setError('') }}>Anterior</button>}
          <button className="button primary" type="submit" disabled={busy || (step === 3 && preview)}>{busy ? busyLabel : step < 3 ? 'Continuar' : 'Guardar visita'}</button></div>
      </fieldset>
    </form>
  </div>
}
