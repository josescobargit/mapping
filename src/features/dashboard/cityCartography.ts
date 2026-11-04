import type * as Leaflet from 'leaflet'
import type { FeatureCollection,Geometry,Feature } from 'geojson'
import catalog from '../../../cartography/cities-manifest.json'
type Collection=FeatureCollection<Geometry,Record<string,string>>
// Public OSM geometry only, retained across authorized point refreshes in this page.
// No store, visit, user or Supabase response enters this bounded memory cache.
const publicGeometry=new Map<string,Collection>()
export const cartographyCities=catalog.cities
export const cityCoverage=(latitude:number,longitude:number)=>catalog.cities.some(c=>latitude>=c.extent[0]!&&latitude<=c.extent[2]!&&longitude>=c.extent[1]!&&longitude<=c.extent[3]!)
// Only public geography is fetched. Operational points remain separate, authorized M06 RPC data.
export function addCityCartography(L:typeof Leaflet,map:Leaflet.Map,onStatus?:(message:string,loading:boolean)=>void){
 let disposed=false,revision=0,timer:ReturnType<typeof setTimeout>|undefined
 const controller=new AbortController(),cache=new Map<string,Promise<Collection>>()
 const areaLayer=L.layerGroup().addTo(map),roadLayer=L.layerGroup().addTo(map),frontLayer=L.layerGroup().addTo(map),labels=L.layerGroup().addTo(map),renderer=L.canvas({padding:0.25})
 function intersects(b:number[]){return map.getBounds().intersects([[b[0]!,b[1]!],[b[2]!,b[3]!]])}
 function read(path:string){const saved=publicGeometry.get(path);if(saved){publicGeometry.delete(path);publicGeometry.set(path,saved);return Promise.resolve(saved)}let pending=cache.get(path);if(!pending){pending=fetch(path,{credentials:'omit',redirect:'error',signal:controller.signal}).then(async r=>{if(!r.ok)throw Error('Cartografía no disponible');const data=await r.json() as Collection;if(data.type!=='FeatureCollection'||!Array.isArray(data.features))throw Error('Cartografía inválida');publicGeometry.set(path,data);while(publicGeometry.size>32)publicGeometry.delete(publicGeometry.keys().next().value!);return data}).catch(error=>{cache.delete(path);throw error});cache.set(path,pending)}return pending}
 const width=(kind?:string)=>['motorway','trunk','primary','secondary','tertiary'].includes((kind??'').replace('_link',''))?5:['footway','path','steps','cycleway'].includes(kind??'')?1.5:3
 function labelFeatures(features:Collection['features']){
  const names=new Map<string,{point:[number,number];place:boolean;importance:number}>(),occupied:{x:number;y:number;width:number}[]=[]
  for(const f of features){
   const name=f.properties.name;if(!name)continue
   const g=f.geometry;let point:[number,number]|undefined
   if(g.type==='Point')point=[g.coordinates[1]!,g.coordinates[0]!]
   else if(g.type==='LineString'&&g.coordinates.length){
    const candidates=g.coordinates.filter(c=>map.getBounds().contains([c[1]!,c[0]!]))
    if(candidates.length){const c=candidates[Math.floor(candidates.length/2)]!;point=[c[1]!,c[0]!]}
   }
   if(!point)continue
   const place=g.type==='Point',importance=place?10:['motorway','trunk','primary'].includes(f.properties.highway??'')?5:f.properties.highway==='secondary'?4:1
   if((names.get(name)?.importance??0)<importance)names.set(name,{point,place,importance})
  }
  for(const[name,value]of [...names].sort((a,b)=>b[1].importance-a[1].importance)){
   if(map.getZoom()<13&&!value.place)continue
   if(map.getZoom()<9&&value.place&&!['Quito','Guayaquil'].includes(name))continue
   const p=map.latLngToContainerPoint(value.point),size=map.getSize(),w=Math.min(190,name.length*6.2+12)
   if(p.x<w/2||p.x>size.x-w/2||p.y<35||p.y>size.y-30||occupied.some(x=>Math.abs(x.x-p.x)<(x.width+w)/2+10&&Math.abs(x.y-p.y)<30))continue
   occupied.push({x:p.x,y:p.y,width:w});const text=document.createElement('span');text.textContent=name
   L.marker(value.point,{interactive:false,keyboard:false,icon:L.divIcon({className:'local-map-label'+(value.place?' local-map-place':''),html:text,iconSize:[w,20],iconAnchor:[w/2,10]})}).addTo(labels)
  }
 }
 async function render(){
  const current=++revision,level=map.getZoom()>=13?'detail':'overview'
  const files=catalog.cities.filter(c=>intersects(c.extent)).flatMap(c=>c.chunks.filter(chunk=>chunk.level===level&&intersects(chunk.bounds)))
  map.getContainer().dataset.cartography='loading';onStatus?.('',true)
  try{
   const data=await Promise.all(files.map(f=>read(f.path)))
   // Bound retained public geometry when a phone pans through many districts.
   const visible=new Set(files.map(f=>f.path));for(const path of cache.keys()){if(cache.size<=32)break;if(!visible.has(path))cache.delete(path)}
   if(disposed||current!==revision)return
   areaLayer.clearLayers();roadLayer.clearLayers();frontLayer.clearLayers();labels.clearLayers()
   const features=data.flatMap(d=>d.features),roads:Collection={type:'FeatureCollection',features:features.filter(f=>!!f.properties.highway)},areas:Collection={type:'FeatureCollection',features:features.filter(f=>!f.properties.highway&&f.geometry.type==='Polygon')}
   const style=(f?:Feature<Geometry,Record<string,string>>)=>({renderer,color:f?.properties.natural==='water'||f?.properties.waterway==='riverbank'?'#b9d6df':'#cfddc5',fillColor:f?.properties.natural==='water'||f?.properties.waterway==='riverbank'?'#cde3e9':'#dce8d2',fillOpacity:1,weight:1})
   L.geoJSON(areas,{interactive:false,style}).addTo(areaLayer)
   L.geoJSON(roads,{interactive:false,style:f=>({renderer,color:'#cbd1c9',weight:width(f?.properties.highway)+2,opacity:1})}).addTo(roadLayer)
   L.geoJSON(roads,{interactive:false,style:f=>({renderer,color:'#ffffff',weight:width(f?.properties.highway),opacity:1})}).addTo(frontLayer)
   labelFeatures(features);map.getContainer().dataset.cartography=files.length?'ready':'outside';map.getContainer().dataset.cartographyFiles=String(files.length)
   map.getContainer().dataset.cartographyCity=catalog.cities.find(c=>map.getCenter().lat>=c.extent[0]!&&map.getCenter().lat<=c.extent[2]!&&map.getCenter().lng>=c.extent[1]!&&map.getCenter().lng<=c.extent[3]!)?.id??'regional'
   onStatus?.(files.length?'':'Fuera de la cartografía local de Quito y Guayaquil. Las coordenadas de los establecimientos se conservan.',false)
  }catch{if(!disposed&&current===revision){map.getContainer().dataset.cartography='error';onStatus?.('No se pudo cargar la cartografía de este sector. Verifica la conexión y vuelve a encuadrar; el listado autorizado permanece disponible.',false)}}
 }
 const schedule=()=>{clearTimeout(timer);map.getContainer().dataset.cartography='loading';onStatus?.('',true);timer=setTimeout(()=>void render(),150)}
 map.on('moveend zoomend resize',schedule);void render()
 map.attributionControl.addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> · <a href="/cartography-license.html" target="_blank" rel="noreferrer">ODbL</a>')
 return()=>{disposed=true;revision++;clearTimeout(timer);controller.abort();map.off('moveend zoomend resize',schedule);cache.clear()}
}
