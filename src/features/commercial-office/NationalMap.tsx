import { useCallback, useEffect, useRef, useState } from 'react'
import type * as Leaflet from 'leaflet'
import type { GeoJsonObject } from 'geojson'
import 'leaflet/dist/leaflet.css'
import { ecuador, expandedBounds, galapagos, labels, mainland, markerDescription, number, stateOrder } from './domain'
import type { Bounds, Filters, MapFeature, MapResult, OfficeRepository } from './types'
import { individualMarkersAt } from './individual-map'
import { markerHitIndex } from './marker-overlap'
import { ClusterExplorer } from './ClusterExplorer'
import { insideFeature, layoutMapFeatures } from './map-layout'
import type { DisplayFeature } from './map-layout'
import { pharmacySymbol } from './map-symbol'
import {clusterSymbol,clusterDescription,clusterSegments} from './cluster-symbol'
import {contextMessage} from './product-context'
import type {ProductContext} from './product-context'

export type MapScope={key:string;bounds:Bounds;total:number|null;error?:string}
export type MapViewport={latitude:number;longitude:number;zoom:number}
type Props = { onScope?:(scope:MapScope)=>void; restoreClusterFocus?:DisplayFeature|null; exploreCluster?:(feature:DisplayFeature)=>void; productContext?:ProductContext; modernMarkers?:boolean; restoreViewport?:MapViewport|null; rememberViewport?:(viewport:MapViewport)=>void; selectedId?: string; focusZoom?: number; repo: OfficeRepository; filters: Filters; revision: number; focusBounds: (Bounds&{minimumZoom?:number}) | null; select: (id: string) => void; area: (bounds: Bounds) => void; denied: (error: unknown) => void }
type MapSelection={id:string|undefined;bounds:Bounds|null;strict?:boolean}
function selectedFeature(feature:DisplayFeature,selection:MapSelection){
 if(!selection.id)return false
 if(feature.id===selection.id)return true
 if(selection.strict||feature.count<=1||!selection.bounds)return false
 const latitude=(selection.bounds.south+selection.bounds.north)/2,longitude=(selection.bounds.west+selection.bounds.east)/2
 return insideFeature(latitude,longitude,feature)
}
type Runtime = { L: typeof Leaflet; map: Leaflet.Map; markers: Leaflet.LayerGroup }
export function NationalMap({ onScope, restoreClusterFocus, exploreCluster, productContext, modernMarkers=false, restoreViewport, rememberViewport, selectedId, focusZoom = 13, repo, filters, revision, focusBounds, select, area, denied }: Props) {
  const element = useRef<HTMLDivElement>(null), actions = useRef({ select, area, rememberViewport, exploreCluster })
  const chosenFrame = useRef<Bounds | null>(null)
  const selected = useRef<MapSelection>({id:selectedId,bounds:focusBounds})
  const markerFeatures=useRef(new Map<Leaflet.Marker,DisplayFeature>())
  const keyboardOrigin=useRef<{feature:DisplayFeature;force:boolean}|null>(null)
  const referenceLayer=useRef<Leaflet.GeoJSON|null>(null), pulseUntil=useRef(0), lastSelected=useRef<string|undefined>(undefined)
  const clusterOrigin=useRef<HTMLElement|null>(null),layerControl=useRef<HTMLDetailsElement>(null)
  const clusterContext=useRef<{id:string;signature:string}|null>(null),clusterPanel=useRef<HTMLDivElement>(null)
  const [selectionReference,setSelectionReference]=useState(false)
  const [cluster,setCluster]=useState<DisplayFeature|null>(null),[showReference,setShowReference]=useState(true),[clusterFilters,setClusterFilters]=useState<Filters>(filters)
  const [runtime, setRuntime] = useState<Runtime | null>(null), [view, setView] = useState<{ bounds: Bounds; zoom: number } | null>(null)
  const [result, setResult] = useState<MapResult | null>(null), [busy, setBusy] = useState(true), [error, setError] = useState(''), [retry, setRetry] = useState(0)
  const resultFilters=useRef('')
  const captureMarkerFocus=useCallback(()=>{
    if(keyboardOrigin.current?.force)return
    const panel=document.getElementById('explorer-panel')
    if(selected.current.id&&panel&&!panel.hidden)return
    for(const [marker,feature] of markerFeatures.current)if(marker.getElement()===document.activeElement){keyboardOrigin.current={feature,force:false};break}
  },[])
  const restoreKeyboardFocus=useCallback(()=>{
    if(!runtime||!keyboardOrigin.current||!markerFeatures.current.size)return
    const pending=keyboardOrigin.current,source=pending.feature,entries=[...markerFeatures.current]
    const match=entries.find(([,f])=>f.key===source.key||!!source.id&&f.id===source.id)??entries.find(([,f])=>f.count>1&&f.members.some(b=>source.members.some(a=>a.west<=b.east&&a.east>=b.west&&a.south<=b.north&&a.north>=b.south)))
    const target=match?.[0].getElement()??element.current
    requestAnimationFrame(()=>{
      if(!target?.isConnected)return
      const active=document.activeElement
      if(active===document.body||active===element.current||active?.matches('.office-map-marker,.office-map-cluster')||pending.force&&active?.hasAttribute('data-explorer-panel-trigger'))target.focus({preventScroll:true})
      if(keyboardOrigin.current===pending)keyboardOrigin.current=null
    })
  },[runtime])
  useEffect(()=>{if(restoreClusterFocus){keyboardOrigin.current={feature:restoreClusterFocus,force:true};restoreKeyboardFocus()}},[restoreClusterFocus,restoreKeyboardFocus])
  const colorReady=modernMarkers?productContext?.mode==='ready':!!(filters.product||filters.variant)
  const [tilesFailed, setTilesFailed] = useState(false), [referenceLoaded, setReferenceLoaded] = useState(false)
  useEffect(() => {
    if(lastSelected.current!==selectedId){pulseUntil.current=selectedId?Date.now()+1800:0;lastSelected.current=selectedId}
    selected.current={id:selectedId,bounds:focusBounds,strict:modernMarkers}
    for(const [marker,feature] of markerFeatures.current){const el=marker.getElement(),active=selectedFeature(feature,selected.current);el?.classList.toggle('office-marker-selected',active);el?.classList.toggle('office-marker-located',active&&Date.now()<pulseUntil.current);el?.setAttribute('aria-pressed',String(active))}
    const timer=setTimeout(()=>{for(const marker of markerFeatures.current.keys())marker.getElement()?.classList.remove('office-marker-located')},1800)
    return()=>clearTimeout(timer)
  }, [selectedId,focusBounds,modernMarkers])
  useEffect(()=>{if(!runtime||!referenceLayer.current)return;const pane=runtime.map.getPane('office-reference');if(pane)pane.hidden=!showReference;if(showReference)referenceLayer.current.addTo(runtime.map);else referenceLayer.current.remove()},[runtime,showReference,referenceLoaded])
  useEffect(() => { actions.current = { select, area, rememberViewport, exploreCluster } }, [select, area, rememberViewport, exploreCluster])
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
      if(modernMarkers)current.on('resize zoomstart',()=>{captureMarkerFocus();markers.clearLayers();markerFeatures.current.clear()})
      const emit = () => {
        clearTimeout(timer)
        timer = setTimeout(() => {
          if (!live) return
          if (current.getSize().x <= 0 || current.getSize().y <= 0) return
          const bounds = current.getBounds(),center=current.getCenter()
          actions.current.rememberViewport?.({latitude:center.lat,longitude:center.lng,zoom:current.getZoom()})
          setView({ bounds: { west: Math.max(-180, bounds.getWest()), east: Math.min(180, bounds.getEast()), south: Math.max(-85.0511, bounds.getSouth()), north: Math.min(85.0511, bounds.getNorth()) }, zoom: Math.max(2, Math.min(19, Math.round(current.getZoom()))) })
        }, 180)
      }
      current.fitBounds([[ecuador.south, ecuador.west], [ecuador.north, ecuador.east]], { padding: [20, 20] })
      current.on('moveend zoomend resize', emit); emit()
      let lastWidth = 0, reframing = false
      observer = new ResizeObserver(() => {
        reframing = true
        const center=current.getCenter(),zoom=current.getZoom(),first=lastWidth===0
        current.invalidateSize({pan:false})
        const width=current.getSize().x
        if(width<=0){reframing=false;return}
        if(first){const b=chosenFrame.current??(width<600?mainland:ecuador);current.fitBounds([[b.south,b.west],[b.north,b.east]],{padding:[24,24],maxZoom:13,animate:false})}
        else current.setView(center,zoom,{animate:false})
        lastWidth=width;reframing=false
      }); observer.observe(element.current)
      current.on('dragend', () => { const b = current.getBounds(); chosenFrame.current = { west: b.getWest(), east: b.getEast(), south: b.getSouth(), north: b.getNorth() } })
      current.on('zoomend', () => { if (!reframing) { const b = current.getBounds(); chosenFrame.current = { west: b.getWest(), east: b.getEast(), south: b.getSouth(), north: b.getNorth() } } })
      setRuntime({ L, map: current, markers })
      // Public-domain reference geometry is independent from OSM tiles; it also
      // makes automated map tests possible without contacting the tile service.
      void fetch('/office/reference.geojson', { signal: abort.signal }).then(response => { if (!response.ok) throw Error(); return response.json() as Promise<GeoJsonObject> }).then(data => {
        if (!live) return
        referenceLayer.current=L.geoJSON(data, { interactive: false, pane: 'office-reference', style: feature => ({ color: feature?.properties?.code === 'ECU' ? '#84978b' : '#c1cac2', weight: feature?.properties?.code === 'ECU' ? 1.5 : .8, fillColor: feature?.properties?.code === 'ECU' ? '#f3f5ef' : '#e5ebe3', fillOpacity: 1 }) }).addTo(current)
        setReferenceLoaded(true)
        current.attributionControl.addAttribution('<a href="https://www.naturalearthdata.com/about/terms-of-use/" target="_blank" rel="noopener">Natural Earth · referencia</a>')
      }).catch(() => { /* OSM remains the primary basemap. No invented geometry. */ })
    }).catch(() => { if (live) { setError('No se pudo iniciar el mapa. Recarga la página o consulta el listado.'); setBusy(false) } })
    return () => { live = false; abort.abort(); clearTimeout(timer); observer?.disconnect(); map?.remove() }
  }, [modernMarkers,captureMarkerFocus])
  useEffect(()=>{if(runtime&&restoreViewport){runtime.map.setView([restoreViewport.latitude,restoreViewport.longitude],restoreViewport.zoom,{animate:false});const b=runtime.map.getBounds();chosenFrame.current={west:b.getWest(),east:b.getEast(),south:b.getSouth(),north:b.getNorth()}}},[runtime,restoreViewport])
  useEffect(() => {
    if (!runtime || !focusBounds) return
    const b = expandedBounds(focusBounds)
    chosenFrame.current = b
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if(focusBounds.minimumZoom){
      const target=runtime.L.latLngBounds([[b.south,b.west],[b.north,b.east]])
      const fitted=runtime.map.getBoundsZoom(target,false,runtime.L.point(64,64))
      runtime.map.setView(target.getCenter(),Math.min(19,Math.max(focusBounds.minimumZoom,Math.min(focusZoom,fitted))),{animate:!reduced,duration:.3})
    }else runtime.map.fitBounds([[b.south, b.west], [b.north, b.east]], { padding: [32, 32], maxZoom: focusZoom, animate:!reduced, duration:.3 })
  }, [runtime, focusBounds, revision, focusZoom])
  useEffect(() => {
    if (!runtime || !view) return
    const abort = new AbortController()
    captureMarkerFocus();runtime.markers.clearLayers();markerFeatures.current.clear()
    onScope?.({key:JSON.stringify(filters),bounds:view.bounds,total:null})
    queueMicrotask(() => { if (!abort.signal.aborted) { setBusy(true); setResult(null); setError('');if(!clusterContext.current)setCluster(null);else if(!selected.current.id&&clusterContext.current.signature!==JSON.stringify(filters)){clusterContext.current=null;setCluster(null)} } })
    repo.map(filters, view.bounds, view.zoom, abort.signal).then(data => {if(!abort.signal.aborted){resultFilters.current=JSON.stringify({filters,view});setResult(data);onScope?.({key:JSON.stringify(filters),bounds:view.bounds,total:data.total})}}).catch(e => { if (!abort.signal.aborted) { denied(e);onScope?.({key:JSON.stringify(filters),bounds:view.bounds,total:null,error:'No se pudo consultar el área visible.'}); setError('No se pudieron consultar todos los puntos. Reintenta o consulta las farmacias del listado.') } }).finally(() => { if (!abort.signal.aborted) setBusy(false) })
    return () => abort.abort()
  }, [runtime, view, repo, filters, revision, retry, denied,captureMarkerFocus,onScope])
  useEffect(()=>{
      if(!runtime||!result||!view||resultFilters.current!==JSON.stringify({filters,view}))return
      const data=result
      runtime.markers.clearLayers();markerFeatures.current.clear()
      const { L, markers } = runtime
      const closeView=modernMarkers&&individualMarkersAt(view.zoom)
      const project=(f:MapFeature)=>runtime.map.latLngToContainerPoint([f.latitude,f.longitude])
      const features:DisplayFeature[]=closeView?data.features.map(f=>({...f,members:[f.bounds]})):layoutMapFeatures(data.features,project,modernMarkers?52:36,modernMarkers)
      if(element.current)element.current.dataset.markerMode=closeView?'individual':'aggregate'
      const selectionBounds=selected.current.bounds,selectionId=selected.current.id
      const reference=!!selectionId&&!!selectionBounds&&!features.some(f=>selectedFeature(f,selected.current))
      if(!modernMarkers&&reference&&selectionBounds){const latitude=(selectionBounds.south+selectionBounds.north)/2,longitude=(selectionBounds.west+selectionBounds.east)/2;features.push({key:'selection:'+selectionId,id:selectionId!,name:'Farmacia seleccionada',count:1,latitude,longitude,status:'general',verified_at:null,verified_product:null,states:{disponible:0,agotado:0,no_comercializa:0,sin_informacion:0},bounds:selectionBounds,members:[selectionBounds]})}
      queueMicrotask(()=>setSelectionReference(reference))
      const hitIndex=closeView?markerHitIndex(features,project):null
      for (const feature of features) {
        const cluster = feature.count > 1
        const status = !colorReady||feature.status === 'cluster' ? 'general' : feature.status
        const html = modernMarkers?(cluster?clusterSymbol(feature.count,feature.states,colorReady):pharmacySymbol(status)):document.createElement('span')
        if(cluster&&!modernMarkers)html.className='office-cluster-mark';else if(!cluster&&!modernMarkers)html.className=`office-point office-point-${status}`
        if (cluster&&!modernMarkers) {html.textContent=number(feature.count);html.style.minWidth=`${Math.max(36,html.textContent.length*9+14)}px`}
        const description = cluster ? clusterDescription(feature.count,feature.states,colorReady) : feature.key.startsWith('selection:')?'Ubicación maestra de la farmacia seleccionada. Los filtros y sus conteos no cambian.':markerDescription(status, feature.name ?? 'Farmacia', feature.verified_product, feature.verified_at)
        const overlapCount=hitIndex?.overlapping(feature)??1
        const title = cluster ? description : `${overlapCount>1?`Elegir entre ${number(overlapCount)} farmacias en esta posición · `:'Abrir farmacia '}${feature.name}${modernMarkers?' · '+description:''}`
        if(overlapCount>1){const badge=document.createElement('span');badge.className='office-marker-coincidence';badge.setAttribute('aria-hidden','true');badge.textContent=number(overlapCount);html.append(badge)}
        const marker = L.marker([feature.latitude, feature.longitude], { title, keyboard: true,
          riseOnHover:closeView,
          icon: L.divIcon({ className: (cluster ? 'office-map-cluster' : 'office-map-marker')+(selectedFeature(feature,selected.current)?' office-marker-selected'+(Date.now()<pulseUntil.current?' office-marker-located':''):''), html, iconSize: cluster ? modernMarkers?[52,52]:[48,48] : [44,44], iconAnchor: cluster ? modernMarkers?[26,26]:[24,24] : [22,22] }) }).addTo(markers)
        markerFeatures.current.set(marker,feature)
        const tooltip = document.createElement('div'); tooltip.textContent = description
        if (cluster && colorReady && clusterSegments(feature.states,feature.count)) {
          for (const state of stateOrder) if (feature.states[state]) { const line = document.createElement('div'); line.textContent = `${labels[state]}: ${number(feature.states[state])}`; tooltip.appendChild(line) }
        }
        marker.bindTooltip(tooltip, { direction: 'top',offset:[0,-12] })
        marker.getElement()?.addEventListener('focus',()=>{marker.openTooltip();if(closeView)marker.setZIndexOffset(1000)});marker.getElement()?.addEventListener('blur',()=>{marker.closeTooltip();if(closeView)marker.setZIndexOffset(0)})
        marker.getElement()?.setAttribute('aria-label', title)
        marker.getElement()?.setAttribute('aria-pressed',String(selectedFeature(feature,selected.current)))
        marker.getElement()?.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();marker.fire('click')}})
        if(feature.id)marker.getElement()?.setAttribute('data-pharmacy-id',feature.id)
        if(cluster)marker.getElement()?.setAttribute('data-cluster-key',feature.key)
        marker.on('click', (event:Leaflet.LeafletMouseEvent) => {
          if(hitIndex){
            const matches=hitIndex.at(event.containerPoint??project(feature))
            if(matches.length>1){
              const candidates=matches.map(f=>({...f,status:colorReady?f.status:'general' as const})).sort((a,b)=>(a.name??'').localeCompare(b.name??'')||(a.id??'').localeCompare(b.id??''))
              const overlap:DisplayFeature={...feature,count:candidates.length,overlapping:candidates,members:candidates.map(f=>f.bounds)}
              clusterOrigin.current=marker.getElement()??null;clusterContext.current=null;setClusterFilters(filters);marker.closeTooltip()
              if(actions.current.exploreCluster){setCluster(null);actions.current.exploreCluster(overlap)}else setCluster(overlap)
              return
            }
          }
          if (!cluster && feature.id) {const center=runtime.map.getCenter();actions.current.rememberViewport?.({latitude:center.lat,longitude:center.lng,zoom:runtime.map.getZoom()});actions.current.select(feature.id); return }
          clusterOrigin.current=marker.getElement()??null;clusterContext.current=null;setClusterFilters(filters)
          marker.closeTooltip();if(actions.current.exploreCluster){setCluster(null);actions.current.exploreCluster(feature)}else setCluster(feature)
        })
      }
      restoreKeyboardFocus()
      if(clusterContext.current&&!selected.current.id)requestAnimationFrame(()=>{const button=clusterPanel.current?.querySelector<HTMLElement>(`[data-cluster-pharmacy-id="${clusterContext.current?.id}"]`);button?.scrollIntoView({block:'nearest',behavior:'instant'});button?.focus({preventScroll:true})})
  },[runtime,result,view,filters,modernMarkers,colorReady,restoreKeyboardFocus])
  function closeCluster(){clusterContext.current=null;setCluster(null);const target=clusterOrigin.current?.isConnected?clusterOrigin.current:element.current;requestAnimationFrame(()=>{target?.scrollIntoView({block:'nearest',behavior:'instant'});target?.focus({preventScroll:true})})}
  function zoomCluster(){if(!runtime||!cluster)return;const b=expandedBounds(cluster.bounds);chosenFrame.current=b;runtime.map.fitBounds([[b.south,b.west],[b.north,b.east]],{padding:[45,45],maxZoom:Math.min(19,runtime.map.getZoom()+3),animate:!window.matchMedia('(prefers-reduced-motion: reduce)').matches,duration:.3});closeCluster()}
  function frame(b: Bounds) { chosenFrame.current = b; runtime?.map.fitBounds([[b.south, b.west], [b.north, b.east]], { padding: [24, 24], maxZoom: 12, animate: false }) }
  return <section className="office-map-section" aria-label="Mapa nacional de farmacias" aria-busy={busy}>
    <div className="office-map-toolbar">{modernMarkers&&<select className="office-map-region-select" aria-label="Región del mapa" value="choose" onChange={e=>frame(e.target.value==='mainland'?mainland:e.target.value==='galapagos'?galapagos:ecuador)}><option value="choose" disabled>Ir a región…</option><option value="ecuador">Todo Ecuador</option><option value="mainland">Continente</option><option value="galapagos">Galápagos</option></select>}<div className="office-map-regions" aria-label="Región del mapa"><button onClick={() => frame(ecuador)}>Todo Ecuador</button><button onClick={() => frame(mainland)}>Continente</button><button onClick={() => frame(galapagos)}>Galápagos</button></div><small role="status"><span className="office-map-count-long">{busy ? 'Consultando puntos…' : result ? `${number(result.total)} farmacias en esta vista` : 'Mapa'}</span>{modernMarkers&&<span className="office-map-count-short">{busy?'Consultando…':result?`${number(result.total)} farmacias`:'Mapa'}</span>}</small></div>
    <div className="office-map-frame"><div ref={element} className="office-national-map" role="region" aria-label="Mapa interactivo de Ecuador" tabIndex={0} />
      <details ref={layerControl} className="office-map-layers" onKeyDown={e=>{if(e.key==='Escape'&&layerControl.current){layerControl.current.open=false;layerControl.current.querySelector('summary')?.focus();e.stopPropagation()}}}>
        <summary aria-label="Capas del mapa"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/></svg><span>Capas</span></summary>
        <div><strong>Mapa claro</strong><p>OpenStreetMap · vista principal</p><label><input type="checkbox" checked={showReference} disabled={!referenceLoaded} onChange={e=>setShowReference(e.target.checked)}/>Contornos de referencia</label><p className="office-help">Mapa oscuro y densidad: pendientes de evaluación.</p></div>
      </details>
      {cluster&&<div ref={clusterPanel} hidden={!!selectedId}><ClusterExplorer key={cluster.key} feature={cluster} repo={repo} filters={clusterFilters} select={id=>{if(runtime){const center=runtime.map.getCenter();actions.current.rememberViewport?.({latitude:center.lat,longitude:center.lng,zoom:runtime.map.getZoom()})}clusterContext.current={id,signature:JSON.stringify(clusterFilters)};actions.current.select(id)}} close={closeCluster} zoom={zoomCluster} canZoom={!!runtime&&runtime.map.getZoom()<19} denied={denied}/></div>}

      {error && <div className="office-map-notice" role="alert"><p>{error}</p><button onClick={() => setRetry(n => n + 1)}>Reintentar puntos</button></div>}
      {!busy && result?.total === 0 && !error && <p className="office-map-empty" role="status">{modernMarkers?'No hay coincidencias con coordenadas en esta área.':selectionReference?'No hay resultados del filtro en esta vista. La selección es una referencia.':'No hay farmacias con coordenadas en esta vista.'}</p>}
    </div>
    <div className="office-map-foot"><span>{tilesFailed ? referenceLoaded&&showReference ? 'Teselas OSM no disponibles · contorno de referencia local' : 'Teselas OSM no disponibles · usa el listado' : 'OpenStreetMap'}</span><a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener noreferrer">Reportar un problema del mapa</a></div>
    {selectedId&&selectionReference&&!busy&&<p className="office-selection-reference">{modernMarkers?'La selección no aparece como punto individual en esta vista. El mapa conserva únicamente los resultados del filtro.':'Ubicación seleccionada como referencia. Los filtros y sus conteos se conservan.'}</p>}
    {colorReady ? <div className="office-map-legend" aria-label="Leyenda de disponibilidad">{stateOrder.map(state => <span key={state}><i className={`office-point office-point-${state}`} aria-hidden="true" />{labels[state]}</span>)}<p>{modernMarkers?productContext?.label:'Última variante coincidente'} · última revisión conocida{filters.to ? ` hasta ${filters.to}` : ''}. Cada farmacia cuenta una vez. {modernMarkers&&view&&individualMarkersAt(view.zoom)?'Cada círculo identifica una farmacia. Los marcadores superpuestos permiten elegir el establecimiento exacto.':'Los segmentos del anillo muestran la composición exacta del grupo.'}</p></div> : <p className="office-map-neutral"><i className="office-point office-point-general" aria-hidden="true" />{modernMarkers&&productContext?contextMessage(productContext):'Marcadores neutrales. Selecciona producto o sabor para ver disponibilidad.'}</p>}
  </section>
}
