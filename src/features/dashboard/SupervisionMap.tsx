import{useEffect,useRef,useState}from'react'
import type * as Leaflet from'leaflet'
import'leaflet/dist/leaflet.css'
import type{Drafts}from'../stores/types'
import{coordinateValid,pointStatus}from'./types'
import type{Point}from'./types'
type View={center:[number,number];zoom:number}
export function SupervisionMap({points,role,tiles,drafts,viewKey}:{points:Point[];role:string;tiles:boolean;drafts:Drafts;viewKey:string}){
 const container=useRef<HTMLDivElement>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true)
 useEffect(()=>{let disposed=false,map:Leaflet.Map|undefined,resizeObserver:ResizeObserver|undefined
 void import('leaflet').then(L=>{if(disposed||!container.current)return;setError('');map=L.map(container.current,{scrollWheelZoom:false,maxZoom:18,minZoom:2,attributionControl:true});map.attributionControl.setPrefix('Leaflet');map.attributionControl.addAttribution('PDV de APP MAPEO · sin seguimiento de personas')
 const valid=points.filter(p=>coordinateValid(p.latitude,p.longitude)),saved=drafts.get('m06-map:'+viewKey) as View|undefined
 if(saved)map.setView(saved.center,saved.zoom);else if(valid.length)map.fitBounds(L.latLngBounds(valid.map(p=>[p.latitude,p.longitude] as[number,number])),{padding:[35,35],maxZoom:14});else map.setView([-1.8,-78.2],6)
 const markers=L.layerGroup().addTo(map)
 function render(){if(!map||disposed)return;markers.clearLayers();const groups=new Map<string,Point[]>();for(const point of valid){const pixel=map.latLngToContainerPoint([point.latitude,point.longitude]),key=`${Math.floor(pixel.x/52)}:${Math.floor(pixel.y/52)}`;groups.set(key,[...(groups.get(key)??[]),point])}
 for(const rows of groups.values()){const p=rows[0]!,multiple=rows.length>1,issue=rows.some(r=>r.incidents>0||r.partial>0||r.overdue>0),marker=L.marker([p.latitude,p.longitude],{title:multiple?`${rows.length} PDV próximos; abrir resumen`:p.name+' · '+pointStatus(p),alt:multiple?`${rows.length} establecimientos`:p.name,icon:L.divIcon({className:'m06-marker'+(issue?' m06-marker-alert':''),html:`<span>${multiple?rows.length:'•'}</span>`,iconSize:[44,44],iconAnchor:[22,22]})});const popup=document.createElement('div');popup.className='m06-popup';if(multiple){const title=document.createElement('strong');title.textContent=rows.length+' PDV próximos';popup.append(title);const zoom=document.createElement('button');zoom.textContent='Acercar este grupo';zoom.onclick=()=>map?.fitBounds(L.latLngBounds(rows.map(p=>[p.latitude,p.longitude] as[number,number])),{maxZoom:Math.min(18,(map?.getZoom()??12)+2),padding:[30,30]});popup.append(zoom)}for(const row of rows){const item=document.createElement('p'),title=document.createElement('strong');title.textContent=row.name;item.append(title,document.createElement('br'),document.createTextNode(`${pointStatus(row)} · ${row.planned} programadas · ${row.in_progress} en curso · ${row.finished} finalizadas · ${row.cancelled} canceladas · ${row.partial} parciales · ${row.incidents} incidencias abiertas`));for(const[module,id,label]of[['locales',row.can_open?row.id:null,'Ver PDV'],['ejecucion',row.assignment_id,'Ver visita'],['reportes',row.report_id,'Ver reporte'],['incidencias',row.case_id,'Ver incidencia']])if(id){const link=document.createElement('a');link.href=`#/${role}/${module}/${id}`;link.textContent=label!;item.append(document.createElement('br'),link)}popup.append(item)}marker.bindPopup(popup,{maxWidth:320,maxHeight:280}).addTo(markers)}
 }
 resizeObserver=new ResizeObserver(()=>{if(!disposed&&map)map.invalidateSize({animate:false})});resizeObserver.observe(container.current);render();map.on('moveend',()=>{if(!map||disposed)return;const center=map.getCenter();drafts.set('m06-map:'+viewKey,{center:[center.lat,center.lng],zoom:map.getZoom()});render()});if(tiles)L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',updateWhenIdle:true,keepBuffer:1}).on('tileerror',(event:Leaflet.TileErrorEvent)=>{event.tile.style.display='none';if(!disposed)setError('No se pudo cargar el mapa base. Los PDV y listados autorizados siguen disponibles; revisa tu conexión.')}).addTo(map)
 setLoading(false)
 }).catch(()=>{if(!disposed){setError('No se pudo iniciar el mapa. Consulta el listado autorizado y vuelve a intentar.');setLoading(false)}})
 return()=>{disposed=true;resizeObserver?.disconnect();if(map){map.off('moveend');map.remove();map=undefined}}
 },[points,role,tiles,drafts,viewKey])
 return <>{loading&&<p role="status">Preparando mapa local…</p>}<div ref={container} className="m06-map" role="region" aria-label="Mapa interactivo de establecimientos autorizados"/>{error&&<p role="status">{error}</p>}</>
}
