import { PilotLogin } from '../pilot/PilotLogin'
import { PilotWorkspace, PilotNavigation } from '../pilot/PilotWorkspace'
import { CommercialWorkspace } from '../commercial/CommercialWorkspace'
import { PersonnelWorkspace } from '../personnel/PersonnelWorkspace'
import { MapWorkspace } from '../dashboard/MapWorkspace'
import { LocalWorkStatus } from '../offline/LocalWorkStatus'
import { OfflineWorkspace } from '../offline/OfflineWorkspace'
import { IndexedStore } from '../offline/storage'
import { LEASE_KEY,leaseValid,readLease } from '../offline/types'
import type { Lease } from '../offline/types'
import { registerOfflineShell } from '../offline/pwa'
import { DashboardWorkspace } from '../dashboard/DashboardWorkspace'
import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react'
import { AuthController } from './controller'
import { browserAuthPort } from './client'
import { buildEnvironment } from './environment'
import { AuthScreen } from './AuthScreen'
import { ReviewWorkspace } from '../reviews/ReviewWorkspace'
import { ExecutionWorkspace } from '../execution/ExecutionWorkspace'
import { PlanningWorkspace } from '../planning/PlanningWorkspace'
import { StoreWorkspace } from '../stores/StoreWorkspace'
import { authorizedHome, commercialFieldSessionAllowed } from './types'

const pilotEnabled=['pilot-lab','pilot-cloud'].includes(import.meta.env.MODE)
// Phase 1 is opt-in and restricted to isolated local/trial builds.
const commercialEnabled=import.meta.env.VITE_MAPEO_COMMERCIAL_PHASE1==='true'&&import.meta.env.MODE!=='operational'
const officeEnabled=import.meta.env.VITE_MAPEO_COMMERCIAL_PHASE2==='true'&&import.meta.env.MODE!=='operational'
const CommercialOfficeWorkspace=import.meta.env.VITE_MAPEO_OPERATIONS_CENTER==='true'?lazy(()=>import('../commercial-office/OperationsWorkspace').then(module=>({default:module.OperationsWorkspace}))):lazy(()=>import('../commercial-office/CommercialOfficeWorkspace').then(module=>({default:module.CommercialOfficeWorkspace})))
const isCommercial=()=>commercialEnabled&&window.location.hash==='#/field/comercial'
const localStore=new IndexedStore()
async function clearSnapshot(owner:string){window.sessionStorage.removeItem('mapeo.offline.prepared:'+owner);await localStore.clear(owner,false)}
const port = browserAuthPort(pilotEnabled?window.location.origin:import.meta.env.VITE_SUPABASE_URL || '',import.meta.env.VITE_SUPABASE_ANON_KEY || '',window.sessionStorage,buildEnvironment(import.meta.env.MODE,(import.meta.env.MODE==='operational'?import.meta.env.VITE_MAPEO_OPERATION_ORIGIN:import.meta.env.VITE_MAPEO_TRIAL_ORIGIN)||'',window.location.origin,(import.meta.env.VITE_MAPEO_PILOT_ORIGINS||'').split(',')))
const offlineAuth={...port,async activity(){await port.activity();window.sessionStorage.setItem('mapeo.lastActivity',String(Date.now()))}}
export function AuthenticatedApp() {
  const [lease,setLease]=useState<Lease|null>(()=>readLease(window.sessionStorage))
  const [offlineMode,setOfflineMode]=useState(()=>!!readLease(window.sessionStorage)&&(!navigator.onLine&&!isCommercial()||location.hash==='#/field/offline'))
  const [returning,setReturning]=useState(true),[offlineWarning,setOfflineWarning]=useState('')
  const [controller] = useState(()=>new AuthController(port,window.sessionStorage))
  const state=useSyncExternalStore(controller.subscribe,controller.snapshot,controller.snapshot)
  const [drafts]=useState(()=>new Map<string,unknown>())
  useEffect(()=>{if(state.status==='signedOut'||state.status==='blocked')drafts.clear()},[state,drafts])
  const [hash,setHash]=useState(()=>window.location.hash)
  useEffect(()=>{void registerOfflineShell()},[])
  useEffect(()=>{if(offlineMode)return;let live=true;void controller.start().finally(()=>{if(live)setReturning(false)});return()=>{live=false;controller.stop()}},[controller,offlineMode])
  useEffect(()=>{let live=true;if(state.status==='authorized')void port.session().then(session=>{if(!live)return;setReturning(false);if(state.access.role==='field'&&session){const now=Date.now(),expiresAt=Math.min(now+86400000,Number(window.sessionStorage.getItem('mapeo.lastActivity'))+86400000),next={owner:session.userId,confirmedAt:now,expiresAt};if(leaseValid(next)){window.sessionStorage.setItem(LEASE_KEY,JSON.stringify(next));setLease(next);if(location.hash==='#/field/offline')setOfflineMode(true)}}else{const old=readLease(window.sessionStorage);window.sessionStorage.removeItem(LEASE_KEY);setLease(null);if(old)void clearSnapshot(old.owner)}});else if(['blocked','signedOut'].includes(state.status)){const old=readLease(window.sessionStorage);window.sessionStorage.removeItem(LEASE_KEY);void(old?clearSnapshot(old.owner):Promise.resolve()).finally(()=>{if(live)setLease(null)})}return()=>{live=false}},[state])
  useEffect(()=>port.listen(event=>{if(event==='signedOut'){const old=readLease(window.sessionStorage);window.sessionStorage.removeItem(LEASE_KEY);setLease(null);if(old)void clearSnapshot(old.owner);if(offlineMode){setReturning(true);setOfflineMode(false);window.location.hash='#/login'}}else if(offlineMode)void port.session().then(session=>{const old=readLease(window.sessionStorage);if(!session||!old||session.userId!==old.owner){window.sessionStorage.removeItem(LEASE_KEY);setLease(null);if(old)void clearSnapshot(old.owner);setReturning(true);setOfflineMode(false)}})}),[offlineMode])
  function backOnline(){setReturning(true);setOfflineMode(false);window.location.hash='#/field/jornada'}
  function deniedLocal(){const old=readLease(window.sessionStorage);window.sessionStorage.removeItem(LEASE_KEY);setLease(null);if(old)void clearSnapshot(old.owner);backOnline()}
  async function logout(){const old=lease;window.sessionStorage.removeItem(LEASE_KEY);setLease(null);if(old)await clearSnapshot(old.owner).catch(()=>{});if(offlineMode){try{await port.logout()}catch{setOfflineWarning('Sesión cerrada localmente. No se pudo confirmar el cierre remoto; verifica con conexión.')}finally{port.clear();window.sessionStorage.removeItem('mapeo.lastActivity');setReturning(true);setOfflineMode(false);window.location.hash='#/login'}}else await controller.logout()}

  useEffect(()=>{
    const changed=()=>{setHash(window.location.hash);if(window.location.hash==='#/field/offline'&&leaseValid(readLease(window.sessionStorage))){setOfflineMode(true);return}if(offlineMode){setReturning(true);setOfflineMode(false);return}void controller.refresh()}
    const focus=()=>{if(!offlineMode&&(!isCommercial()||navigator.onLine))void controller.refresh()}
    const activity=()=>{if(!offlineMode&&navigator.onLine&&window.location.hash!=='#/field/offline')controller.activity()}
    const disconnected=()=>{if(isCommercial())return;if(readLease(window.sessionStorage)){window.location.hash='#/field/offline';setOfflineMode(true)}}
    window.addEventListener('offline',disconnected)
    window.addEventListener('hashchange',changed);window.addEventListener('focus',focus)
    window.addEventListener('pointerdown',activity,{passive:true});window.addEventListener('keydown',activity);window.addEventListener('wheel',activity,{passive:true})
    return()=>{window.removeEventListener('offline',disconnected);window.removeEventListener('hashchange',changed);window.removeEventListener('focus',focus);window.removeEventListener('pointerdown',activity);window.removeEventListener('keydown',activity);window.removeEventListener('wheel',activity)}
  },[controller,offlineMode])
  useEffect(()=>{
    document.title=import.meta.env.MODE==='pilot-cloud'?'APP MAPEO · Piloto privado':pilotEnabled?'APP MAPEO · Preparación de piloto':import.meta.env.MODE==='commercial-office-lab'?'Ensayo comercial nacional · APP MAPEO':import.meta.env.MODE==='operational'?'APP MAPEO · Operación':['commercial-lab','mobile-trial','functional-trial'].includes(import.meta.env.MODE)?'Ensayo móvil ficticio · APP MAPEO':'Acceso local · APP MAPEO'
    if(state.status==='authorized'&&(!window.location.hash||window.location.hash==='#/login'))window.location.replace(commercialEnabled&&state.access.role==='field'?'#/field/comercial':officeEnabled&&state.access.role!=='field'?`#/${state.access.role}/comercial`:authorizedHome(state.access.role))
    if(state.status==='signedOut'&&window.location.hash!=='#/login')window.location.replace('#/login')
  },[state])
  if(isCommercial()&&lease&&leaseValid(lease)&&port.commercial&&commercialFieldSessionAllowed(state,!navigator.onLine))return <CommercialWorkspace key={lease.owner} owner={lease.owner} expiresAt={lease.expiresAt} repo={port.commercial} accountLinks={pilotEnabled?<PilotNavigation role="field" hash={hash}/>:undefined} sessionUnverified={state.status!=='authorized'} verify={()=>void controller.refresh()} logout={()=>void logout()}/>
  if(officeEnabled&&state.status==='authorized'&&state.access.role!=='field'&&hash===`#/${state.access.role}/comercial`&&port.commercialOffice)return <Suspense fallback={<main className="entry"><p role="status">Preparando panel comercial…</p></main>}><CommercialOfficeWorkspace repo={port.commercialOffice} role={state.access.role} accountLinks={pilotEnabled?<PilotNavigation role={state.access.role} hash={hash}/>:undefined} logout={()=>void logout()}/></Suspense>
  if(pilotEnabled&&state.status==='authorized'&&port.pilot){if(state.access.role==='field'&&hash==='#/field/comercial')return <main className="entry"><p role="status">Preparando registro comercial…</p></main>;return <PilotWorkspace repo={port.pilot} role={state.access.role} hash={hash} logout={()=>void logout()} changed={()=>void controller.logout('Contraseña actualizada. Ingresa con la nueva contraseña.')}/>}
  if(pilotEnabled)return <PilotLogin state={state} login={(username,password)=>void controller.login(username,password)} retry={()=>void controller.refresh()} logout={()=>void logout()}/>
  if(offlineMode&&lease&&port.offline)return <OfflineWorkspace key={lease.owner} lease={lease} store={localStore} repo={port.offline} auth={offlineAuth} back={backOnline} logout={()=>void logout()} denied={deniedLocal}/>
  if(offlineMode)return <main className="entry"><h1>Copia local bloqueada</h1><p>Cerrando o verificando la identidad. Los borradores no se envían.</p><button onClick={backOnline}>Verificar con conexión</button></main>
  return <AuthScreen commercialOfficeEnabled={officeEnabled} commercialEnabled={commercialEnabled} environment={import.meta.env.MODE==='operational'?'operational':['commercial-office-lab','commercial-lab','mobile-trial','functional-trial'].includes(import.meta.env.MODE)?'mobile-trial':'local'} workspace={state.status==='authorized'&&port.personnel&&hash==='#/admin/usuarios'?<PersonnelWorkspace repo={port.personnel} access={state.access} drafts={drafts}/>:state.status==='authorized'&&port.dashboard&&state.access.role!=='field'&&hash===`#/${state.access.role}/mapa`?<MapWorkspace key={state.access.role+':'+state.access.scope_mode} repo={port.dashboard} access={state.access} drafts={drafts}/>:state.status==='authorized'&&port.dashboard&&hash===authorizedHome(state.access.role)?<DashboardWorkspace repo={port.dashboard} access={state.access} drafts={drafts} localWork={state.access.role==='field'?<LocalWorkStatus key={lease?.owner??'unverified'} owner={lease?.owner??null} store={localStore}/>:undefined}/>:state.status==='authorized'&&port.reviews&&port.execution&&['reportes','incidencias','acciones'].includes(hash.split('/')[2]??'')?<ReviewWorkspace repo={port.reviews} execution={port.execution} access={state.access} hash={hash} drafts={drafts}/>:state.status==='authorized'&&port.execution&&port.catalog&&['ejecucion','formularios'].includes(hash.split('/')[2]??'')?<ExecutionWorkspace repo={port.execution} stores={port.catalog} access={state.access} hash={hash} drafts={drafts}/>:state.status==='authorized'&&port.planning&&['agenda','rutas'].includes(hash.split('/').at(-1)??'')?<PlanningWorkspace repo={port.planning} access={state.access} hash={hash} drafts={drafts}/>:state.status==='authorized'&&port.catalog?<StoreWorkspace repo={port.catalog} access={state.access} hash={hash} drafts={drafts}/>:undefined} state={returning&&state.status==='authorized'?{status:'initializing'}:state.status==='signedOut'&&offlineWarning?{...state,message:offlineWarning}:state} hash={hash} login={code=>{setOfflineWarning('');void controller.login(code)}} logout={()=>void logout()} retry={()=>void controller.refresh()} />
}
