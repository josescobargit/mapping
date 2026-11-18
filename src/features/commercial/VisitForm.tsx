import { commercialErrorMessage } from './storage-errors'
import { PharmacyIdentifier } from './PharmacyIdentifier'
import { FieldIcon } from './FieldIcon'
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
  const [selected, setSelected] = useState<Pharmacy | null>(null), [creating, setCreating] = useState(true)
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
  const heading = useRef<HTMLHeadingElement>(null), submitting = useRef(false)
  useEffect(() => { heading.current?.focus() }, [step])
  useEffect(() => { if (!error) return; const frame = requestAnimationFrame(() => { errorRef.current?.focus(); errorRef.current?.scrollIntoView({ block: 'center', behavior: 'instant' }) }); return () => cancelAnimationFrame(frame) }, [error])

  function newPharmacy(): NewPharmacy {
    return { id: pharmacyId, name: form.name.trim(), province: form.province.trim(), city: form.city.trim(), address: form.address.trim(),
      chain_kind: form.chain === 'independent' ? 'independent' : form.chain === 'other' ? 'other' : 'catalogue',
      chain_id: ['independent', 'other'].includes(form.chain) ? null : form.chain,
      chain_proposal: form.chain === 'other' ? form.chain_proposal.trim() : '', initial_location: gps }
  }
  function visitSubmission(): Submission | null {
    if (!gps || !creating && !selected) return null
    const reviewed: Review[] = Object.entries(reviews).map(([product_id, availability]) => ({ product_id, availability: availability as Availability, proposal: null }))
    if (other) reviewed.push({ product_id: null, proposal: { name: proposal.name.trim(), variant: proposal.variant.trim(), presentation: proposal.presentation.trim() }, availability: otherAvailability as Availability })
    return { visit_id: visitId, pharmacy_id: creating ? pharmacyId : selected!.id,
      new_pharmacy: creating ? newPharmacy() : selected?.pending_creation ?? null, gps, recorded_at: new Date().toISOString(), reviews: reviewed, activity_ids: activityIds,
      observation: { category_id: categoryId || null, comment: comment.trim() }, photos: photos.map(({ id, mime, bytes, sha256 }) => ({ id, mime, bytes, sha256 })) }
  }
  function next() {
    setError('')
    if (step === 1) {
      if (!creating && !selected) { setError('Identifica la farmacia o registra un establecimiento nuevo.'); return }
      if (creating) {
        if (!form.chain) { setError('Elige la cadena de la farmacia o marca Independiente.'); return }
        const problem = validatePharmacy({ ...newPharmacy(), initial_location: null })
        if (problem) { setError(problem); return }
      }
      const problem = gpsProblem(gps)
      if (problem) { setError(problem); return }
    }
    if (step === 2 && (Object.values(reviews).some(value => !value) || (other && (!otherAvailability || proposal.name.trim().length < 2)))) {
      setError('Indica disponibilidad de cada producto marcado y completa el producto propuesto.'); return
    }
    if (step === 2) { const value = visitSubmission(); const problem = value ? validateSubmission(value) : 'Identifica la farmacia y confirma el GPS.'; if (problem) { setError(problem); return } }
    setStep(step + 1)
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
    const submission = visitSubmission()
    if (!submission) { setError('Identifica la farmacia y confirma el GPS.'); setStep(1); submitting.current = false; setBusy(false); return }
    const validation = validateSubmission(submission)
    if (validation) { setError(validation); submitting.current = false; setBusy(false); return }
    try {
      await save(submission, photos, creating ? form.name.trim() : selected!.name)
      setSelected(null); setCreating(true); setForm(emptyPharmacy()); setGps(null)
      setReviews({}); setOther(false); setProposal({ name: '', variant: '', presentation: '' }); setOtherAvailability('')
      setActivityIds([]); setCategoryId(''); setComment(''); setPhotos([]); setPharmacyId(crypto.randomUUID()); setVisitId(crypto.randomUUID()); setStep(1)
    } catch (e) { setError(commercialErrorMessage(e, 'No se pudo guardar. Conservamos los campos; reintenta.')) }
    finally { submitting.current = false; setBusy(false) }
  }
  async function saveOnlyPharmacy() {
    if (submitting.current || preview) return
    if (!form.chain) { setError('Elige la cadena de la farmacia o marca Independiente.'); return }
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
    <ol className="commercial-steps" aria-label="Pasos de la visita">{['Farmacia y GPS', 'Registro comercial', 'Revisar y guardar'].map((name, index) =>
      <li key={name} aria-current={step === index + 1 ? 'step' : undefined}><span>{index + 1}</span><span>{name}</span></li>)}</ol>
    <div className="commercial-context"><span className="commercial-step-label">Paso {step} de 3</span><strong>{creating ? form.name || 'Farmacia nueva' : selected?.name || 'Selecciona una farmacia'}</strong>
      {selected && !creating && <p className="commercial-context-location">{selected.city} · {selected.chain_label}{selected.address ? ` · ${selected.address}` : ''}</p>}
      <span>{gps?.confirmed_at ? `GPS confirmado · precisión ${Math.round(gps.accuracy)} m` : 'GPS pendiente de confirmar'}</span></div>
    <form onSubmit={event => { event.preventDefault(); if (step === 3) void submit(); else next() }}>
      <fieldset disabled={busy} className="commercial-fields">
        <legend className="visually-hidden">Registro de visita</legend>
        <h2 ref={heading} tabIndex={-1}>{step === 1 ? '¿Qué farmacia visitas?' : step === 2 ? 'Registro comercial' : 'Revisar y guardar'}</h2>
        {busy && <p role="status" className="commercial-progress">{busyLabel}</p>}
        {error && <p role="alert" className="commercial-alert" tabIndex={-1} ref={errorRef}>{error}</p>}
        {step === 1 && <>
          <PharmacyIdentifier pharmacy={selected} name={form.name} chain={form.chain} online={online} search={search} chains={catalogue.chains}
            onName={name => setForm(current => ({ ...current, name }))}
            onChain={(chain, chainName) => setForm(current => {
              // Choosing a chain starts the name with it ("Cruz Azul …"); leaving a chain removes an untouched prefix.
              const untouched = !current.name.trim() || catalogue.chains.some(c => c.name === current.name.trim())
              const isCatalogue = Boolean(chainName) && chain !== 'independent' && chain !== 'other'
              return { ...current, chain, name: untouched ? (isCatalogue ? chainName + ' ' : '') : current.name }
            })}
            select={pharmacy => { setSelected(pharmacy); setCreating(false); setGps(null); setError('') }}
            clear={() => { setSelected(null); setCreating(true); setGps(null); setError('') }} />
          {creating && <section className="field-new-pharmacy-data" aria-label="Datos del establecimiento nuevo">
            <h3>Es un establecimiento nuevo</h3>
            {form.chain === 'other' && <label>Nombre de la cadena<input required minLength={2} maxLength={160} value={form.chain_proposal} onChange={e => setForm({ ...form, chain_proposal: e.target.value })} /><small className="commercial-help">Queda para revisión; no cambia el catálogo.</small></label>}
            <div className="commercial-two"><label>Provincia<input required minLength={2} maxLength={120} value={form.province} onChange={e => setForm({ ...form, province: e.target.value })} /></label>
              <label>Ciudad<input required minLength={2} maxLength={120} value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} /></label></div>
            <label>Dirección o referencia <span className="commercial-optional">(opcional)</span><input maxLength={500} value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} /></label>
            <details className="field-extra-options"><summary>Guardar solo la farmacia, sin visita</summary><button className="field-tertiary" type="button" disabled={preview} onClick={() => void saveOnlyPharmacy()}>Guardar solo farmacia</button><p className="commercial-help">Guarda únicamente la ficha. La visita siempre necesita un GPS confirmado.</p></details>
          </section>}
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
          <section className="commercial-section"><h3>Productos revisados</h3>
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
          <p className="commercial-help">Puedes registrar una visita sin productos si realizaste al menos una actividad.</p>
          </section>
          <section className="commercial-section"><h3>Actividades realizadas</h3>{catalogue.activities.map(activity => <label className="commercial-check" key={activity.id}><input type="checkbox" checked={activityIds.includes(activity.id)} onChange={e => setActivityIds(current => e.target.checked ? [...current, activity.id] : current.filter(id => id !== activity.id))} />{activity.name}</label>)}
            {!catalogue.activities.length && <p>Administración aún no configuró actividades. Para guardar, debes haber revisado al menos un producto.</p>}</section>
          <section className="commercial-section"><h3>Observación <span className="commercial-optional">(opcional)</span></h3>
            <label>Categoría<select value={categoryId} onChange={e => { setCategoryId(e.target.value); if (!e.target.value) setComment('') }}><option value="">Sin observación</option>{catalogue.categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
            {categoryId && <><label>Comentario <span className="commercial-optional">(opcional)</span><textarea aria-describedby="visit-comment-count" rows={4} maxLength={2000} value={comment} onChange={e => setComment(e.target.value)} /></label><small id="visit-comment-count" className="commercial-help">{comment.length} de 2000 caracteres</small></>}
            {!catalogue.categories.length && <p className="commercial-help">Las categorías están pendientes de configuración. Puedes guardar sin observación.</p>}</section>
          <section className="commercial-section"><h3>Fotografías privadas <span className="commercial-optional">(opcional)</span></h3>
            <label className="commercial-photo-picker"><FieldIcon kind="camera" />Tomar fotografía<input aria-label="Tomar fotografía" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={e => { void addPhotos(e.target.files); e.target.value = '' }} /></label><label className="commercial-photo-picker"><FieldIcon kind="plus" />Agregar fotografías<input aria-label="Agregar fotografías" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => { void addPhotos(e.target.files); e.target.value = '' }} /></label><p className="commercial-help">Hasta 5 fotos JPEG, PNG o WebP de 5 MiB cada una.</p>
            {photos.map((photo, index) => <div className="commercial-photo-row" key={photo.id}><PhotoPreview photo={photo} number={index + 1} /><div><span>Foto {index + 1} · {(photo.bytes / 1024).toFixed(0)} KiB</span><button className="field-tertiary" type="button" onClick={() => setPhotos(current => current.filter(p => p.id !== photo.id))}><FieldIcon kind="close" />Quitar foto {index + 1}</button></div></div>)}</section>
        </>}
        {step === 3 && <>
          <VisitReview pharmacy={creating ? { name: form.name, city: form.city, address: form.address, chain_label: form.chain === 'independent' ? 'Independiente' : form.chain === 'other' ? form.chain_proposal : catalogue.chains.find(c => c.id === form.chain)?.name || 'Cadena registrada' } : selected!} catalogue={catalogue} reviews={reviews} proposal={proposal} other={other} otherAvailability={otherAvailability} activityIds={activityIds} categoryId={categoryId} comment={comment} gps={gps} photos={photos} edit={value => { setStep(value); setError('') }} />
          {preview && <p role="status">Evaluación visual: el envío está deshabilitado y no hay conexión a una base de datos.</p>}
        </>}
        <div className="commercial-form-actions">{step > 1 && <button className="field-secondary" type="button" onClick={() => { setStep(step - 1); setError('') }}><FieldIcon kind="back" />Volver</button>}
          <button className="button primary" type="submit" disabled={busy || (step === 3 && preview)}>{busy ? busyLabel : step < 3 ? 'Continuar' : 'Guardar visita'}{!busy && <FieldIcon kind={step < 3 ? 'next' : 'check'} />}</button></div>
      </fieldset>
    </form>
  </div>
}
