import { useEffect, useRef, useState } from 'react'
import type * as Leaflet from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Panel } from '../../components/Primitives'
import type { TeamPositions, TrackingRepository } from './types'
import { ago, freshness } from './types'

const REFRESH_MS = 15_000
const labels = { live: 'En línea', recent: 'Hace poco', stale: 'Sin señal', none: 'Sin ubicación' } as const

/** Mapa del equipo de campo que se actualiza solo cada 15 segundos. */
export function TeamLiveMap({ repo }: { repo: TrackingRepository }) {
  const [data, setData] = useState<TeamPositions | null>(null)
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const [ready, setReady] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<{ L: typeof Leaflet; map: Leaflet.Map; layer: Leaflet.LayerGroup; fitted: boolean } | null>(null)

  useEffect(() => {
    let alive = true
    const load = () => repo.team().then(d => { if (alive) { setData(d); setError(''); setNow(Date.now()) } }).catch(e => { if (alive) setError(e instanceof Error ? e.message : 'No se pudo cargar.') })
    void load()
    const timer = setInterval(() => void load(), REFRESH_MS)
    return () => { alive = false; clearInterval(timer) }
  }, [repo])

  useEffect(() => {
    let disposed = false
    void import('leaflet').then(L => {
      if (disposed || !container.current) return
      const m = L.map(container.current, { scrollWheelZoom: false, maxZoom: 19 }).setView([-1.8, -78.2], 6)
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>' }).addTo(m)
      map.current = { L, map: m, layer: L.layerGroup().addTo(m), fitted: false }
      setReady(true)
    })
    return () => { disposed = true; map.current?.map.remove(); map.current = null }
  }, [])

  useEffect(() => {
    const current = map.current
    if (!current || !data) return
    const { L, layer } = current
    layer.clearLayers()
    const placed = data.workers.filter(w => w.latitude !== null && w.longitude !== null)
    for (const w of placed) {
      const state = freshness(w.received_at, now)
      const initials = w.full_name.split(/\s+/).map(p => p[0] ?? '').join('').slice(0, 2).toUpperCase()
      const marker = L.marker([w.latitude!, w.longitude!], { title: `${w.full_name} · ${ago(w.received_at, now)}`, icon: L.divIcon({ className: `live-marker live-${state}`, html: `<span>${initials.replace(/[<>&"]/g, '')}</span>`, iconSize: [40, 40], iconAnchor: [20, 20] }) })
      const popup = document.createElement('div')
      const name = document.createElement('strong'); name.textContent = w.full_name
      const info = document.createElement('p'); info.textContent = `${labels[state]} · ${ago(w.received_at, now)}${w.accuracy_m ? ` · ±${Math.round(w.accuracy_m)} m` : ''}`
      popup.append(name, info)
      if (w.visit_store) { const visit = document.createElement('p'); visit.textContent = `En visita: ${w.visit_store}`; popup.append(visit) }
      marker.bindPopup(popup).addTo(layer)
      if (w.accuracy_m && state !== 'stale') L.circle([w.latitude!, w.longitude!], { radius: w.accuracy_m, weight: 1, fillOpacity: 0.08 }).addTo(layer)
    }
    if (!current.fitted && placed.length) {
      current.map.fitBounds(L.latLngBounds(placed.map(w => [w.latitude!, w.longitude!] as [number, number])), { padding: [40, 40], maxZoom: 15 })
      current.fitted = true
    }
  }, [data, now, ready])

  const workers = data?.workers ?? []
  const online = workers.filter(w => freshness(w.received_at, now) === 'live').length
  return <Panel title="Impulsadoras en tiempo real">
    <p>{data ? `${online} de ${workers.length} en línea ahora · se actualiza solo cada 15 segundos` : 'Cargando ubicaciones…'}</p>
    {error && <p role="alert">{error}</p>}
    <div ref={container} className="live-map" role="region" aria-label="Mapa de impulsadoras en tiempo real" />
    <ul className="live-list">{workers.map(w => { const state = freshness(w.received_at, now); return <li key={w.id}>
      <span className={`live-badge live-${state}`}>{labels[state]}</span>
      <b>{w.full_name}</b>
      <span className="small">{w.zones.join(', ')}{w.visit_store ? ` · En visita: ${w.visit_store}` : ''} · {ago(w.received_at, now)}</span>
      {w.latitude !== null && ready && <button onClick={() => { map.current?.map.setView([w.latitude!, w.longitude!], 17) }}>Ver en mapa</button>}
    </li> })}{data && !workers.length && <li>No hay impulsadoras activas en tus zonas.</li>}</ul>
    <p className="small">Solo se muestra la última ubicación enviada mientras la impulsadora tiene la app abierta. No se guarda el recorrido.</p>
  </Panel>
}
