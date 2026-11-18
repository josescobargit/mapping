import { useEffect, useRef, useState } from 'react'
import type * as Leaflet from 'leaflet'
import type { GeoJsonObject } from 'geojson'
import 'leaflet/dist/leaflet.css'
import { ecuador, expandedBounds, galapagos, labels, mainland, markerDescription, number, stateOrder } from './domain'
import type { Bounds, Filters, MapFeature, MapResult, OfficeRepository } from './types'

type Props = { selectedId?: string; focusZoom?: number; repo: OfficeRepository; filters: Filters; revision: number; focusBounds: Bounds | null; select: (id: string) => void; area: (bounds: Bounds) => void; denied: (error: unknown) => void }
type MapSelection={id:string|undefined;bounds:Bounds|null}
function selectedFeature(feature:MapFeature,selection:MapSelection){
 if(!selection.id)return false
 if(feature.id===selection.id)return true
 if(feature.count<=1||!selection.bounds)return false
 const latitude=(selection.bounds.south+selection.bounds.north)/2,longitude=(selection.bounds.west+selection.bounds.east)/2,b=feature.bounds
 return latitude>=b.south&&latitude<=b.north&&longitude>=b.west&&longitude<=b.east
}
type Runtime = { L: typeof Leaflet; map: Leaflet.Map; markers: Leaflet.LayerGroup }
export function NationalMap({ selectedId, focusZoom = 13, repo, filters, revision, focusBounds, select, area, denied }: Props) {
  const element = useRef<HTMLDivElement>(null), actions = useRef({ select, area })
  const chosenFrame = useRef<Bounds | null>(null)
  const selected = useRef<MapSelection>({id:selectedId,bounds:focusBounds})
  const markerFeatures=useRef(new Map<Leaflet.Marker,MapFeature>())
  const [runtime, setRuntime] = useState<Runtime | null>(null), [view, setView] = useState<{ bounds: Bounds; zoom: number } | null>(null)
  const [result, setResult] = useState<MapResult | null>(null), [busy, setBusy] = useState(true), [error, setError] = useState(''), [retry, setRetry] = useState(0)
  const [tilesFailed, setTilesFailed] = useState(false), [referenceLoaded, setReferenceLoaded] = useState(false)
  useEffect(() => { selected.current={id:selectedId,bounds:focusBounds};for(const [marker,feature] of markerFeatures.current)marker.getElement()?.classList.toggle('office-marker-selected',selectedFeature(feature,selected.current)) }, [selectedId,focusBounds])
  useEffect(() => { actions.current = { select, area } }, [select, area])
  useEffect(() => {
    let live = true, map: Leaflet.Map | undefined, observer: ResizeObserver | undefined, timer: ReturnType<typeof setTimeout> | undefined
    const abort = new AbortController()
    void import('leaflet').then(L => {
      if (!live || !element.current) return
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      map = L.map(element.current, { zoomControl: false, minZoom: 2, maxZoom: 19, maxBounds: [[-85.0511, -180], [85.0511, 180]], maxBoundsViscosity: 1, preferCanvas: true, scrollWheelZoom: false, zoomAnimation: !reduced, fadeAnimation: !reduced })
      const current = map
      current.createPane('office-reference').style.zIndex = '150'
      L.control.zoom({ position: 'topright' }).addTo(current)
      L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(current)
      current.attributionControl.setPrefix(false)
      current.attributionControl.addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>')
      const tileUrl = import.meta.env.VITE_MAPEO_OSM_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
      // Native browser cache and origin-only referrer. No API keys, personal filters,
      // tile proxy, prefetch, service-worker tile cache or offline tile download.
      L.tileLayer(tileUrl, { maxZoom: 19, minZoom: 2, noWrap: true, keepBuffer: 1, updateWhenIdle: true, updateWhenZooming: false,
        referrerPolicy: 'strict-origin-when-cross-origin' }).on('tileerror', () => { if (live) setTilesFailed(true) }).addTo(current)
      const markers = L.layerGroup().addTo(current)
      const emit = () => {
        clearTimeout(timer)
        timer = setTimeout(() => {
          if (!live) return
          if (current.getSize().x <= 0 || current.getSize().y <= 0) return
          const bounds = current.getBounds()
          setView({ bounds: { west: Math.max(-180, bounds.getWest()), east: Math.min(180, bounds.getEast()), south: Math.max(-85.0511, bounds.getSouth()), north: Math.min(85.0511, bounds.getNorth()) }, zoom: Math.max(2, Math.min(19, Math.round(current.getZoom()))) })
        }, 180)
      }
      current.fitBounds([[ecuador.south, ecuador.west], [ecuador.north, ecuador.east]], { padding: [20, 20] })
      current.on('moveend zoomend resize', emit); emit()
      let lastWidth = 0, reframing = false
      observer = new ResizeObserver(() => {
        reframing = true
        current.invalidateSize()
        const width = current.getSize().x
        if (width <= 0 || width === lastWidth) { reframing = false; return }
        lastWidth = width
        const b = chosenFrame.current ?? (width < 600 ? mainland : ecuador)
        current.fitBounds([[b.south, b.west], [b.north, b.east]], { padding: [24, 24], maxZoom: 13, animate: false })
        reframing = false
      }); observer.observe(element.current)
      current.on('dragend', () => { const b = current.getBounds(); chosenFrame.current = { west: b.getWest(), east: b.getEast(), south: b.getSouth(), north: b.getNorth() } })
      current.on('zoomend', () => { if (!reframing) { const b = current.getBounds(); chosenFrame.current = { west: b.getWest(), east: b.getEast(), south: b.getSouth(), north: b.getNorth() } } })
      setRuntime({ L, map: current, markers })
      // Public-domain reference geometry is independent from OSM tiles; it also
      // makes automated map tests possible without contacting the tile service.
      void fetch('/office/reference.geojson', { signal: abort.signal }).then(response => { if (!response.ok) throw Error(); return response.json() as Promise<GeoJsonObject> }).then(data => {
        if (!live) return
        L.geoJSON(data, { interactive: false, pane: 'office-reference', style: feature => ({ color: feature?.properties?.code === 'ECU' ? '#84978b' : '#c1cac2', weight: feature?.properties?.code === 'ECU' ? 1.5 : .8, fillColor: feature?.properties?.code === 'ECU' ? '#f3f5ef' : '#e5ebe3', fillOpacity: 1 }) }).addTo(current)
        setReferenceLoaded(true)
        current.attributionControl.addAttribution('<a href="https://www.naturalearthdata.com/about/terms-of-use/" target="_blank" rel="noopener">Natural Earth · referencia</a>')
      }).catch(() => { /* OSM remains the primary basemap. No invented geometry. */ })
    }).catch(() => { if (live) { setError('No se pudo iniciar el mapa. Recarga la página o consulta el listado.'); setBusy(false) } })
    return () => { live = false; abort.abort(); clearTimeout(timer); observer?.disconnect(); map?.remove() }
  }, [])
  useEffect(() => {
    if (!runtime || !focusBounds) return
    const b = expandedBounds(focusBounds)
    chosenFrame.current = b
    runtime.map.fitBounds([[b.south, b.west], [b.north, b.east]], { padding: [32, 32], maxZoom: focusZoom, animate: false })
  }, [runtime, focusBounds, revision, focusZoom])
  useEffect(() => {
    if (!runtime || !view) return
    const abort = new AbortController()
    runtime.markers.clearLayers();markerFeatures.current.clear()
    queueMicrotask(() => { if (!abort.signal.aborted) { setBusy(true); setResult(null); setError('') } })
    repo.map(filters, view.bounds, view.zoom, abort.signal).then(data => {
      if (abort.signal.aborted) return
      const { L, map, markers } = runtime
      for (const feature of data.features) {
        const cluster = feature.count > 1
        const status = feature.status === 'cluster' ? 'general' : feature.status
        const html = document.createElement('span')
        html.className = cluster ? 'office-cluster-mark' : `office-point office-point-${status}`
        if (cluster) html.textContent = number(feature.count)
        const description = cluster ? `Grupo de ${number(feature.count)} farmacias` : markerDescription(status, feature.name ?? 'Farmacia', feature.verified_product, feature.verified_at)
        const title = cluster ? description : `Abrir farmacia ${feature.name}`
        const marker = L.marker([feature.latitude, feature.longitude], { title, keyboard: true,
          icon: L.divIcon({ className: (cluster ? 'office-map-cluster' : 'office-map-marker')+(selectedFeature(feature,selected.current)?' office-marker-selected':''), html, iconSize: cluster ? [40, 40] : [28, 28], iconAnchor: cluster ? [20, 20] : [14, 14] }) }).addTo(markers)
        markerFeatures.current.set(marker,feature)
        const tooltip = document.createElement('div'); tooltip.textContent = description
        if (cluster && (filters.product || filters.variant)) {
          for (const state of stateOrder) if (feature.states[state]) { const line = document.createElement('div'); line.textContent = `${labels[state]}: ${number(feature.states[state])}`; tooltip.appendChild(line) }
        }
        marker.bindTooltip(tooltip, { direction: 'top' })
        marker.getElement()?.setAttribute('aria-label', title)
        marker.getElement()?.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();marker.fire('click')}})
        if(feature.id)marker.getElement()?.setAttribute('data-pharmacy-id',feature.id)
        marker.on('click', () => {
          if (!cluster && feature.id) { actions.current.select(feature.id); return }
          if (map.getZoom() >= 18) { actions.current.area(expandedBounds(feature.bounds)); return }
          const b = expandedBounds(feature.bounds)
          map.fitBounds([[b.south, b.west], [b.north, b.east]], { padding: [45, 45], maxZoom: Math.min(19, map.getZoom() + 3), animate: false })
        })
      }
      setResult(data)
    }).catch(e => { if (!abort.signal.aborted) { denied(e); setError('No se pudieron consultar los puntos. Reintenta o consulta las farmacias del listado.') } }).finally(() => { if (!abort.signal.aborted) setBusy(false) })
    return () => abort.abort()
  }, [runtime, view, repo, filters, revision, retry, denied])
  function frame(b: Bounds) { chosenFrame.current = b; runtime?.map.fitBounds([[b.south, b.west], [b.north, b.east]], { padding: [24, 24], maxZoom: 12, animate: false }) }
  return <section className="office-map-section" aria-label="Mapa nacional de farmacias">
    <div className="office-map-toolbar"><div className="office-map-regions" aria-label="Región del mapa"><button onClick={() => frame(ecuador)}>Todo Ecuador</button><button onClick={() => frame(mainland)}>Continente</button><button onClick={() => frame(galapagos)}>Galápagos</button></div><small role="status">{busy ? 'Consultando puntos…' : result ? `${number(result.total)} farmacias en esta vista` : 'Mapa'}</small></div>
    <div className="office-map-frame"><div ref={element} className="office-national-map" role="region" aria-label="Mapa interactivo de Ecuador" />
      {error && <div className="office-map-notice" role="alert"><p>{error}</p><button onClick={() => setRetry(n => n + 1)}>Reintentar puntos</button></div>}
      {!busy && result?.total === 0 && !error && <p className="office-map-empty" role="status">No hay farmacias con coordenadas en esta vista.</p>}
    </div>
    <div className="office-map-foot"><span>{tilesFailed ? referenceLoaded ? 'Teselas OSM no disponibles · contorno de referencia local' : 'Teselas OSM no disponibles · usa el listado' : 'OpenStreetMap'}</span><a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener noreferrer">Reportar un problema del mapa</a></div>
    {(filters.product || filters.variant) ? <div className="office-map-legend" aria-label="Leyenda de disponibilidad">{stateOrder.map(state => <span key={state}><i className={`office-point office-point-${state}`} aria-hidden="true" />{labels[state]}</span>)}<p>Color: última variante coincidente verificada{filters.to ? ` hasta ${filters.to}` : ''}. Los grupos cuentan farmacias únicas.</p></div> : <p className="office-map-neutral"><i className="office-point office-point-general" aria-hidden="true" />Marcadores neutrales. Selecciona producto o sabor para ver disponibilidad.</p>}
  </section>
}
