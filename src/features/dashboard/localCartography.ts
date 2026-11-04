import type * as Leaflet from 'leaflet'
import type { FeatureCollection, Geometry } from 'geojson'
import roadsText from '../../../cartography/data/roads.geojson?raw'
import areasText from '../../../cartography/data/areas.geojson?raw'
import buildingsText from '../../../cartography/data/buildings.geojson?raw'
import placesText from '../../../cartography/data/places.geojson?raw'
import manifest from '../../../cartography/data/manifest.json'

type Collection = FeatureCollection<Geometry, Record<string, string>>
export const localBounds: [[number, number], [number, number]] = [[-2.205, -79.898], [-2.182, -79.876]]
export const cartographyDate = manifest.osm_timestamp.slice(0, 10)
export function addLocalCartography(L: typeof Leaflet, map: Leaflet.Map) {
  const roads = JSON.parse(roadsText) as Collection, areas = JSON.parse(areasText) as Collection
  const buildings = JSON.parse(buildingsText) as Collection, places = JSON.parse(placesText) as Collection
  const renderer = L.canvas({ padding: 0.25 })
  L.geoJSON(areas, { interactive: false, style: feature => ({
    renderer, color: feature?.properties?.natural === 'water' ? '#b9d6df' : '#cfddc5',
    fillColor: feature?.properties?.natural === 'water' ? '#cde3e9' : '#dce8d2', fillOpacity: 1, weight: 1,
  }) }).addTo(map)
  L.geoJSON(buildings, { interactive: false,
    style: { renderer, color: '#d8ddd6', fillColor: '#e4e7e0', fillOpacity: 0.85, weight: 0.5 },
  }).addTo(map)
  const roadWidth = (kind?: string) => ['primary', 'secondary', 'tertiary', 'trunk'].includes(kind ?? '') ? 5 : kind === 'footway' || kind === 'path' ? 1.5 : 3
  L.geoJSON(roads, { interactive: false,
    style: feature => ({ renderer, color: '#cbd1c9', weight: roadWidth(feature?.properties?.highway) + 2, opacity: 1 }),
  }).addTo(map)
  L.geoJSON(roads, { interactive: false,
    style: feature => ({ renderer, color: '#ffffff', weight: roadWidth(feature?.properties?.highway), opacity: 1 }),
  }).addTo(map)
  const labels = L.layerGroup().addTo(map)
  const named = new Map<string, { lat: number; lng: number; length: number; place: boolean }>()
  for (const feature of [...roads.features, ...areas.features, ...places.features]) {
    const name = feature.properties.name
    if (!name) continue
    const geometry = feature.geometry
    if (geometry.type === 'Point') {
      named.set(name, { lat: geometry.coordinates[1]!, lng: geometry.coordinates[0]!, length: 10000, place: true })
    } else if (geometry.type === 'LineString' || geometry.type === 'Polygon') {
      const coords = geometry.type === 'Polygon' ? geometry.coordinates[0]! : geometry.coordinates
      let longest = 0, center = coords[0]!
      for (let i = 1; i < coords.length; i++) {
        const a = coords[i - 1]!, b = coords[i]!, length = Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!)
        if (length > longest && (a[0]! + b[0]!) / 2 >= -79.898 && (a[0]! + b[0]!) / 2 <= -79.876 && (a[1]! + b[1]!) / 2 >= -2.205 && (a[1]! + b[1]!) / 2 <= -2.182) { longest = length; center = [(a[0]! + b[0]!) / 2, (a[1]! + b[1]!) / 2] }
      }
      if (geometry.type === 'Polygon' && coords.length) center = [coords.reduce((n, c) => n + c[0]!, 0) / coords.length, coords.reduce((n, c) => n + c[1]!, 0) / coords.length]
      if (longest > (named.get(name)?.length ?? 0)) named.set(name, {
        lat: center[1]!, lng: center[0]!, length: longest, place: geometry.type === 'Polygon',
      })
    }
  }
  function renderLabels() {
    labels.clearLayers()
    const occupied: { x: number; y: number; width: number }[] = []
    for (const [name, location] of [...named].sort((a, b) => Number(/9 de Octubre|Centenario|Chile|Pedro Carbo|Simón Bolívar/.test(b[0])) - Number(/9 de Octubre|Centenario|Chile|Pedro Carbo|Simón Bolívar/.test(a[0])) || Number(b[1].place) - Number(a[1].place) || b[1].length - a[1].length)) {
      if (map.getZoom() < 15 && !location.place) continue
      const pixel = map.latLngToContainerPoint([location.lat, location.lng]), size = map.getSize(), width = Math.min(190, name.length * 6.2 + 12)
      if (pixel.x < width / 2 || pixel.x > size.x - width / 2 || pixel.y < 35 || pixel.y > size.y - 30) continue
      if (occupied.some(p => Math.abs(p.x - pixel.x) < (p.width + width) / 2 + 10 && Math.abs(p.y - pixel.y) < 30)) continue
      occupied.push({ x: pixel.x, y: pixel.y, width })
      const text = document.createElement('span'); text.textContent = name
      L.marker([location.lat, location.lng], { interactive: false, keyboard: false,
        icon: L.divIcon({ className: 'local-map-label' + (location.place ? ' local-map-place' : ''), html: text, iconSize: [width, 20], iconAnchor: [width / 2, 10] }),
      }).addTo(labels)
    }
  }
  map.on('moveend zoomend resize', renderLabels); renderLabels()
  map.attributionControl.addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> · <a href="/cartography-license.html" target="_blank" rel="noreferrer">ODbL</a>')
  return () => map.off('moveend zoomend resize', renderLabels)
}
