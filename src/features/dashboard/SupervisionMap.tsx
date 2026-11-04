import { useEffect, useRef, useState } from 'react'
import type * as Leaflet from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { Drafts } from '../stores/types'
import { coordinateValid } from './types'
import type { Point } from './types'
import { mapStatus, mapStatuses } from './mapStatus'

type View = { center: [number, number]; zoom: number }
type Props = { points: Point[]; role: string; tiles: boolean; drafts: Drafts; viewKey: string;
  onSelect?: (id: string) => void; focusedPoint?: Point; area?: {center:[number,number];zoom:number}; resetKey?: number }
export function SupervisionMap({ points, role, tiles, drafts, viewKey, onSelect, focusedPoint, area, resetKey = 0 }: Props) {
  const container = useRef<HTMLDivElement>(null), mapRef = useRef<Leaflet.Map | null>(null), select = useRef(onSelect)
  const [error, setError] = useState(''), [loading, setLoading] = useState(true)
  useEffect(() => { select.current = onSelect }, [onSelect])
  useEffect(() => {
    let disposed = false, map: Leaflet.Map | undefined, observer: ResizeObserver | undefined, removeBase: (() => void) | undefined
    void Promise.all([import('leaflet'), import('./cityCartography')]).then(([L, base]) => {
      if (disposed || !container.current) return
      setError('')
      const coverage=L.latLngBounds(base.cartographyCities.flatMap(c=>[[c.extent[0]!,c.extent[1]!],[c.extent[2]!,c.extent[3]!]] as [number,number][]))
      map = L.map(container.current, { scrollWheelZoom: false, minZoom: 2, maxZoom: 18, attributionControl: true })
      mapRef.current = map; map.attributionControl.setPrefix('Leaflet')
      const valid = points.filter(p => coordinateValid(p.latitude, p.longitude))
      const saved = drafts.get('m06-map:' + viewKey) as View | undefined
      if (saved && coordinateValid(saved.center[0],saved.center[1]) && saved.zoom >= 2 && saved.zoom <= 18) map.setView(saved.center, saved.zoom)
      else if (valid.length) map.fitBounds(L.latLngBounds(valid.map(p => [p.latitude, p.longitude] as [number, number])), { padding: [45, 45], maxZoom: 16 })
      else map.fitBounds(coverage,{padding:[30,30],maxZoom:8})
      if (tiles) removeBase = base.addCityCartography(L, map, (message,busy)=>{if(!disposed){setError(message);setLoading(busy)}})
      L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map)
      const markers = L.layerGroup().addTo(map)
      function render() {
        if (!map || disposed) return
        markers.clearLayers()
        const groups = new Map<string, Point[]>()
        for (const point of valid) {
          const pixel = map.latLngToContainerPoint([point.latitude, point.longitude]), key = `${Math.floor(pixel.x / 48)}:${Math.floor(pixel.y / 48)}`
          groups.set(key, [...(groups.get(key) ?? []), point])
        }
        for (const rows of groups.values()) {
          const p = rows[0]!, multiple = rows.length > 1, status = mapStatus(p), issue = rows.some(row => row.incidents > 0)
          const icon = document.createElement('span'); icon.className = 'map-pin-face'; icon.textContent = multiple ? String(rows.length) : mapStatuses[status].symbol
          if (issue) { const alert = document.createElement('b'); alert.className = 'map-pin-issue'; alert.textContent = '!'; icon.append(alert) }
          const marker = L.marker([p.latitude, p.longitude], {
            title: multiple ? `${rows.length} establecimientos próximos` : `${p.name} · ${mapStatuses[status].label}${issue ? ' · Incidencia abierta' : ''}`,
            alt: multiple ? `${rows.length} establecimientos` : p.name,
            icon: L.divIcon({ className: `map-pin map-pin-${multiple ? 'group' : status}`, html: icon, iconSize: [44, 44], iconAnchor: [22, 22] }),
          })
          const popup = document.createElement('div'); popup.className = 'm06-popup'
          if (multiple) {
            const button = document.createElement('button'); button.textContent = `Acercar ${rows.length} establecimientos`
            button.onclick = () => map?.fitBounds(L.latLngBounds(rows.map(row => [row.latitude, row.longitude] as [number, number])), { maxZoom: Math.min(18, (map?.getZoom() ?? 15) + 2), padding: [50, 50] })
            popup.append(button)
          }
          for (const row of rows) {
            const item = document.createElement('p'), title = document.createElement('strong'); title.textContent = row.name
            item.append(title, document.createElement('br'), document.createTextNode(`${mapStatuses[mapStatus(row)].label} · ${row.planned} pendientes · ${row.in_progress} en curso · ${row.finished} finalizadas · ${row.incidents} incidencias abiertas`))
            if (select.current) {
              const detail = document.createElement('button'); detail.textContent = 'Ver detalle'; detail.onclick = () => select.current?.(row.id); item.append(document.createElement('br'), detail)
            } else if (row.can_open) {
              const link = document.createElement('a'); link.href = `#/${role}/locales/${row.id}`; link.textContent = 'Ver establecimiento'; item.append(document.createElement('br'), link)
            }
            popup.append(item)
          }
          marker.bindPopup(popup, { maxWidth: 290, maxHeight: 260 }).on('click', () => { if (!multiple) select.current?.(p.id) }).addTo(markers)
        }
      }
      render()
      map.on('moveend', () => {
        if (!map || disposed) return
        const center = map.getCenter(); drafts.set('m06-map:' + viewKey, { center: [center.lat, center.lng], zoom: map.getZoom() }); render()
      })
      observer = new ResizeObserver(() => { map?.invalidateSize({ animate: false }); render() }); observer.observe(container.current)
      setLoading(false)
    }).catch(() => { if (!disposed) { setError('No se pudo cargar la cartografía local. Consulta el listado autorizado.'); setLoading(false) } })
    return () => { disposed = true; observer?.disconnect(); removeBase?.(); map?.remove(); mapRef.current = null }
  }, [points, role, tiles, drafts, viewKey, resetKey])
  useEffect(() => {
    if (focusedPoint && coordinateValid(focusedPoint.latitude, focusedPoint.longitude)) mapRef.current?.setView([focusedPoint.latitude, focusedPoint.longitude], 17, { animate: false })
  }, [focusedPoint])
  useEffect(()=>{if(area)mapRef.current?.setView(area.center,area.zoom,{animate:false})},[area])
  return <>{loading && <p role="status">Preparando cartografía local…</p>}<div ref={container} className="m06-map" role="region" aria-label="Mapa interactivo de establecimientos autorizados" />{error && <p role="alert">{error}</p>}</>
}
