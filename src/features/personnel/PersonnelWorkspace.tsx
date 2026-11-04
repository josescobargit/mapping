import { useCallback,useEffect,useRef,useState } from 'react'
import { Panel } from '../../components/Primitives'
import type { Access } from '../auth/types'
import type { Drafts } from '../stores/types'
import { useQuery } from '../stores/useQuery'
import type { Personnel,Person,PersonnelRepository,Change } from './types'
import { personnelRole,personnelState } from './types'

type Props={repo:PersonnelRepository;access:Extract<Access,{status:'active'}>;drafts:Drafts}
export function PersonnelWorkspace(props:Props){
 if(props.access.role!=='admin'||props.access.scope_mode!=='global')return <Panel title="Personal no autorizado"><p>Requiere un administrador global vigente.</p></Panel>
 return <PersonnelContent {...props}/>
}
function PersonnelContent({repo,drafts}:Props){
 const query=useQuery(useCallback(()=>repo.load(),[repo]),true)
 const [selected,setSelected]=useState<string|null>(null),[creating,setCreating]=useState(false),[search,setSearch]=useState(''),[filter,setFilter]=useState('all'),[notice,setNotice]=useState(''),[createRevision,setCreateRevision]=useState(0)
 const data=query.data,person=data?.users.find(p=>p.id===selected)
 const rows=data?.users.filter(p=>(filter==='all'||personnelState(p)===filter)&&[p.label,p.alias,personnelRole[p.role??'field']].join(' ').toLocaleLowerCase().includes(search.toLocaleLowerCase()))??[]
 function saved(message:string){setNotice(message);query.reload()}
 return <div className="personnel-workspace">
  <div className="page-heading"><div><h1>Usuarios y perfiles</h1><p>Personal, territorios y acceso individual · aceptación ficticia.</p></div><button className="button primary" onClick={()=>{setCreating(true);setSelected(null)}}>Crear cuenta</button></div>
  {notice&&<p role="status">{notice}</p>}
  {query.error&&<div role="alert"><p>{query.error}</p><button onClick={query.reload}>Reintentar</button></div>}
  {creating&&<CreatePerson key={createRevision} repo={repo} drafts={drafts} close={()=>setCreating(false)} done={id=>{setCreating(false);setSelected(id);saved('Identidad creada sin permisos. Asigna rol y territorio para habilitarla.')}}/>}
  {person&&data&&<EditPerson key={person.id} person={person} data={data} repo={repo} drafts={drafts} done={saved} close={()=>setSelected(null)}/>}
  <Panel title="Personal registrado" action={<button onClick={query.reload} disabled={query.loading}>Actualizar personal</button>}>
   <div className="preview-form m02-filters"><label>Buscar personal<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label><label>Estado de cuenta<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Todos</option>{['Activo','Pendiente de habilitación','Suspendido','Desactivado'].map(s=><option key={s}>{s}</option>)}</select></label></div>
   {query.loading?<p role="status">Consultando personal autorizado…</p>:<><p>{rows.length} de {data?.users.length??0} personas</p><div className="m02-records">{rows.map(p=><article className="m02-record" key={p.id}><div><strong>{p.label||'Identidad sin nombre'}</strong><p>{p.alias||'Sin correo disponible'}</p><p>{p.role?personnelRole[p.role]:'Sin rol'} · {p.scope==='global'?'Global':p.zones.map(id=>data?.zones.find(z=>z.id===id)?.name??'Zona no disponible').join(', ')||'Sin territorio'}</p></div><div><span className="badge">{personnelState(p)}</span><button onClick={()=>{setSelected(p.id);setCreating(false);setNotice('')}} aria-label={'Administrar '+p.label}>Administrar</button></div></article>)}{!rows.length&&<p>No hay personas que coincidan.</p>}</div></>}
  </Panel>
  {data&&<><Territories repo={repo} data={data} done={saved}/><Panel title="Auditoría de aprovisionamiento"><p>Últimas {data.operations.length} operaciones administrativas. Los códigos de acceso nunca se guardan en este historial.</p><div className="m02-records">{data.operations.map(op=><article key={op.id} className="m02-record"><div><strong>{({create:'Alta de identidad',code:'Renovación de acceso',access:'Cambio de permisos',supervision:'Asignación de supervisor','revoke-supervision':'Revocación de supervisión',city:'Registro de ciudad',zone:'Registro de zona',cancel:'Cancelación'} as Record<string,string>)[op.kind]??op.kind}</strong><p>{op.reason}</p><small>{new Date(op.created_at).toLocaleString('es-EC')} · {op.id}</small></div><span className="badge">{op.state==='completed'?'Completada':op.state==='cancelled'?'Cancelada':'Pendiente'}</span>{op.state==='pending'&&op.kind==='create'&&<button onClick={()=>{drafts.set('personnel-create',{name:'Prueba '+String(op.payload.alias).split('@')[0],alias:String(op.payload.alias),reason:op.reason,key:op.id});setCreateRevision(x=>x+1);setCreating(true);setSelected(null)}}>Retomar alta</button>}</article>)}{!data.operations.length&&<p>Sin operaciones administrativas registradas.</p>}</div></Panel><IdentityAudit repo={repo}/></>}
 </div>
}
function IdentityAudit({repo}:{repo:PersonnelRepository}){
 const query=useQuery(useCallback(()=>repo.audit(),[repo]))
 return <details><summary>Eventos de roles, territorios y supervisión</summary><Panel title="Historial de identidad" action={<button onClick={query.reload}>Actualizar eventos</button>}><p>Últimos 100 eventos. El historial completo se conserva en el backend.</p>{query.loading?<p role="status">Consultando auditoría…</p>:query.error?<p role="alert">{query.error}</p>:<div className="m02-records">{query.data?.map(e=><article className="m02-record" key={e.id}><div><strong>{e.entity_name} · {e.action}</strong><p>{e.reason??'Operación del sistema'}</p><small>{e.actor_name??'Sistema'} · {new Date(e.occurred_at).toLocaleString('es-EC')} · {e.entity_id}</small></div></article>)}</div>}</Panel></details>
}
function CreatePerson({repo,drafts,done,close}:{repo:PersonnelRepository;drafts:Drafts;done:(id:string)=>void;close:()=>void}){
 type Draft={name:string;alias:string;reason:string;key:string;created?:string}
 const [draft,setDraft]=useState<Draft>(()=>drafts.get('personnel-create') as Draft??{name:'Prueba ',alias:'',reason:'',key:crypto.randomUUID()})
 const [busy,setBusy]=useState(false),[error,setError]=useState('')
 function change(value:Draft){setDraft(value);drafts.set('personnel-create',value)}
 async function save(){setBusy(true);setError('');try{
  let id=draft.created
  if(!id){const result=await repo.apply({kind:'create',payload:{alias:draft.alias.trim().toLowerCase()},operation_key:draft.key,reason:draft.reason.trim()});if(!result.user)throw Error('Identidad no confirmada.');id=result.user;change({...draft,created:id})}
  await repo.label(id,draft.name.trim(),draft.reason.trim());drafts.delete('personnel-create');done(id)
 }catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <Panel title="Nueva identidad de aceptación"><p>Usa un nombre iniciado por «Prueba» y un correo ficticio .invalid o .test. No se envía correo ni se permite registro público.</p><form className="preview-form m02-form" onSubmit={e=>{e.preventDefault();void save()}}>
  <label>Nombre de prueba<input required minLength={8} maxLength={120} pattern="Prueba .+" value={draft.name} onChange={e=>change({...draft,name:e.target.value})}/></label>
  <label>Correo ficticio<input required type="email" maxLength={180} disabled={!!draft.created} value={draft.alias} onChange={e=>change({...draft,alias:e.target.value,key:crypto.randomUUID()})}/></label>
  <label className="span-all">Motivo del alta<input required maxLength={500} disabled={!!draft.created} value={draft.reason} onChange={e=>change({...draft,reason:e.target.value,key:crypto.randomUUID()})}/></label>
  {error&&<p role="alert">{error} Identificador: {draft.key}. Si el alta quedó pendiente, conserva estos datos.</p>}
  <div className="action-row span-all"><button className="button primary" disabled={busy}>Crear identidad</button><button type="button" disabled={busy} onClick={close}>Cerrar</button></div>
 </form></Panel>
}
function EditPerson({person,data,repo,drafts,done,close}:{person:Person;data:Personnel;repo:PersonnelRepository;drafts:Drafts;done:(s:string)=>void;close:()=>void}){
 type Draft={label:string;role:'admin'|'supervisor'|'field';scope:'global'|'zones';state:string;zones:string[];reason:string;key:string;supervisor:string}
 const existing=data.supervision.find(s=>s.worker_id===person.id&&!s.revoked_at)
 const fromPerson=():Draft=>({label:person.label||'Prueba Administrador de aceptación',role:person.role??'field',scope:person.scope,state:person.active?'active':person.zones.length?'suspended':'inactive',zones:person.zones,reason:'',key:crypto.randomUUID(),supervisor:existing?.supervisor_id??''})
 const [draft,setDraft]=useState<Draft>(()=>drafts.get('personnel-edit:'+person.id) as Draft??fromPerson())
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[code,setCode]=useState(''),[visible,setVisible]=useState(false),[copied,setCopied]=useState(false),[confirm,setConfirm]=useState(false)
 const codeExpiry=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
 useEffect(()=>()=>clearTimeout(codeExpiry.current),[])
 function change(next:Draft){const supervisor=data.users.find(p=>p.id===next.supervisor);const value={...next,supervisor:next.role!=='field'||next.state==='inactive'||!supervisor?.active||!supervisor.zones.some(z=>next.zones.includes(z))?'':next.supervisor,key:crypto.randomUUID()};setDraft(value);drafts.set('personnel-edit:'+person.id,value);setConfirm(false)}
 const supervisors=data.users.filter(p=>p.active&&p.role==='supervisor'&&p.zones.some(z=>draft.zones.includes(z)))
 const global=draft.role==='admin'&&draft.scope==='global'
 async function apply(){setBusy(true);setError('');setCode('');try{
  if(!draft.reason.trim())throw Error('Indica un motivo.')
  if(draft.state==='inactive'&&!confirm)throw Error('Confirma la retirada de territorios y relaciones.')
  if(global&&!confirm)throw Error('Confirma explícitamente el alcance global.')
  if(draft.label!==person.label)await repo.label(person.id,draft.label,draft.reason)
  await repo.apply({kind:'access',payload:{user:person.id,role:draft.role,scope:draft.role==='admin'?draft.scope:'zones',active:draft.state==='active',zones:global||draft.state==='inactive'?[]:draft.zones,confirm_global:global&&confirm},reason:draft.reason,operation_key:draft.key})
  const fresh=await repo.load(),old=fresh.supervision.find(s=>s.worker_id===person.id&&!s.revoked_at)
  if(old&&old.supervisor_id!==draft.supervisor)await repo.apply({kind:'revoke-supervision',payload:{link:old.id},reason:draft.reason,operation_key:crypto.randomUUID()})
  if(draft.role==='field'&&draft.state==='active'&&draft.supervisor&&old?.supervisor_id!==draft.supervisor)await repo.apply({kind:'supervision',payload:{supervisor:draft.supervisor,worker:person.id},reason:draft.reason,operation_key:crypto.randomUUID()})
  drafts.delete('personnel-edit:'+person.id);setDraft({...draft,key:crypto.randomUUID(),reason:'',zones:global||draft.state==='inactive'?[]:draft.zones});setConfirm(false);done('Permisos guardados. La autorización se comprueba en el servidor en cada operación.')
 }catch(e){setError((e as Error).message+' Puede haber cambios parciales: actualiza y revisa la auditoría antes de repetir.')}finally{setBusy(false)}}
 async function renew(){setBusy(true);setError('');setCode('');setVisible(false);setCopied(false);try{
  if(!draft.reason.trim())throw Error('Indica el motivo de la renovación.')
  const result=await repo.apply({kind:'code',payload:{user:person.id,alias:person.alias},operation_key:crypto.randomUUID(),reason:draft.reason})
  if(!result.code)throw Error('Entrega no confirmada.');setCode(result.code);clearTimeout(codeExpiry.current);codeExpiry.current=setTimeout(()=>setCode(''),120000)
 }catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <Panel title={'Administrar · '+person.label} action={<button disabled={busy} onClick={close}>Cerrar edición</button>}><p>{person.alias} · {personnelState(person)}</p><form className="preview-form m02-form" onSubmit={e=>{e.preventDefault();void apply()}}>
  <label>Nombre registrado<input required minLength={8} maxLength={120} pattern="Prueba .+" value={draft.label} onChange={e=>change({...draft,label:e.target.value})}/></label>
  <label>Rol del usuario<select value={draft.role} onChange={e=>change({...draft,role:e.target.value as Draft['role'],scope:'zones',supervisor:''})}>{Object.entries(personnelRole).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
  <label>Estado de acceso<select value={draft.state} onChange={e=>change({...draft,state:e.target.value})}><option value="active">Activo</option><option value="suspended">Suspendido · conserva territorios</option><option value="inactive">Desactivado · retira territorios</option></select></label>
  {draft.role==='admin'&&<label>Ámbito administrativo<select value={draft.scope} onChange={e=>change({...draft,scope:e.target.value as Draft['scope']})}><option value="zones">Zonas autorizadas</option><option value="global">Global</option></select></label>}
  {!global&&<fieldset className="span-all personnel-zones"><legend>Ciudades y zonas autorizadas</legend>{data.cities.filter(c=>c.active).map(c=><div key={c.id}><strong>{c.name}</strong>{data.zones.filter(z=>z.city_id===c.id&&z.active).map(z=><label key={z.id}><input type="checkbox" checked={draft.zones.includes(z.id)} disabled={draft.state==='inactive'} onChange={e=>change({...draft,zones:e.target.checked?[...draft.zones,z.id]:draft.zones.filter(id=>id!==z.id)})}/>{z.name}</label>)}</div>)}{!data.zones.length&&<p>Registra primero una ciudad y una zona.</p>}</fieldset>}
  {draft.role==='field'&&<label>Supervisor responsable<select value={draft.supervisor} onChange={e=>change({...draft,supervisor:e.target.value})}><option value="">Sin supervisor asignado</option>{supervisors.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label>}
  <label className="span-all">Motivo administrativo<input required maxLength={500} value={draft.reason} onChange={e=>change({...draft,reason:e.target.value})}/></label>
  {(draft.state==='inactive'||global)&&<label className="span-all personnel-confirm"><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/>{global?'Confirmo el alcance global de este administrador.':'Confirmo desactivar el acceso y retirar sus territorios y relaciones incompatibles. No se borran reportes ni evidencias.'}</label>}
  {error&&<p role="alert" className="span-all">{error}</p>}
  <div className="action-row span-all"><button className="button primary" disabled={busy}>Guardar permisos</button><button type="button" disabled={busy||!person.active||!person.alias} onClick={()=>void renew()}>Renovar acceso individual</button></div>
 </form>{code&&<div className="m02-notice personnel-delivery"><h3>Entrega privada de un solo uso</h3><p>Entrega sólo a la persona identificada mediante un canal privado. Renovarlo invalida el código anterior. Se oculta de esta pantalla en dos minutos y no se guarda en borradores.</p><label>Código individual<input type={visible?'text':'password'} value={code} readOnly autoComplete="off" spellCheck={false}/></label><div className="action-row"><button onClick={()=>setVisible(!visible)}>{visible?'Ocultar código':'Mostrar código'}</button><button onClick={()=>void navigator.clipboard.writeText(code).then(()=>setCopied(true)).catch(()=>setError('El navegador no permitió copiar; usa la selección del campo privado.'))}>{copied?'Copiado':'Copiar código'}</button><button onClick={()=>{setCode('');setVisible(false)}}>Cerrar entrega</button></div></div>}</Panel>
}
function Territories({repo,data,done}:{repo:PersonnelRepository;data:Personnel;done:(s:string)=>void}){
 const [kind,setKind]=useState('city'),[city,setCity]=useState(''),[name,setName]=useState(''),[code,setCode]=useState(''),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 async function save(){setBusy(true);setError('');try{const change:Change={kind,payload:{code:code.trim(),name:name.trim(),...(kind==='zone'?{city}:{})},reason,operation_key:crypto.randomUUID()};await repo.apply(change);setName('');setCode('');setReason('');done('Territorio registrado. Asigna sus accesos de forma explícita.')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <details className="personnel-territories"><summary>Registrar ciudad o zona</summary><Panel title="Territorios"><form className="preview-form m02-form" onSubmit={e=>{e.preventDefault();void save()}}><label>Tipo de territorio<select value={kind} onChange={e=>setKind(e.target.value)}><option value="city">Ciudad</option><option value="zone">Zona</option></select></label>{kind==='zone'&&<label>Ciudad del territorio<select required value={city} onChange={e=>setCity(e.target.value)}><option value="">Selecciona ciudad</option>{data.cities.filter(c=>c.active).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}<label>Código del territorio<input required pattern="[A-Z0-9][A-Z0-9_-]{0,31}" maxLength={32} value={code} onChange={e=>setCode(e.target.value)}/></label><label>Nombre del territorio<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label><label>Motivo del territorio<input required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/></label>{error&&<p role="alert">{error}</p>}<button disabled={busy}>Registrar territorio</button></form></Panel></details>
}
