import { useEffect, useRef, useState, type ReactNode } from 'react'
import type * as Leaflet from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { MapPoint, TeamPositions, TrackingRepository, VisitDetail } from './types'
import { ago, availabilityLabels, freshness } from './types'

const REFRESH_MS = 15_000
const labels = { live: 'En línea', recent: 'Hace poco', stale: 'Sin señal', none: 'Sin ubicación' } as const
type Layers = { live: boolean; stores: boolean }
type MapRef = { L: typeof Leaflet; map: Leaflet.Map; live: Leaflet.LayerGroup; stores: Leaflet.LayerGroup; fitted: boolean }

function popup(lines: (string | [string, string])[]) {
  const box = document.createElement('div'); box.className = 'ops-popup'
  lines.forEach((line, i) => {
    if (Array.isArray(line)) { const a = document.createElement('a'); a.href = line[1]; a.textContent = line[0]; box.append(a); return }
    const el = document.createElement(i === 0 ? 'strong' : 'p'); el.textContent = line; box.append(el)
  })
  return box
}
function el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string) { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (className) e.className = className; return e }
/** Ficha del punto: datos de la farmacia y detalle de sus últimas visitas (fotos bajo demanda). */
function pointPopup(pt: MapPoint, role: string, repo: TrackingRepository) {
  const box = el('div', undefined, 'ops-popup ops-point')
  box.append(el('strong', pt.name), el('p', [pt.chain, `Zona ${pt.zone}`].filter(Boolean).join(' · ')))
  if (pt.address && !pt.address.startsWith('Marcado en campo')) box.append(el('p', pt.address))
  box.append(el('p', pt.visits === 0 ? 'Sin visitas registradas' : pt.visits === 1 ? '1 visita' : `${pt.visits} visitas al mismo lugar`, pt.visits > 1 ? 'ops-repeat-text' : undefined))
  const visit = (v: VisitDetail, i: number) => {
    const d = el('details'); if (i === 0) d.open = true
    d.append(el('summary', `${v.by} · ${time(v.at)}`))
    if (v.products.length) { const ul = el('ul'); v.products.forEach(x => ul.append(el('li', `${x.name}${x.proposed ? ' (propuesto)' : ''}: ${availabilityLabels[x.availability]}`, `av-${x.availability}`))); d.append(el('b', 'Productos'), ul) }
    if (v.activities.length) d.append(el('b', 'Actividades'), el('p', v.activities.join(', ')))
    if (v.category || v.note) d.append(el('b', 'Notas'), el('p', [v.category, v.note].filter(Boolean).join(' — ')))
    if (v.photos.length) {
      const strip = el('div', undefined, 'ops-photos'); d.append(el('b', `Fotos (${v.photos.length})`), strip)
      const show = () => { if (strip.childElementCount) return; v.photos.forEach(path => { const a = el('a'); a.target = '_blank'; a.rel = 'noreferrer'; const img = el('img'); img.alt = 'Foto de la visita'; a.append(img); strip.append(a); void repo.photoUrl(path).then(url => { img.src = url; a.href = url }).catch(() => { a.replaceWith(el('span', 'Foto no disponible')) }) }) }
      if (d.open) queueMicrotask(show); d.addEventListener('toggle', () => { if (d.open) show() })
    }
    if (!v.products.length && !v.activities.length && !v.note && !v.category && !v.photos.length) d.append(el('p', 'Sin detalles registrados.'))
    return d
  }
  pt.last_visits.forEach((v, i) => box.append(visit(v, i)))
  const link = el('a', 'Ver local'); link.href = `#/${role}/locales/${pt.id}`; box.append(link)
  return box
}
const time = (iso: string) => new Date(iso).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** Un solo mapa: dónde están las impulsadoras ahora y los puntos que marcaron. */
export function OperationsMap({ repo, role }: { repo: TrackingRepository; role: string }) {
  const [team, setTeam] = useState<TeamPositions | null>(null)
  const [points, setPoints] = useState<MapPoint[]>([])
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const [ready, setReady] = useState(false)
  const [layers, setLayers] = useState<Layers>({ live: true, stores: true })
  const container = useRef<HTMLDivElement>(null)
  const ref = useRef<MapRef | null>(null)

  // Impulsadoras: se actualiza sola.
  useEffect(() => {
    let alive = true
    const fail = (e: unknown) => { if (alive) setError(e instanceof Error ? e.message : 'No se pudo cargar.') }
    const load = () => { repo.team().then(d => { if (alive) { setTeam(d); setNow(Date.now()) } }).catch(fail); repo.points().then(d => { if (alive) setPoints(d) }).catch(fail) }
    void load(); const timer = setInterval(() => void load(), REFRESH_MS)
    return () => { alive = false; clearInterval(timer) }
  }, [repo])
  useEffect(() => {
    let disposed = false
    void import('leaflet').then(L => {
      if (disposed || !container.current) return
      const map = L.map(container.current, { scrollWheelZoom: false, maxZoom: 19 }).setView([-1.8, -78.2], 6)
      // Impulsadoras siempre por encima de los puntos.
      map.createPane('ops-live').style.zIndex = '650'
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>' }).addTo(map)
      ref.current = { L, map, stores: L.layerGroup().addTo(map), live: L.layerGroup().addTo(map), fitted: false }
      setReady(true)
    })
    return () => { disposed = true; ref.current?.map.remove(); ref.current = null }
  }, [])

  // Capa: puntos. Con 2 o más visitas se señalan en rojo con el número de visitas.
  useEffect(() => {
    const r = ref.current; if (!r) return
    r.stores.clearLayers()
    for (const pt of points) {
      const repeated = pt.visits > 1
      r.L.marker([pt.latitude, pt.longitude], { title: repeated ? `${pt.name} · ${pt.visits} visitas` : pt.name, zIndexOffset: repeated ? 500 : 0, icon: r.L.divIcon({ className: `ops-store${repeated ? ' ops-store-repeat' : ''}`, html: repeated ? `<span>${pt.visits}</span>` : '<span></span>', iconSize: [22, 22], iconAnchor: [11, 11] }) })
        .bindPopup(() => pointPopup(pt, role, repo), { maxWidth: 320, maxHeight: 360 }).addTo(r.stores)
    }
  }, [points, ready, role, repo])

  // Capa: impulsadoras ahora.
  useEffect(() => {
    const r = ref.current; if (!r || !team) return
    r.live.clearLayers()
    for (const w of team.workers) {
      if (w.latitude === null || w.longitude === null) continue
      const state = freshness(w.received_at, now)
      const initials = w.full_name.split(/\s+/).map(p => p[0] ?? '').join('').slice(0, 2).toUpperCase().replace(/[<>&"']/g, '')
      const lines = [w.full_name, `${labels[state]} · ${ago(w.received_at, now)}${w.accuracy_m ? ` · ±${Math.round(w.accuracy_m)} m` : ''}`]
      if (w.visit_store) lines.push(`En visita: ${w.visit_store}`)
      r.L.marker([w.latitude, w.longitude], { title: `${w.full_name} · ${ago(w.received_at, now)}`, pane: 'ops-live', icon: r.L.divIcon({ className: `live-marker live-${state}`, html: `<span>${initials}</span>`, iconSize: [40, 40], iconAnchor: [20, 20] }) }).bindPopup(popup(lines)).addTo(r.live)
    }
  }, [team, now, ready])

  // Mostrar u ocultar capas.
  useEffect(() => {
    const r = ref.current; if (!r) return
    for (const key of ['live', 'stores'] as const) { if (layers[key]) r.map.addLayer(r[key]); else r.map.removeLayer(r[key]) }
  }, [layers, ready])

  // Encuadrar una vez, cuando ya hay algo que mostrar.
  useEffect(() => {
    const r = ref.current; if (!r || r.fitted) return
    const all: [number, number][] = [
      ...(team?.workers ?? []).filter(w => w.latitude !== null && w.longitude !== null).map(w => [w.latitude!, w.longitude!] as [number, number]),
      ...points.map(s => [s.latitude, s.longitude] as [number, number]),
    ]
    if (all.length) { r.map.fitBounds(r.L.latLngBounds(all), { padding: [40, 40], maxZoom: 15 }); r.fitted = true }
  }, [team, points, ready])

  const workers = team?.workers ?? []
  const online = workers.filter(w => freshness(w.received_at, now) === 'live').length
  const repeated = points.filter(p => p.visits > 1)
  const chip = (key: keyof Layers, title: string, detail: ReactNode) =>
    <button type="button" className="ops-chip" aria-pressed={layers[key]} onClick={() => setLayers({ ...layers, [key]: !layers[key] })}>
      <span className="ops-chip-check" aria-hidden="true">{layers[key] ? '✓' : ''}</span>
      <span className="ops-chip-text"><b>{title}</b><span>{detail}</span></span>
    </button>
  return <div className="ops-map">
    <div className="ops-chips" role="group" aria-label="Qué mostrar en el mapa">
      {chip('live', 'Impulsadoras', <><i className="ops-dot sw-live" />{online} en línea{workers.length - online ? <> · <i className="ops-dot sw-stale" />{workers.length - online} sin señal</> : null}</>)}
      {chip('stores', 'Puntos marcados', <><i className="ops-dot ops-square sw-store" />{points.length} lugares{repeated.length ? <> · <i className="ops-dot ops-square sw-repeat" />{repeated.length} con visitas repetidas</> : null}</>)}
    </div>
    {error && <p role="alert">{error}</p>}
    <div ref={container} className="live-map" role="region" aria-label="Mapa de operaciones: impulsadoras y puntos marcados" />
    {layers.live && <ul className="live-list">{workers.map(w => { const state = freshness(w.received_at, now); return <li key={w.id}>
      <span className={`live-badge live-${state}`}>{labels[state]}</span>
      <b>{w.full_name}</b>
      <span className="small">{w.zones.join(', ')}{w.visit_store ? ` · En visita: ${w.visit_store}` : ''} · {ago(w.received_at, now)}</span>
      {w.latitude !== null && ready && <button onClick={() => ref.current?.map.setView([w.latitude!, w.longitude!], 17)}>Ver en mapa</button>}
    </li> })}{team && !workers.length && <li>No hay impulsadoras activas en tus zonas.</li>}</ul>}
    {layers.stores && repeated.length > 0 && <div className="ops-repeats"><h3>Lugares con más de una visita</h3><ul className="live-list">{repeated.map(pt => <li key={pt.id}>
      <span className="live-badge ops-repeat-badge">{pt.visits} visitas</span>
      <b>{pt.name}</b>
      <span className="small">{[...new Set(pt.last_visits.map(v => v.by))].join(', ')} · última {time(pt.last_visits[0]?.at ?? pt.created_at)}</span>
      {ready && <button onClick={() => { ref.current?.map.setView([pt.latitude, pt.longitude], 17) }}>Ver en mapa</button>}
    </li>)}</ul></div>}
    <p className="small">Círculos con iniciales: dónde está cada impulsadora ahora (se actualiza cada 15 s mientras tiene la app abierta). Cuadros: los puntos que marcaron. Cuadro rojo con número: ese lugar se visitó más de una vez.</p>
  </div>
}
