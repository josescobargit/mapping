import { useEffect, useRef, useState } from 'react'
import { dateTime, labels, number } from './domain'
import { OfficeSkeleton } from './OfficeSkeleton'
import type { OfficeRepository, OfficeVisit, Page, PharmacyDetail as Detail } from './types'

type Props = { backLabel?: string; selectedVisitId?: string; revision?: number; onLocated?: (latitude:number|null,longitude:number|null)=>void; id: string; asOf?: string; repo: OfficeRepository; back: () => void; denied: (error: unknown) => void }
export function PharmacyDetail({ backLabel='Volver a farmacias', id, asOf, repo, back, denied, selectedVisitId, revision = 0, onLocated }: Props) {
  const [detail, setDetail] = useState<Detail | null>(null), [history, setHistory] = useState<Page<OfficeVisit> | null>(null)
  const [loading, setLoading] = useState(true), [moreBusy, setMoreBusy] = useState(false), [error, setError] = useState(''), [retry, setRetry] = useState(0)
  const [selectedVisit,setSelectedVisit]=useState<OfficeVisit|null>(null)
  const heading = useRef<HTMLHeadingElement>(null), loadController = useRef<AbortController | null>(null)
  useEffect(() => {
    const abort = new AbortController(); loadController.current = abort
    queueMicrotask(() => { if (!abort.signal.aborted) { setLoading(true); setError(''); setDetail(null); setHistory(null); setSelectedVisit(null) } })
    Promise.all([repo.detail(id, asOf, 0, abort.signal), repo.history(id, null, abort.signal),selectedVisitId?repo.visit(selectedVisitId,abort.signal):Promise.resolve(null)]).then(([data, visits, exact]) => {
      if (!abort.signal.aborted) { if(exact&&exact.pharmacy_id!==id)throw Error('Visita de otra farmacia');setDetail(data);setHistory(visits);setSelectedVisit(exact) }
    }).catch(e => { if (!abort.signal.aborted) { denied(e); setError('No se pudo consultar esta farmacia. Vuelve a intentar.') } }).finally(() => { if (!abort.signal.aborted) setLoading(false) })
    return () => abort.abort()
  }, [id, asOf, repo, denied, retry, selectedVisitId, revision])
  const [focusOrigin]=useState(()=>document.activeElement)
  const focusedId = detail?.pharmacy.id
  useEffect(() => { if (focusedId&&(document.activeElement===document.body||document.activeElement===focusOrigin)) heading.current?.focus() }, [focusedId,focusOrigin])
  async function moreHistory() {
    if (!history?.has_more || moreBusy) return
    setMoreBusy(true); setError('')
    const abort = loadController.current
    try { const next = await repo.history(id, history.cursor, abort?.signal); if (!abort?.signal.aborted) setHistory({ ...next, items: [...history.items, ...next.items] }) }
    catch (e) { if (!abort?.signal.aborted) { denied(e); setError('No se pudieron cargar más visitas. Reintenta; el historial mostrado se conserva.') } }
    finally { if (!abort?.signal.aborted) setMoreBusy(false) }
  }
  async function moreProducts() {
    if (!detail?.products_has_more || moreBusy) return
    setMoreBusy(true); setError('')
    const abort = loadController.current
    try { const next = await repo.detail(id, asOf, detail.products.length, abort?.signal); if (!abort?.signal.aborted) setDetail({ ...next, products: [...detail.products, ...next.products] }) }
    catch (e) { if (!abort?.signal.aborted) { denied(e); setError('No se pudieron cargar más productos. Reintenta.') } }
    finally { if (!abort?.signal.aborted) setMoreBusy(false) }
  }
  const pharmacy = detail?.pharmacy
  useEffect(()=>{if(pharmacy)onLocated?.(pharmacy.latitude,pharmacy.longitude)},[pharmacy,onLocated])
  return <section className="office-detail" aria-label="Detalle de farmacia" aria-busy={loading}>
    <div className="office-side-heading"><button onClick={back}>{backLabel}</button></div>
    {loading && <OfficeSkeleton kind="detail" label={selectedVisitId?"Consultando establecimiento, visita seleccionada e historial…":"Consultando establecimiento e historial…"} rows={3}/>}
    {error && <div className="office-error" role="alert"><p>{error}</p><button onClick={() => setRetry(value => value + 1)}>Reintentar detalle</button></div>}
    {detail && pharmacy && <>
      <div className="office-detail-heading"><h2 ref={heading} tabIndex={-1}>{pharmacy.name}</h2><p>{pharmacy.city}, {pharmacy.province}</p><p>{pharmacy.chain_label}</p></div>
      {selectedVisit&&<section className="operations-selected-visit" aria-label="Visita seleccionada"><h3>Visita seleccionada</h3><Visit visit={selectedVisit} repo={repo} denied={denied} highlighted/></section>}
      {pharmacy.latitude===null&&<p className="office-help">Esta farmacia aún no tiene coordenadas maestras ni marcador. El GPS de sus visitas se conserva por separado y no cambia su ubicación principal.</p>}
      <dl className="office-facts"><div><dt>Dirección o referencia</dt><dd>{pharmacy.address || 'Sin referencia registrada'}</dd></div>
        <div><dt>Ubicación principal</dt><dd>{pharmacy.latitude === null ? 'Sin coordenadas. Incluida en listados y estadísticas.' : `${pharmacy.latitude.toFixed(6)}, ${pharmacy.longitude!.toFixed(6)}`}</dd></div>
        {pharmacy.latitude !== null && <div><dt>Captura inicial</dt><dd>{pharmacy.initial_captured_at ? dateTime(pharmacy.initial_captured_at) : 'Sin fecha de captura'} · {pharmacy.initial_accuracy === null ? 'Precisión no registrada' : `${number(Math.round(pharmacy.initial_accuracy))} m de precisión`}</dd></div>}
        <div><dt>Registrada por</dt><dd>{pharmacy.created_by_name} · {dateTime(pharmacy.created_at)}</dd></div>
        <div><dt>Última visita</dt><dd>{detail.last_visit_at ? dateTime(detail.last_visit_at) : 'Sin visitas registradas'}</dd></div>
      </dl>
      <section className="office-detail-section"><h3>Disponibilidad por producto y sabor</h3><p className="office-help">Última revisión conocida{asOf ? ` hasta ${asOf}` : ''}. Una visita sin revisión conserva el estado anterior.</p>
        {detail.products.length === 0 && <p>No hay productos en el catálogo.</p>}
        <div className="office-current-products">{detail.products.map(product => <article key={product.id}>
          <h4>{product.label}{!product.active && <small> · Catálogo inactivo</small>}</h4>
          <span className={`office-status office-status-${product.availability}`}><i className={`office-point office-point-${product.availability}`} aria-hidden="true" />{labels[product.availability]}</span>
          <p>{product.verified_at ? dateTime(product.verified_at) : 'Sin revisión registrada'}{product.worker_name ? ` · ${product.worker_name}` : ''}</p>
          {product.client_clock_suspect && <p className="office-clock-note">Hora del dispositivo por revisar.</p>}
        </article>)}</div>
        {detail.products_has_more && <button disabled={moreBusy} onClick={() => void moreProducts()}>Cargar más productos</button>}
      </section>
      <section className="office-detail-section"><h3>Historial completo <span>({number(detail.visit_count)} visitas)</span></h3><p className="office-help">Incluye todas las visitas, independientemente de los filtros del panel. Horarios UTC−5.</p>
        {history?.items.length === 0 && <p>Aún no hay visitas registradas para esta farmacia.</p>}
        {history?.items.filter(v=>v.id!==selectedVisit?.id).map(visit => <Visit key={visit.id} visit={visit} repo={repo} denied={denied} />)}
        {history?.has_more && <button disabled={moreBusy} onClick={() => void moreHistory()}>{moreBusy ? 'Consultando…' : 'Cargar más visitas'}</button>}
        {history && <p className="office-help">{number(history.items.length)} de {number(detail.visit_count)} visitas.</p>}
      </section>
    </>}
  </section>
}
function Visit({ visit, repo, denied, highlighted=false }: { highlighted?:boolean; visit: OfficeVisit; repo: OfficeRepository; denied: (error: unknown) => void }) {
  return <details className="office-visit" data-visit-id={visit.id} open={highlighted||undefined}><summary><strong><time dateTime={visit.recorded_at}>{dateTime(visit.recorded_at)}</time></strong><span>{visit.worker_name}</span><span>{visit.reviews.length} revisiones · {visit.activities.length} actividades · {visit.photos.length} fotos</span></summary>
    <div className="office-visit-body"><dl className="office-facts">
      <div><dt>Visita</dt><dd><code title={visit.id}>{visit.id.slice(0, 8)}</code></dd></div>
      <div><dt>GPS de esta visita</dt><dd>{visit.latitude.toFixed(6)}, {visit.longitude.toFixed(6)} · {number(Math.round(visit.accuracy))} m</dd></div>
      <div><dt>Captura GPS</dt><dd>{dateTime(visit.captured_at)}</dd></div><div><dt>Recibida</dt><dd><time dateTime={visit.received_at}>{dateTime(visit.received_at)}</time></dd></div>
    </dl>
    {visit.client_clock_suspect && <p className="office-clock-note">Hora del dispositivo por revisar. Se conserva la fecha declarada y la recepción del servidor.</p>}
    <h4>Productos revisados</h4>{visit.reviews.length ? <ul>{visit.reviews.map((review, index) => <li key={index}>{review.product_label}{review.proposal ? ' (propuesta)' : ''}<span className={`office-status office-status-${review.availability}`}>{labels[review.availability]}</span></li>)}</ul> : <p>No se revisaron productos en esta visita.</p>}
    <h4>Actividades</h4>{visit.activities.length ? <ul>{visit.activities.map(activity => <li key={activity.id}>{activity.label}</li>)}</ul> : <p>Sin actividades registradas.</p>}
    <h4>Observaciones</h4>{visit.observation_category_label ? <p>{visit.observation_category_label}{visit.observation_comment ? ` · ${visit.observation_comment}` : ''}</p> : <p>Sin observación registrada.</p>}
    {visit.photos.map((photo, index) => <PrivatePhoto key={photo.id} id={photo.id} ready={photo.state === 'ready'} index={index + 1} repo={repo} denied={denied} />)}
    </div>
  </details>
}
function PrivatePhoto({ id, ready, index, repo, denied }: { id: string; ready: boolean; index: number; repo: OfficeRepository; denied: (error: unknown) => void }) {
  const [url, setUrl] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  return <div className="office-private-photo">{!ready ? <p>Foto {index}: pendiente de confirmación.</p> : <button disabled={busy} onClick={async () => {
    setBusy(true); setError('')
    try { const next = await repo.photoUrl(id); if (mounted.current) setUrl(next) }
    catch (e) { if (mounted.current) { denied(e); setError('No se pudo autorizar la fotografía. Reintenta con tu sesión vigente.') } }
    finally { if (mounted.current) setBusy(false) }
  }}>{busy ? 'Autorizando…' : `Ver fotografía privada ${index}`}</button>}{error && <p role="alert">{error}</p>}
    {url && <img src={url} alt={`Fotografía privada ${index} de esta visita`} onError={() => { setUrl(''); setError('El enlace venció o no se pudo cargar. Vuelve a abrir la fotografía.') }} />}
  </div>
}
