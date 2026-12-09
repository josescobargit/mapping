import { useEffect, useRef, useState } from 'react'
import { Panel } from '../../components/Primitives'
import type { Availability, MarkResult, MyZone, NearPoint, PointCatalog, TrackingRepository, VisitInput } from './types'
import { availabilityLabels, distanceM, MARK_MAX_ACCURACY_M } from './types'

type Fix = { latitude: number; longitude: number; accuracy: number }
type Gps = { state: 'waiting' } | { state: 'ok'; fix: Fix } | { state: 'denied' | 'unavailable' | 'insecure' }
type ChainKind = VisitInput['chain_kind']
type Proposal = { name: string; variant: string; presentation: string; availability: Availability | '' }
const MAX_PHOTOS = 5
const emptyProposal = (): Proposal => ({ name: '', variant: '', presentation: '', availability: '' })
const productLabel = (p: { name: string; variant: string; presentation: string }) => [p.name, p.variant, p.presentation].filter(Boolean).join(' · ')

/** La impulsadora registra la visita donde está parada: farmacia, productos, actividades, nota y fotos. */
export function MarkPoint({ repo }: { repo: TrackingRepository }) {
  const [gps, setGps] = useState<Gps>(() => !window.isSecureContext ? { state: 'insecure' } : !navigator.geolocation ? { state: 'unavailable' } : { state: 'waiting' })
  const [catalog, setCatalog] = useState<PointCatalog>({ products: [], activities: [], categories: [], chains: [] })
  const [zones, setZones] = useState<MyZone[]>([]), [zone, setZone] = useState('')
  const [near, setNear] = useState<NearPoint | null>(null)
  const [chainKind, setChainKind] = useState<ChainKind>('independent'), [chainId, setChainId] = useState(''), [chainProposal, setChainProposal] = useState('')
  const [name, setName] = useState(''), [address, setAddress] = useState('')
  const [reviews, setReviews] = useState<Record<string, Availability | ''>>({})
  const [other, setOther] = useState(false), [proposal, setProposal] = useState<Proposal>(emptyProposal)
  const [activities, setActivities] = useState<string[]>([])
  const [category, setCategory] = useState(''), [note, setNote] = useState('')
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([])
  const [busy, setBusy] = useState(''), [error, setError] = useState(''), [saved, setSaved] = useState<MarkResult | null>(null)
  const key = useRef(crypto.randomUUID()), checkedAt = useRef<Fix | null>(null), top = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    void repo.myZones().then(z => { if (alive) { setZones(z); if (z.length === 1) setZone(z[0]!.id) } }).catch(() => {})
    void repo.catalog().then(c => { if (alive) setCatalog(c) }).catch(() => { if (alive) setError('No se pudo cargar el catálogo. Puedes registrar la visita igual.') })
    return () => { alive = false }
  }, [repo])
  useEffect(() => {
    if (!window.isSecureContext || !navigator.geolocation) return
    // Seguimos leyendo el GPS para quedarnos con la mejor precisión mientras está en pantalla.
    const watch = navigator.geolocation.watchPosition(p => setGps(prev => {
      const fix = { latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: Number.isFinite(p.coords.accuracy) ? p.coords.accuracy : 9999 }
      return prev.state === 'ok' && prev.fix.accuracy < fix.accuracy && prev.fix.accuracy <= 15 && distanceM(prev.fix, fix) < 15 ? prev : { state: 'ok', fix }
    }), e => setGps({ state: e.code === 1 ? 'denied' : 'unavailable' }), { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 })
    return () => navigator.geolocation.clearWatch(watch)
  }, [])
  const fix = gps.state === 'ok' ? gps.fix : null
  // ¿Ya hay una farmacia registrada aquí? Se consulta al tener GPS y al moverse más de 10 m.
  useEffect(() => {
    if (!fix || (checkedAt.current && distanceM(checkedAt.current, fix) < 10)) return
    checkedAt.current = fix
    let alive = true
    void repo.near(fix.latitude, fix.longitude).then(n => { if (alive) setNear(n) })
    return () => { alive = false }
  }, [repo, fix])
  useEffect(() => () => photos.forEach(p => URL.revokeObjectURL(p.url)), [photos])

  const precise = !!fix && fix.accuracy <= MARK_MAX_ACCURACY_M
  const quality = !fix ? '' : fix.accuracy <= 30 ? 'good' : precise ? 'fair' : 'bad'
  const chainName = catalog.chains.find(c => c.id === chainId)?.name ?? ''

  function pickChainKind(kind: ChainKind) {
    setChainKind(kind); setError('')
    if (kind !== 'chain' && catalog.chains.some(c => c.name === name.trim())) setName('')
  }
  function pickChain(id: string) {
    const previous = chainName, next = catalog.chains.find(c => c.id === id)?.name ?? ''
    setChainId(id)
    // Al elegir la cadena, el nombre empieza con ella («Cruz Azul …») si aún no se escribió otro.
    if (!name.trim() || name.trim() === previous) setName(next ? next + ' ' : '')
  }
  function addPhotos(files: FileList | null) {
    if (!files?.length) return
    const list = [...files].filter(f => ['image/jpeg', 'image/png', 'image/webp'].includes(f.type))
    if (list.length < files.length) setError('Usa fotos JPEG, PNG o WebP.')
    setPhotos(current => [...current, ...list.map(file => ({ file, url: URL.createObjectURL(file) }))].slice(0, MAX_PHOTOS))
  }
  function problem(): string {
    if (!fix) return 'Espera la ubicación del GPS.'
    if (!precise) return `El GPS está poco preciso (±${Math.round(fix.accuracy)} m). Espera unos segundos.`
    if (!near) {
      if (chainKind === 'chain' && !chainId) return 'Elige la cadena.'
      if (chainKind === 'other' && chainProposal.trim().length < 2) return 'Escribe el nombre de la cadena.'
      if (!name.trim()) return 'Escribe el nombre de la farmacia.'
      if (zones.length > 1 && !zone) return 'Elige la zona.'
    }
    if (Object.values(reviews).some(v => !v)) return 'Elige la disponibilidad de cada producto marcado.'
    if (other && (proposal.name.trim().length < 2 || !proposal.availability)) return 'Completa el producto propuesto y su disponibilidad.'
    return ''
  }
  async function save() {
    const why = problem(); if (why) { setError(why); return }
    setError(''); setBusy('Guardando…')
    try {
      const products: VisitInput['products'] = Object.entries(reviews).map(([product_id, availability]) => ({ product_id, availability: availability as Availability }))
      if (other) products.push({ product_id: null, name: proposal.name.trim(), variant: proposal.variant.trim(), presentation: proposal.presentation.trim(), availability: proposal.availability as Availability })
      const result = await repo.saveVisit({ key: key.current, latitude: fix!.latitude, longitude: fix!.longitude, accuracy: fix!.accuracy, zone: zone || null,
        name, chain_kind: chainKind, chain_id: chainKind === 'chain' ? chainId : null, chain_proposal: chainKind === 'other' ? chainProposal : '', address,
        products, activity_ids: activities, category_id: category || null, note, photos: photos.map(p => p.file) }, setBusy)
      setSaved(result); key.current = crypto.randomUUID(); checkedAt.current = null
      setNear({ id: result.id, name: result.name, meters: 0, chain: '', address: '', visits: result.visits })
      setChainKind('independent'); setChainId(''); setChainProposal(''); setName(''); setAddress('')
      setReviews({}); setOther(false); setProposal(emptyProposal()); setActivities([]); setCategory(''); setNote(''); setPhotos([])
      top.current?.scrollIntoView({ block: 'start' })
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar la visita.') } finally { setBusy('') }
  }

  return <div className="mark-point" ref={top}>
    <div className="page-heading"><div><h1>Registrar visita</h1><p>Párate en la farmacia, completa los datos y guarda. Si el lugar ya estaba registrado, se cuenta como otra visita.</p></div></div>
    {saved && <p className={`mark-saved${saved.repeat ? ' mark-repeat' : ''}`} role="status">{saved.repeat ? <>⚠ Visita guardada en <b>«{saved.name}»</b>, que ya estaba registrada: van <b>{saved.visits} visitas</b>.</> : <>✓ Visita guardada: <b>{saved.name}</b>.</>}</p>}
    <form className="mark-form" onSubmit={e => { e.preventDefault(); void save() }}>
      <fieldset disabled={!!busy}>
        <Panel title="Ubicación">
          {gps.state === 'waiting' && <p className="mark-gps" role="status">Buscando señal GPS… acepta el permiso si el navegador lo pide.</p>}
          {fix && <p className={`mark-gps mark-${quality}`} role="status"><b>{quality === 'good' ? 'Ubicación lista' : quality === 'fair' ? 'Ubicación aceptable' : 'GPS poco preciso'}</b> · precisión ±{Math.round(fix.accuracy)} m{quality === 'bad' && ` (máximo ${MARK_MAX_ACCURACY_M} m). Espera unos segundos al aire libre.`}</p>}
          {(gps.state === 'denied' || gps.state === 'unavailable' || gps.state === 'insecure') && <p className="mark-gps mark-bad" role="status"><b>Sin ubicación</b> · revisa el aviso de arriba.</p>}
        </Panel>

        <Panel title="¿Qué farmacia visitas?">
          {near ? <div className="mark-near" role="status">
            <p>Estás en <b>«{near.name}»</b>{near.chain ? ` · ${near.chain}` : ''}, ya registrada ({near.visits} {near.visits === 1 ? 'visita' : 'visitas'}).</p>
            <p className="small">Esta visita se sumará a ese lugar. Si no es la misma farmacia, acércate a la puerta de la correcta y espera a que se actualice la ubicación.</p>
          </div> : <>
            <div className="mark-toggle" role="group" aria-label="Tipo de farmacia">
              {([['independent', 'Independiente'], ['chain', 'De una cadena']] as const).map(([k, label]) =>
                <button key={k} type="button" aria-pressed={k === 'chain' ? chainKind !== 'independent' : chainKind === k} onClick={() => pickChainKind(k)}>{label}</button>)}
            </div>
            {chainKind !== 'independent' && <label>Cadena<select required value={chainKind === 'other' ? 'other' : chainId} onChange={e => { if (e.target.value === 'other') { setChainKind('other'); pickChain('') } else { setChainKind('chain'); pickChain(e.target.value) } }}>
              <option value="">Elige la cadena…</option>{catalog.chains.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}<option value="other">Otra cadena (escribir)</option></select></label>}
            {chainKind === 'other' && <label>Nombre de la cadena<input required minLength={2} maxLength={160} value={chainProposal} onChange={e => setChainProposal(e.target.value)} /></label>}
            <label>Nombre de la farmacia<input required maxLength={160} value={name} onChange={e => setName(e.target.value)} placeholder="ej. Farmacia San José" autoComplete="off" /></label>
            <label>Dirección o referencia <span className="mark-optional">(opcional)</span><input maxLength={500} value={address} onChange={e => setAddress(e.target.value)} placeholder="ej. Av. Amazonas y Naciones Unidas" /></label>
            {zones.length > 1 && <label>Zona<select required value={zone} onChange={e => setZone(e.target.value)}><option value="">Elige tu zona…</option>{zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}</select></label>}
          </>}
        </Panel>

        <Panel title="Productos revisados">
          <p className="small">Marca solo lo que revisaste y elige su disponibilidad.</p>
          {!catalog.products.length && <p className="small">Aún no hay productos configurados. Puedes proponer uno en «Otro producto».</p>}
          <div className="mark-products">{catalog.products.map(p => <div className="mark-product" data-on={reviews[p.id] !== undefined} key={p.id}>
            <label className="mark-check"><input type="checkbox" checked={reviews[p.id] !== undefined} onChange={e => setReviews(r => { const next = { ...r }; if (e.target.checked) next[p.id] = ''; else delete next[p.id]; return next })} /><span><b>{p.name}</b>{(p.variant || p.presentation) && <small>{[p.variant, p.presentation].filter(Boolean).join(' · ')}</small>}</span></label>
            {reviews[p.id] !== undefined && <select aria-label={`Disponibilidad de ${productLabel(p)}`} required value={reviews[p.id]} onChange={e => setReviews({ ...reviews, [p.id]: e.target.value as Availability })}><option value="">Disponibilidad…</option>{Object.entries(availabilityLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>}
          </div>)}</div>
          <label className="mark-check"><input type="checkbox" checked={other} onChange={e => setOther(e.target.checked)} /><span>Otro producto o sabor: proponer</span></label>
          {other && <div className="mark-proposal">
            <label>Producto<input required minLength={2} maxLength={160} value={proposal.name} onChange={e => setProposal({ ...proposal, name: e.target.value })} /></label>
            <label>Sabor o variante <span className="mark-optional">(opcional)</span><input maxLength={160} value={proposal.variant} onChange={e => setProposal({ ...proposal, variant: e.target.value })} /></label>
            <label>Presentación <span className="mark-optional">(opcional)</span><input maxLength={160} value={proposal.presentation} onChange={e => setProposal({ ...proposal, presentation: e.target.value })} /></label>
            <label>Disponibilidad<select required value={proposal.availability} onChange={e => setProposal({ ...proposal, availability: e.target.value as Availability })}><option value="">Disponibilidad…</option>{Object.entries(availabilityLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          </div>}
        </Panel>

        <Panel title="Actividades realizadas">
          {catalog.activities.length ? catalog.activities.map(a => <label className="mark-check" key={a.id}><input type="checkbox" checked={activities.includes(a.id)} onChange={e => setActivities(cur => e.target.checked ? [...cur, a.id] : cur.filter(x => x !== a.id))} /><span>{a.name}</span></label>)
            : <p className="small">Aún no hay actividades configuradas.</p>}
        </Panel>

        <Panel title="Observación y notas">
          {catalog.categories.length > 0 && <label>Categoría <span className="mark-optional">(opcional)</span><select value={category} onChange={e => setCategory(e.target.value)}><option value="">Sin categoría</option>{catalog.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
          <label>Notas <span className="mark-optional">(opcional)</span><textarea rows={4} maxLength={2000} value={note} onChange={e => setNote(e.target.value)} placeholder="Lo que viste o te dijeron en la farmacia" /></label>
          <small className="small">{note.length} de 2000 caracteres</small>
        </Panel>

        <Panel title="Fotos">
          <div className="mark-photo-actions">
            <label className="button">Tomar foto<input className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={photos.length >= MAX_PHOTOS} onChange={e => { addPhotos(e.target.files); e.target.value = '' }} /></label>
            <label className="button">Elegir de la galería<input className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={photos.length >= MAX_PHOTOS} onChange={e => { addPhotos(e.target.files); e.target.value = '' }} /></label>
          </div>
          <p className="small">Hasta {MAX_PHOTOS} fotos. Son privadas: solo las ve tu supervisor.</p>
          {photos.length > 0 && <div className="mark-photos">{photos.map((p, i) => <figure key={p.url}><img src={p.url} alt={`Foto ${i + 1}`} /><button type="button" onClick={() => setPhotos(cur => cur.filter(x => x !== p))}>Quitar</button></figure>)}</div>}
        </Panel>

        {error && <p role="alert" className="mark-error">{error}</p>}
        <button className="button primary mark-button" disabled={!!busy || !precise}>{busy || 'Guardar visita'}</button>
      </fieldset>
    </form>
  </div>
}
