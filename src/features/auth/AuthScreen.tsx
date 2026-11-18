import { useEffect,useRef,useState,type ReactNode } from 'react'
import { Brand } from '../../components/Brand'
import { Panel } from '../../components/Primitives'
import { roleLabels } from '../../lib/navigation'
import { authorizedHome, routeAllowed } from './types'
import type { AuthState } from './types'

type Props = { commercialOfficeEnabled?:boolean; commercialEnabled?:boolean; visualOnly?:boolean; environment?:'local'|'mobile-trial'|'operational'; workspace?:ReactNode; state: AuthState; hash: string; login: (code: string) => void; logout: () => void; retry: () => void }
export function AuthScreen({ commercialOfficeEnabled=false,commercialEnabled=false,visualOnly=false,environment='local',workspace,state, hash, login, logout, retry }: Props) {
  const [code,setCode] = useState('')
  const [menu,setMenu] = useState(false)
  const menuButton=useRef<HTMLButtonElement>(null)
  useEffect(()=>{if(!menu)return;const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){setMenu(false);menuButton.current?.focus()}};window.addEventListener('keydown',escape);return()=>window.removeEventListener('keydown',escape)},[menu])
  if (state.status !== 'authorized') return <div className="entry auth-entry"><Brand /><main>
    <span className="entry-caption">{environment==='operational'?'Acceso operativo':environment==='mobile-trial'?'Ensayo móvil · Datos ficticios':'Acceso local'}</span><h1>Ingresar a APP MAPEO</h1>
    {state.status === 'signedOut' ? <><p>Usa el código de un solo uso entregado individualmente por el operador autorizado.</p>
      <form className="preview-form auth-form" onSubmit={event=>{event.preventDefault();const submitted=code.trim();setCode('');login(submitted)}}>
        <label htmlFor="access-code">Código de acceso<input id="access-code" name="code" type="password" autoComplete="one-time-code" required value={code} onChange={event=>setCode(event.target.value)} spellCheck={false} autoCapitalize="none" /></label>
        <button className="button primary" type="submit">Ingresar</button>
      </form></> : state.status === 'initializing' || state.status === 'checking' ? <p role="status">Verificando sesión y permisos…</p> : <><p role="alert">{state.message}</p><div className="action-row"><button onClick={retry}>Volver a verificar</button><button onClick={logout}>Cerrar sesión</button></div></>}
    {state.status === 'signedOut' && state.message && <p role="alert" className="auth-message">{state.message}</p>}
    <aside className="demo-disclosure"><b>{environment==='operational'?'Operación · Acceso autenticado':environment==='mobile-trial'?'Ensayo aislado · Sin datos reales':'Entorno local · Acceso autenticado'}</b><p>La sesión se conserva en esta pestaña y se cierra tras 24 horas sin actividad.</p>{environment==='local'&&<a href="http://127.0.0.1:5173/">Abrir la demostración independiente</a>}</aside>
  </main></div>
  const { access } = state
  const home=authorizedHome(access.role)
  const allowed=routeAllowed(hash,access)&&(hash!==`#/${access.role}/comercial`||(access.role==='field'?commercialEnabled:commercialOfficeEnabled))
  const title=access.role==='admin'?'Administración':access.role==='supervisor'?'Supervisión':'Mi espacio'
  return <div className={`app-shell auth-shell ${access.role==='field'?'field-shell':''}`}>
    <a className="skip-link" href="#main" onClick={event=>{event.preventDefault();document.getElementById('main')?.focus()}}>Saltar al contenido</a>
    <header className="topbar"><button ref={menuButton} className="menu-button" aria-expanded={menu} aria-controls="auth-navigation" onClick={()=>setMenu(!menu)}>{menu?'Cerrar menú':'Menú'}</button><strong className="mobile-brand">APP MAPEO</strong><span className="workspace">Centro de operaciones <span aria-hidden="true">/</span> {title}</span><button className="profile-switch" onClick={logout}>{visualOnly?'Cerrar evaluación':'Cerrar sesión'}</button></header>
    <aside className={`sidebar ${menu?'is-open':''}`}><Brand /><nav id="auth-navigation" aria-label="Navegación principal">{[...(commercialOfficeEnabled&&access.role!=='field'?[[`#/${access.role}/comercial`,'Cobertura comercial']]:[]),...(commercialEnabled&&access.role==='field'?[[`#/field/comercial`,'Impulsación comercial']]:[]),[home,title],...(access.role==='field'?[[`#/field/offline`,'Trabajo sin conexión']]:[[`#/${access.role}/mapa`,'Mapa']]),[`#/${access.role}/locales`,'Establecimientos'],[`#/${access.role}/solicitudes`,'Solicitudes'],[`#/${access.role}/agenda`,'Agenda'],[`#/${access.role}/rutas`,'Rutas'],[`#/${access.role}/ejecucion`,'Ejecución'],[`#/${access.role}/reportes`,'Reportes'],[`#/${access.role}/incidencias`,'Incidencias'],[`#/${access.role}/acciones`,'Acciones correctivas'],...(access.role==='admin'&&access.scope_mode==='global'?[[`#/admin/usuarios`,'Usuarios y perfiles'],[`#/${access.role}/formularios`,'Formularios']]:[]),...(access.role==='admin'?[[`#/${access.role}/cadenas`,'Cadenas']]:[])].map(([href,label])=><a key={href} href={href} className={hash===href?'active':''} aria-current={hash===href?'page':undefined} onClick={()=>setMenu(false)}>{label}</a>)}</nav><div className="sidebar-foot"><b>{environment==='operational'?'Entorno operativo':environment==='mobile-trial'?'Ensayo aislado ficticio':'Entorno local'}</b><p>{visualOnly?'Escenario visual sin sesión real':'Sesión autenticada'}</p></div></aside>
    <main id="main" className="canvas" tabIndex={-1}>
      {allowed ? hash!==home?workspace:workspace??<><div className="page-heading"><div><h1>{title}</h1><p>Tu acceso y ámbito de trabajo.</p></div></div>
        <Panel title="Acceso autorizado"><dl className="details"><div><dt>Rol</dt><dd>{roleLabels[access.role]}{access.role==='admin'?access.scope_mode==='global'?' global':' zonal':''}</dd></div><div><dt>Ámbito</dt><dd>{access.scope_mode==='global'?'Global':'Zonas autorizadas'}</dd></div><div><dt>Sesión</dt><dd>Activa</dd></div></dl></Panel>
        <Panel title="Espacio de trabajo"><p>Consulta establecimientos, solicitudes y planificación desde el menú. Este entorno utiliza exclusivamente registros autorizados de Supabase local.</p></Panel>
      </> : <Panel title="Vista no autorizada"><p>Esta ruta no corresponde a tu acceso o aún no está disponible.</p><a className="button" href={home}>Ir a mi espacio</a></Panel>}
      <footer className="canvas-foot">APP MAPEO · {environment==='operational'?'Entorno operativo':environment==='mobile-trial'?'Ensayo aislado ficticio':'Entorno local'}<span>{visualOnly?'Muestra local · Sin conexión a bases de datos':'Cierre tras 24 horas de inactividad'}</span></footer>
    </main>
    {access.role==='field'&&<nav className="field-bottom-nav" aria-label="Accesos de campo">{[[home,'Jornada'],['#/field/agenda','Agenda'],['#/field/offline','Sin conexión']].map(([href,label])=><a key={href} href={href} aria-current={hash===href?'page':undefined} onClick={()=>setMenu(false)}>{label}</a>)}</nav>}
  </div>
}
