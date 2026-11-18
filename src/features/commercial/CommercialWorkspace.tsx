import { commercialErrorMessage } from './storage-errors'
import type { ReactNode } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Brand } from '../../components/Brand'
import { VisitForm } from './VisitForm'
import { CommercialIndexedStore } from './storage'
import { CommercialSynchronizer, enqueuePharmacy, enqueueVisit } from './sync'
import type { Catalogue, CommercialRepository, CommercialStore, PendingVisit, Pharmacy, VisitHistory } from './types'
import { availabilityLabels, queueLabels } from './types'
import './commercial.css'

const defaultStore = new CommercialIndexedStore()
const date = (value: string) => new Date(value).toLocaleString('es-EC', { timeZone: 'America/Guayaquil' })
const errorText = commercialErrorMessage
type Props = {
  accountLinks?: ReactNode; owner: string; expiresAt: number; repo: CommercialRepository; logout: () => void
  store?: CommercialStore; preview?: boolean; sessionUnverified?: boolean; verify?: () => void
}
export function CommercialWorkspace({ owner, expiresAt, repo, logout, accountLinks, store = defaultStore, preview = false, sessionUnverified = false, verify }: Props) {
  const [networkOnline, setNetworkOnline] = useState(() => globalThis.navigator?.onLine !== false)
  const online = networkOnline && !sessionUnverified
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null), [cache, setCache] = useState<Pharmacy[]>([])
  const [queue, setQueue] = useState<PendingVisit[]>([]), [history, setHistory] = useState<VisitHistory[]>([])
  const [tab, setTab] = useState<'new' | 'history'>('new'), [error, setError] = useState(''), [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true), [historyBusy, setHistoryBusy] = useState(false), [historyLoaded, setHistoryLoaded] = useState(false)
  const [hasMoreHistory, setHasMoreHistory] = useState(false), [expired, setExpired] = useState(() => Date.now() >= expiresAt)
  const noticeRef = useRef<HTMLDivElement>(null)
  useEffect(() => { if (!notice) return; const frame = requestAnimationFrame(() => { noticeRef.current?.focus(); noticeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' }) }); return () => cancelAnimationFrame(frame) }, [notice])
  const mounted = useRef(true), authorization = useRef({ owner, online, expiresAt })
  useEffect(() => { authorization.current = { owner, online, expiresAt } }, [owner, online, expiresAt])
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  const readQueue = useCallback(async () => {
    const rows = await store.list(owner)
    if (mounted.current) setQueue(rows)
  }, [store, owner])
  const synchronizer = useRef<CommercialSynchronizer | null>(null)
  useEffect(() => {
    const current = new CommercialSynchronizer(store, repo, actor =>
      mounted.current && authorization.current.owner === actor && authorization.current.online && Date.now() < authorization.current.expiresAt,
    () => { void readQueue().catch(e => { if (mounted.current) setError(errorText(e)) }) })
    synchronizer.current = current
    return () => { synchronizer.current = null }
  }, [repo, store, readQueue])
  const sync = useCallback(async (retryReview = false) => {
    if (preview) return
    try { await synchronizer.current?.send(owner, { retryReview }); await readQueue() }
    catch (e) { if (mounted.current) setError(errorText(e)) }
  }, [owner, readQueue, preview])
  const prepare = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const saved = preview ? null : await store.readCache(owner)
      if (mounted.current && saved) { setCatalogue(saved.catalogue); setCache(saved.pharmacies) }
      if (online || preview) {
        const current = await repo.catalogue()
        if (!preview) await store.cache(owner, current, [])
        if (mounted.current) setCatalogue(current)
      } else if (!saved) throw Error('No hay una copia comercial preparada para esta cuenta. Conéctate para cargar el catálogo antes de trabajar sin conexión.')
      if (!preview) await readQueue()
    } catch (e) { if (mounted.current) setError(errorText(e)) }
    finally { if (mounted.current) setLoading(false) }
  }, [owner, repo, store, preview, readQueue, online])
  useEffect(() => { let active = true; queueMicrotask(() => { if (active) void prepare() }); return () => { active = false } }, [prepare])
  useEffect(() => {
    const changed = () => { setNetworkOnline(navigator.onLine); if (navigator.onLine && sessionUnverified) verify?.() }
    window.addEventListener('online', changed); window.addEventListener('offline', changed)
    const timer = window.setInterval(() => setExpired(Date.now() >= expiresAt), 1000)
    return () => { window.removeEventListener('online', changed); window.removeEventListener('offline', changed); clearInterval(timer) }
  }, [expiresAt, sessionUnverified, verify])
  useEffect(() => {
    if (!online || preview || expired) return
    void sync()
    const timer = window.setInterval(() => { void sync() }, 30000)
    return () => clearInterval(timer)
  }, [online, sync, preview, expired])
  useEffect(() => {
    if (preview || !sessionUnverified || !networkOnline || !verify || expired) return
    const timer = window.setInterval(verify, 30000)
    return () => clearInterval(timer)
  }, [sessionUnverified, networkOnline, verify, expired, preview])
  async function search(name: string, offset = 0) {
    const local = queue.flatMap(row => { const p = row.pharmacy_submission ?? row.submission?.new_pharmacy; return p ? [{ id: p.id, name: p.name, city: p.city, province: p.province, address: p.address, chain_label: p.chain_kind === 'catalogue' ? catalogue?.chains.find(c => c.id === p.chain_id)?.name ?? 'Cadena registrada' : p.chain_kind === 'other' ? p.chain_proposal : 'Independiente', pending_creation: p }] : [] })
    if (!online) return [...new Map([...cache, ...local].map(p => [p.id, p])).values()].filter(p => p.name.toLocaleLowerCase('es').includes(name.toLocaleLowerCase('es'))).slice(offset, offset + 25)
    const rows = await repo.search(name, offset)
    if (!preview && catalogue) await store.cache(owner, catalogue, rows)
    setCache(current => [...new Map([...current, ...rows].map(p => [p.id, p])).values()])
    return rows
  }
  async function loadHistory(more = false) {
    if (preview) return
    setHistoryBusy(true); setError('')
    try {
      if (!online) throw Error('El historial del servidor necesita conexión. Consulta los pendientes en «En este dispositivo».')
      const rows = await repo.history(more ? history.length : 0)
      if (mounted.current) { setHistory(current => more ? [...current, ...rows] : rows); setHasMoreHistory(rows.length === 25); setHistoryLoaded(true) }
    } catch (e) { if (mounted.current) setError(errorText(e)) }
    finally { if (mounted.current) setHistoryBusy(false) }
  }
  if (expired) return <main className="commercial-page"><Brand /><h1>Verifica tu sesión</h1><p>La autorización local venció. Los pendientes siguen en este dispositivo y no se enviarán hasta verificar tu cuenta.</p><button onClick={logout}>Volver a ingresar</button></main>
  return <div className="commercial-shell">
    <a className="skip-link" href="#commercial-main" onClick={event => { event.preventDefault(); document.getElementById('commercial-main')?.focus() }}>Saltar al contenido</a>
    <header className="commercial-topbar"><Brand />{accountLinks}<button onClick={logout}>{preview ? 'Salir de evaluación' : 'Cerrar sesión'}</button></header>
    <main id="commercial-main" className="commercial-page" tabIndex={-1}>
      {preview && <p className="commercial-preview" role="status">Evaluación visual · Datos ficticios · Sin conexión a una base de datos</p>}
      {sessionUnverified && <div className="commercial-alert" role="status"><p>No se pudo verificar la sesión con el servidor. Puedes conservar trabajo local mientras siga vigente tu autorización de este dispositivo. El envío espera una nueva verificación.</p><button onClick={verify}>Verificar sesión</button></div>}
      <div className="commercial-title"><h1>{tab === 'new' ? 'Registrar visita' : 'Mis visitas'}</h1><span className={`commercial-connection ${online ? '' : 'commercial-disconnected'}`} role="status">{online ? 'Con conexión' : 'Sin conexión · respaldo local'}</span></div>
      <nav className="commercial-navigation field-visit-navigation" aria-label="Impulsación">{tab === 'history' ? <button className="field-secondary" onClick={() => setTab('new')}>Registrar visita</button> : <button className="field-tertiary" onClick={() => { setTab('history'); if (!historyLoaded) void loadHistory() }}>Mis visitas{queue.some(q => q.state !== 'synced') ? ` (${queue.filter(q => q.state !== 'synced').length} pendientes)` : ''}</button>}</nav>
      {error && <div className="commercial-alert" role="alert"><p>{error}</p>{!catalogue && <button onClick={() => void prepare()}>Reintentar preparación</button>}</div>}
      {notice && <div className="commercial-notice" role="status" tabIndex={-1} ref={noticeRef}><strong>Último guardado en este dispositivo</strong><p>{notice}</p><div><button onClick={() => { setTab('history'); if (!historyLoaded) void loadHistory() }}>Ver estado de envío</button><button aria-label="Cerrar aviso de guardado" onClick={() => setNotice('')}>Cerrar aviso</button></div></div>}
      {loading && <p role="status">Preparando catálogo y respaldo local…</p>}
      <div hidden={tab !== 'new'}>{catalogue && <VisitForm catalogue={catalogue} search={search} online={online} preview={preview} savePharmacy={async pharmacy => {
        if (preview || Date.now() >= expiresAt) throw Error('Verifica tu sesión antes de guardar.')
        await enqueuePharmacy(store, owner, pharmacy)
        setNotice('Ficha guardada en este dispositivo. Consulta su estado de envío en Mis visitas. Para registrar la visita, confirma su GPS.')
        void readQueue().catch(e => { if (mounted.current) setError(errorText(e)) })
        if (authorization.current.online) void sync()
      }} save={async (submission, photos, name) => {
        if (preview) throw Error('El envío está deshabilitado en la evaluación visual.')
        if (Date.now() >= expiresAt) throw Error('Verifica tu sesión antes de guardar. Los campos se conservan.')
        await enqueueVisit(store, owner, submission, photos, name)
        void readQueue().catch(e => { if (mounted.current) setError(errorText(e)) })
        setNotice('Visita guardada en este dispositivo. Consulta su estado de envío en Mis visitas.')
        setHistoryLoaded(false)
        if (authorization.current.online) void sync()
      }} />}</div>
      {tab === 'history' && <div className="commercial-history">
        <section className="commercial-section"><div className="commercial-section-heading"><h2>En este dispositivo</h2><button onClick={() => void sync(true)} disabled={!online || preview || queue.every(q => q.state === 'synced')}>Reintentar envío</button></div>
          <p className="commercial-help">Los pendientes se envían automáticamente al recuperar conexión con la aplicación abierta. No cierres sesión ni borres los datos del navegador mientras haya trabajo pendiente. Si cierras esta pestaña, vuelve a ingresar con conexión para recuperar los pendientes de esta cuenta.</p>
          {!queue.length && <p>{preview ? 'La evaluación visual no carga registros del dispositivo.' : 'No hay registros guardados en este dispositivo para esta cuenta.'}</p>}
          {queue.map(row => <article key={row.id} className="commercial-queue-row"><div><h3>{row.pharmacy_name}</h3><time>{date(row.created_at)}</time><small>{row.kind === 'pharmacy' ? 'Farmacia' : 'Visita'} {row.id}</small></div>
            <strong className={`commercial-queue-state commercial-state-${row.state}`} role="status">{row.state === 'syncing' && !online ? queueLabels.pending : queueLabels[row.state]}</strong>
            {row.error && <p role="status">{row.error}</p>}{row.state === 'synced' && <p>Envío completo confirmado por el servidor.</p>}</article>)}</section>
        <section className="commercial-section"><div className="commercial-section-heading"><h2>Mis visitas en el servidor</h2><button disabled={!online || historyBusy || preview} onClick={() => void loadHistory()}>Actualizar historial</button></div>
          {preview && <p>El historial real no está conectado en esta evaluación visual.</p>}
          {historyBusy && <p role="status">Consultando tus visitas…</p>}
          {historyLoaded && !history.length && <p>Aún no tienes visitas registradas en el servidor.</p>}
          {history.map(visit => <details key={visit.id} className="commercial-history-row"><summary><strong>{visit.pharmacy_name}</strong><span>{date(visit.recorded_at)}</span></summary>
            <dl><div><dt>Visita</dt><dd>{visit.id}</dd></div><div><dt>GPS de esta visita</dt><dd>{visit.latitude}, {visit.longitude} · precisión {Math.round(visit.accuracy)} m</dd></div><div><dt>Captura GPS</dt><dd>{date(visit.captured_at)}</dd></div><div><dt>Recibida por el servidor</dt><dd>{date(visit.received_at)}</dd></div></dl>
            <h3>Productos revisados</h3>{visit.commercial_reviews.length ? visit.commercial_reviews.map((review, index) => <p key={index}>{review.product_label}{review.proposal ? ' (propuesta)' : ''} · {availabilityLabels[review.availability]}</p>) : <p>Sin productos revisados en esta visita.</p>}
            <h3>Actividades</h3>{visit.commercial_visit_activities.length ? visit.commercial_visit_activities.map(activity => <p key={activity.activity_id}>{activity.activity_label}</p>) : <p>Sin actividades registradas.</p>}
            {visit.observation_category_label && <p>Observación: {visit.observation_category_label}{visit.observation_comment ? ` · ${visit.observation_comment}` : ''}</p>}
            {visit.commercial_photos.map((photo, index) => <PrivatePhoto key={photo.id} id={photo.id} number={index + 1} ready={photo.state === 'ready'} repo={repo} />)}
          </details>)}
          {hasMoreHistory && <button disabled={historyBusy || !online} onClick={() => void loadHistory(true)}>Cargar más visitas propias</button>}</section>
      </div>}
    </main>
    <footer className="commercial-footer">APP MAPEO 2.0 · {preview ? 'Evaluación visual' : import.meta.env.MODE==='pilot-cloud' ? 'Piloto privado · Datos ficticios · Aceptación física pendiente' : 'Prueba aislada · Acceso temporal RC2'}</footer>
  </div>
}
function PrivatePhoto({ id, number, ready, repo }: { id: string; number: number; ready: boolean; repo: CommercialRepository }) {
  const [url, setUrl] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  return <div className="commercial-private-photo">{!ready ? <p>Foto {number}: pendiente de envío.</p> : <button disabled={busy} onClick={async () => {
    setBusy(true); setError('')
    try { const signed = await repo.photoUrl(id); if (mounted.current) setUrl(signed) } catch (e) { if (mounted.current) setError(errorText(e)) }
    finally { if (mounted.current) setBusy(false) }
  }}>{busy ? 'Abriendo…' : `Ver fotografía privada ${number}`}</button>}{error && <p role="alert">{error}</p>}{url && <img src={url} alt={`Evidencia privada ${number} de tu visita`} onError={() => { setUrl(''); setError('No se pudo cargar la foto o el enlace venció. Vuelve a abrirla.') }} />}</div>
}
