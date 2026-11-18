import { useState } from 'react'
import { Brand } from '../../components/Brand'
import type { AuthState } from '../auth/types'
import './pilot.css'
export function PilotLogin({state,login,retry,logout}:{state:AuthState;login:(username:string,password:string)=>void;retry:()=>void;logout:()=>void}){
 const [username,setUsername]=useState(''),[password,setPassword]=useState(''),[show,setShow]=useState(false)
 return <div className="pilot-login"><header><Brand /></header><main className="pilot-access"><h1>Ingresar a APP MAPEO</h1><p>Usa el usuario y la contraseña entregados por administración.</p>{state.status==='signedOut'?<form onSubmit={e=>{e.preventDefault();const secret=password;setPassword('');setShow(false);login(username.trim(),secret)}}>
  <label>Usuario<input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required value={username} onChange={e=>setUsername(e.target.value)} maxLength={40}/></label>
  <label>Contraseña<input name="password" type={show?'text':'password'} autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
  <label className="pilot-check"><input type="checkbox" checked={show} onChange={e=>setShow(e.target.checked)}/>Mostrar contraseña</label><button type="submit" className="button primary">Ingresar</button>
 </form>:state.status==='initializing'||state.status==='checking'?<p role="status">Verificando sesión y permisos…</p>:<><p role="alert">{'message' in state?state.message:''}</p><div className="action-row"><button onClick={retry}>Volver a verificar</button><button onClick={logout}>Cerrar sesión</button></div></>}
 {state.status==='signedOut'&&state.message&&<p role="alert">{'message' in state?state.message:''}</p>}<p className="pilot-recovery">Si olvidaste tu contraseña, solicita la recuperación a administración.</p><footer>{import.meta.env.MODE==='pilot-cloud'?'Piloto privado · Solo cuentas de prueba.':'Laboratorio aislado · Solo cuentas ficticias.'}<br/>La sesión se conserva en esta pestaña. Guarda y sincroniza antes de cerrar.</footer></main></div>
}
