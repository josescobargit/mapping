import { useRef,useState,useEffect } from 'react'
import type { Candidate,Catalogues,Drafts,Store,StoreRepository } from './types'
import { storeData } from './types'
import { readGPS } from '../execution/types'

type Draft={name:string;address:string;reference:string;latitude:string;longitude:string;city:string;zone:string;chain:string;active:boolean;reason:string;duplicateReason:string;key:string;version:number|null}
export function StoreForm({repo,catalogues,store,request=false,drafts,onSaved,onCancel}:{repo:StoreRepository;catalogues:Catalogues;store?:Store;request?:boolean;drafts:Drafts;onSaved:(id:string)=>void;onCancel:()=>void}){
 const draftKey=request?'new-request':store?`edit:${store.id}`:'new-store'
 const [draft,setDraft]=useState<Draft>(()=>(drafts.get(draftKey) as Draft|undefined)??{name:store?.name??'',address:store?.address??'',reference:store?.business_reference??'',latitude:store?.latitude?.toString()??'',longitude:store?.longitude?.toString()??'',city:catalogues.zones.find(z=>z.id===store?.zone_id)?.city_id??'',zone:store?.zone_id??'',chain:store?.chain_id??'',active:store?.active??true,reason:'',duplicateReason:'',key:crypto.randomUUID(),version:store?.row_version??null})
 const [locating,setLocating]=useState(false),[locateNote,setLocateNote]=useState('')
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[candidates,setCandidates]=useState<Candidate[]>([]),[reviewed,setReviewed]=useState(false)
 useEffect(()=>{drafts.set(draftKey,draft)},[drafts,draftKey,draft])
 const live=useRef(true);useEffect(()=>{live.current=true;return()=>{live.current=false}},[])
 function change<K extends keyof Draft>(key:K,value:Draft[K]){const next={...draft,[key]:value,...(key==='city'?{zone:''}:{})};setDraft(next);drafts.set(draftKey,next);if(!['reason','duplicateReason'].includes(key))setReviewed(false)}
 async function submit(event:React.FormEvent){event.preventDefault();setError('');setBusy(true);try{
  const data=storeData(draft);if(!draft.zone)throw Error('Selecciona una zona de la ciudad indicada.')
  const found=await repo.candidates(draft.zone,data,store?.id??null);if(!live.current)return;setCandidates(found)
  if(found.length&&!reviewed){setReviewed(true);return}
  const id=request?await repo.request({zone:draft.zone,chain:draft.chain||null,data,key:draft.key}):await repo.save({id:store?.id??null,zone:draft.zone,chain:draft.chain||null,data,active:draft.active,version:draft.version,key:draft.key,reason:draft.reason,duplicateReason:draft.duplicateReason.trim()||null})
  drafts.delete(draftKey);if(live.current)onSaved(id)
 }catch(e){if(live.current)setError(e instanceof Error?e.message:'No se pudo guardar.')}finally{if(live.current)setBusy(false)}}
 async function locate(){setLocating(true);setLocateNote('');const gps=await readGPS(navigator.geolocation);if(!live.current)return;setLocating(false)
  if(gps.availability==='ok'&&gps.latitude!==undefined&&gps.longitude!==undefined){const latitude=gps.latitude.toFixed(6),longitude=gps.longitude.toFixed(6);setDraft(d=>({...d,latitude,longitude}));setReviewed(false);setLocateNote(`Ubicación tomada (precisión aprox. ${Math.round(gps.accuracy??0)} m).`)}
  else setLocateNote(gps.availability==='denied'?'Permiso de ubicación denegado. Actívalo en el navegador.':gps.availability==='timeout'?'No se obtuvo señal a tiempo. Intenta de nuevo al aire libre.':!window.isSecureContext?'El navegador solo permite ubicación en conexiones seguras (https).':'Ubicación no disponible en este dispositivo.')}
 return <form className="preview-form m02-form" onSubmit={event=>void submit(event)}>
  <label>Nombre del establecimiento<input required maxLength={160} value={draft.name} onChange={e=>change('name',e.target.value)} /></label>
  <label>Cadena<select value={draft.chain} onChange={e=>change('chain',e.target.value)}><option value="">Negocio independiente</option>{catalogues.chains.filter(c=>c.active||c.id===draft.chain).map(c=><option key={c.id} value={c.id}>{c.name}{c.active?'':' · Inactiva'}</option>)}</select></label>
  <label>Ciudad<select required value={draft.city} onChange={e=>change('city',e.target.value)}><option value="">Selecciona una ciudad</option>{catalogues.cities.filter(c=>c.active).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
  <label>Zona<select required value={draft.zone} onChange={e=>change('zone',e.target.value)}><option value="">Selecciona una zona</option>{catalogues.zones.filter(z=>z.city_id===draft.city&&z.active).map(z=><option key={z.id} value={z.id}>{z.name}</option>)}</select></label>
  <label className="span-all">Dirección<input required maxLength={500} value={draft.address} onChange={e=>change('address',e.target.value)} /></label>
  <label>Latitud<input type="number" step="any" min={-90} max={90} value={draft.latitude} onChange={e=>change('latitude',e.target.value)} /></label>
  <label>Longitud<input type="number" step="any" min={-180} max={180} value={draft.longitude} onChange={e=>change('longitude',e.target.value)} /></label>
  <div className="span-all store-locate"><button type="button" disabled={locating} onClick={()=>void locate()}>{locating?'Obteniendo ubicación…':'Usar mi ubicación actual'}</button>{locateNote&&<span className="small" role="status">{locateNote}</span>}</div>
  <p className="small span-all">Coordenadas opcionales: usa tu ubicación estando en el local o escríbelas a mano. Completa ambas o deja ambas vacías.</p>
  <label>Referencia de identificación (opcional)<input maxLength={64} value={draft.reference} onChange={e=>change('reference',e.target.value)} /></label>
  {!request&&<><label>Estado<select value={draft.active?'active':'inactive'} onChange={e=>change('active',e.target.value==='active')}><option value="active">Activo</option><option value="inactive">Inactivo</option></select></label><label className="span-all">Motivo del registro o cambio<input required maxLength={200} value={draft.reason} onChange={e=>change('reason',e.target.value)} /></label></>}
  {candidates.length>0&&<div className="span-all m02-notice" role="status"><b>Posibles coincidencias para revisar</b><p>No se fusionan locales automáticamente. Puedes volver, vincular un existente al resolver una solicitud o justificar que son establecimientos distintos.</p>{candidates.map(c=><p key={c.id}>{c.name} · {c.address} · {c.active?'Activo':'Inactivo'}</p>)}{!request&&<label>Justificación si es un establecimiento distinto<input maxLength={200} value={draft.duplicateReason} onChange={e=>change('duplicateReason',e.target.value)} /></label>}</div>}
  {error&&<p className="span-all" role="alert">{error}</p>}
  <div className="action-row span-all"><button className="button primary" disabled={busy} type="submit">{busy?'Guardando…':request?'Enviar solicitud':reviewed?'Confirmar y guardar':'Guardar establecimiento'}</button><button type="button" disabled={busy} onClick={onCancel}>Volver</button></div>
 </form>
}
