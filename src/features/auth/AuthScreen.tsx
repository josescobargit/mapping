import { useEffect,useRef,useState,type ReactNode } from 'react'
import { Brand } from '../../components/Brand'
import { Panel } from '../../components/Primitives'
import { roleLabels } from '../../lib/navigation'
import { authorizedHome, routeAllowed } from './types'
import type { AuthState } from './types'

type Props = { environment?:'local'|'mobile-trial'; workspace?:ReactNode; state: AuthState; hash: string; login: (username: string, password: string) => void; banner?: ReactNode; logout: () => void; retry: () => void }
export function AuthScreen({ environment='local',banner,workspace,state, hash, login, logout, retry }: Props) {
  const [username,setUsername] = useState('')
  const [password,setPassword] = useState('')
  const [menu,setMenu] = useState(false)
  const menuButton=useRef<HTMLButtonElement>(null)
  useEffect(()=>{if(!menu)return;const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){setMenu(false);menuButton.current?.focus()}};window.addEventListener('keydown',escape);return()=>window.removeEventListener('keydown',escape)},[menu])
  if (state.status !== 'authorized') return <div className="entry auth-entry"><Brand /><main>
    <h1>Iniciar sesión</h1>
    {state.status === 'signedOut' ? <form className="preview-form auth-form" onSubmit={event=>{event.preventDefault();const submitted=password;setPassword('');login(username.trim(),submitted)}}>
        <label htmlFor="login-user">Usuario<input id="login-user" name="username" autoComplete="username" required value={username} onChange={event=>setUsername(event.target.value)} spellCheck={false} autoCapitalize="none" autoCorrect="off" /></label>
        <label htmlFor="login-password">Contraseña<input id="login-password" name="password" type="password" autoComplete="current-password" required value={password} onChange={event=>setPassword(event.target.value)} /></label>
        {state.message && <p role="alert" className="auth-message">{state.message}</p>}
        <button className="button primary" type="submit">Ingresar</button>
        <p className="small">¿No tienes cuenta u olvidaste tu contraseña? Pídela al administrador.</p>
      </form> : state.status === 'initializing' || state.status === 'checking' ? <p role="status">Verificando sesión…</p> : <><p role="alert">{state.message}</p><div className="action-row"><button onClick={retry}>Volver a verificar</button><button onClick={logout}>Cerrar sesión</button></div></>}
    {environment==='mobile-trial'&&<aside className="demo-disclosure"><b>Ensayo móvil · Datos ficticios</b></aside>}
  </main></div>
  const { access } = state
  const home=authorizedHome(access.role)
  const allowed=routeAllowed(hash,access)
  const title=access.role==='admin'?'Administración':access.role==='supervisor'?'Supervisión':'Mi espacio'
  return <div className={`app-shell auth-shell ${access.role==='field'?'field-shell':''}`}>
    <a className="skip-link" href="#main" onClick={event=>{event.preventDefault();document.getElementById('main')?.focus()}}>Saltar al contenido</a>
    <header className="topbar"><button ref={menuButton} className="menu-button" aria-expanded={menu} aria-controls="auth-navigation" onClick={()=>setMenu(!menu)}>{menu?'Cerrar menú':'Menú'}</button><strong className="mobile-brand">APP MAPEO</strong><span className="workspace">Centro de operaciones <span aria-hidden="true">/</span> {title}</span><button className="profile-switch" onClick={logout}>Cerrar sesión</button></header>
    <aside className={`sidebar ${menu?'is-open':''}`}><Brand /><nav id="auth-navigation" aria-label="Navegación principal">{[[home,title],...(access.role==='field'?[[`#/field/offline`,'Trabajo sin conexión']]:[]),[`#/${access.role}/locales`,'Establecimientos'],[`#/${access.role}/solicitudes`,'Solicitudes'],[`#/${access.role}/agenda`,'Agenda'],[`#/${access.role}/rutas`,'Rutas'],[`#/${access.role}/ejecucion`,'Ejecución'],[`#/${access.role}/reportes`,'Reportes'],[`#/${access.role}/incidencias`,'Incidencias'],[`#/${access.role}/acciones`,'Acciones correctivas'],...(access.role==='admin'&&access.scope_mode==='global'?[[`#/${access.role}/formularios`,'Formularios']]:[]),...(access.role==='admin'?[[`#/${access.role}/cadenas`,'Cadenas']]:[]),...(access.role==='admin'&&access.scope_mode==='global'?[[`#/${access.role}/usuarios`,'Usuarios']]:[])].map(([href,label])=><a key={href} href={href} className={hash===href?'active':''} aria-current={hash===href?'page':undefined} onClick={()=>setMenu(false)}>{label}</a>)}</nav><div className="sidebar-foot"><b>{environment==='mobile-trial'?'Ensayo aislado ficticio':'Entorno local'}</b><p>Sesión autenticada</p></div></aside>
    <main id="main" className="canvas" tabIndex={-1}>
      {banner}
      {allowed ? hash!==home?workspace:workspace??<><div className="page-heading"><div><h1>{title}</h1><p>Tu acceso y ámbito de trabajo.</p></div></div>
        <Panel title="Acceso autorizado"><dl className="details"><div><dt>Rol</dt><dd>{roleLabels[access.role]}{access.role==='admin'?access.scope_mode==='global'?' global':' zonal':''}</dd></div><div><dt>Ámbito</dt><dd>{access.scope_mode==='global'?'Global':'Zonas autorizadas'}</dd></div><div><dt>Sesión</dt><dd>Activa</dd></div></dl></Panel>
        <Panel title="Espacio de trabajo"><p>Consulta establecimientos, solicitudes y planificación desde el menú. Este entorno utiliza exclusivamente registros autorizados de Supabase local.</p></Panel>
      </> : <Panel title="Vista no autorizada"><p>Esta ruta no corresponde a tu acceso o aún no está disponible.</p><a className="button" href={home}>Ir a mi espacio</a></Panel>}
      <footer className="canvas-foot">APP MAPEO · {environment==='mobile-trial'?'Ensayo aislado ficticio':'Entorno local'}<span>Cierre tras 24 horas de inactividad</span></footer>
    </main>
    {access.role==='field'&&<nav className="field-bottom-nav" aria-label="Accesos de campo">{[[home,'Jornada'],['#/field/agenda','Agenda'],['#/field/offline','Sin conexión']].map(([href,label])=><a key={href} href={href} aria-current={hash===href?'page':undefined} onClick={()=>setMenu(false)}>{label}</a>)}</nav>}
  </div>
}
