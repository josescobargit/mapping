import { useCallback, useState } from 'react'
import { Panel } from '../../components/Primitives'
import { roleLabels } from '../../lib/navigation'
import type { Role } from '../../types/domain'
import { useQuery } from '../stores/useQuery'
import type { AppUser, Directory, UserRepository } from './types'
import { USERNAME_PATTERN } from './types'

type Scope = 'global' | 'zones'
function errorText(error: unknown) { return error instanceof Error ? error.message : 'No se pudo completar la operación.' }

export function UsersWorkspace({ repo }: { repo: UserRepository }) {
  const load = useCallback(() => repo.list(), [repo])
  const q = useQuery(load)
  return <div className="users-workspace">
    <div className="page-heading"><div><h1>Usuarios</h1><p>Crea las cuentas del equipo. Cada persona ingresa con su usuario y contraseña.</p></div></div>
    {q.loading && !q.data ? <p role="status">Cargando usuarios…</p> : q.error ? <Panel title="Usuarios"><p role="alert">{q.error}</p><button onClick={q.reload}>Reintentar</button></Panel> : q.data && <>
      <NewUserForm repo={repo} directory={q.data} saved={q.reload} />
      <Panel title={`Equipo (${q.data.users.length})`}>
        <div className="m02-records">{q.data.users.map(user => <UserRow key={user.id} user={user} repo={repo} directory={q.data!} saved={q.reload} />)}</div>
      </Panel>
      <Territory repo={repo} directory={q.data} saved={q.reload} />
    </>}
  </div>
}

function ZonePicker({ directory, value, change }: { directory: Directory; value: string[]; change: (zones: string[]) => void }) {
  const zones = directory.zones.filter(z => z.active)
  if (!zones.length) return <p className="small span-all">Aún no hay zonas. Crea una ciudad y una zona en «Ciudades y zonas» (abajo) para asignar supervisores y personal de campo.</p>
  return <fieldset className="span-all users-zones"><legend>Zonas asignadas</legend>{zones.map(zone => {
    const city = directory.cities.find(c => c.id === zone.city_id)?.name ?? ''
    return <label key={zone.id}><input type="checkbox" checked={value.includes(zone.id)} onChange={e => change(e.target.checked ? [...value, zone.id] : value.filter(id => id !== zone.id))} />{zone.name}{city && <span className="small"> · {city}</span>}</label>
  })}</fieldset>
}

function NewUserForm({ repo, directory, saved }: { repo: UserRepository; directory: Directory; saved: () => void }) {
  const blank = { username: '', full_name: '', password: '', role: 'field' as Role, global: false, zones: [] as string[] }
  const [form, setForm] = useState(blank)
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('')
  const scope: Scope = form.role === 'admin' && form.global ? 'global' : 'zones'
  async function submit() {
    setError(''); setNotice('')
    const username = form.username.trim().toLowerCase()
    if (!USERNAME_PATTERN.test(username)) { setError('Usuario: 3–40 caracteres, solo letras minúsculas, números, punto, guion o guion bajo.'); return }
    if (form.password.length < 8) { setError('La contraseña debe tener al menos 8 caracteres.'); return }
    if (scope === 'zones' && !form.zones.length) { setError('Asigna al menos una zona (o marca «Acceso a todas las zonas» para un administrador).'); return }
    setBusy(true)
    try {
      await repo.create({ username, full_name: form.full_name, password: form.password, role: form.role, scope, zones: form.zones })
      setNotice(`Usuario «${username}» creado. Entrégale su usuario y contraseña.`); setForm(blank); saved()
    } catch (e) { setError(errorText(e)) } finally { setBusy(false) }
  }
  return <Panel title="Crear usuario">
    <form className="preview-form m02-form" onSubmit={e => { e.preventDefault(); void submit() }}>
      <label>Nombre completo<input required maxLength={120} value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} /></label>
      <label>Usuario<input required maxLength={40} autoCapitalize="none" autoComplete="off" spellCheck={false} value={form.username} onChange={e => setForm({ ...form, username: e.target.value.toLowerCase() })} placeholder="ej. jperez" /></label>
      <label>Contraseña inicial<input required minLength={8} maxLength={72} type="text" autoComplete="new-password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></label>
      <label>Rol<select value={form.role} onChange={e => setForm({ ...form, role: e.target.value as Role })}>{(['field', 'supervisor', 'admin'] as Role[]).map(r => <option key={r} value={r}>{roleLabels[r]}</option>)}</select></label>
      {form.role === 'admin' && <label className="span-all users-check"><input type="checkbox" checked={form.global} onChange={e => setForm({ ...form, global: e.target.checked })} />Acceso a todas las zonas (administrador global: puede crear usuarios)</label>}
      {scope === 'zones' && <ZonePicker directory={directory} value={form.zones} change={zones => setForm({ ...form, zones })} />}
      {error && <p role="alert" className="span-all">{error}</p>}
      {notice && <p role="status" className="span-all users-notice">{notice}</p>}
      <div className="action-row span-all"><button className="button primary" disabled={busy}>{busy ? 'Creando…' : 'Crear usuario'}</button></div>
    </form>
  </Panel>
}

function UserRow({ user, repo, directory, saved }: { user: AppUser; repo: UserRepository; directory: Directory; saved: () => void }) {
  const [mode, setMode] = useState<'' | 'password' | 'access'>('')
  const [password, setPassword] = useState('')
  const [access, setAccess] = useState({ role: user.role ?? 'field' as Role, global: user.scope === 'global', zones: user.zones })
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('')
  const zoneNames = user.zones.map(id => directory.zones.find(z => z.id === id)?.name).filter(Boolean).join(', ')
  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true); setError(''); setNotice('')
    try { await action(); setNotice(done); setMode(''); setPassword(''); saved() } catch (e) { setError(errorText(e)) } finally { setBusy(false) }
  }
  const scope: Scope = access.role === 'admin' && access.global ? 'global' : 'zones'
  return <article className="m02-record users-record">
    <div className="users-summary">
      <div>
        <strong>{user.full_name || user.username}</strong> <span className={`badge ${user.active ? 'users-active' : 'users-inactive'}`}>{user.active ? 'Activo' : 'Inactivo'}</span>
        <p>Usuario: <b>{user.username}</b> · {user.role ? roleLabels[user.role] : 'Sin rol'}{user.scope === 'global' ? ' · Todas las zonas' : zoneNames ? ` · ${zoneNames}` : ''}</p>
        <p className="small">{user.last_sign_in_at ? `Último ingreso: ${new Date(user.last_sign_in_at).toLocaleString('es')}` : 'Aún no ha ingresado'}{!user.password_login && ' · Cuenta antigua sin contraseña'}</p>
      </div>
      <div className="action-row">
        {user.password_login && <button disabled={busy} onClick={() => setMode(mode === 'password' ? '' : 'password')}>Cambiar contraseña</button>}
        {user.role && <button disabled={busy} onClick={() => setMode(mode === 'access' ? '' : 'access')}>Editar acceso</button>}
        {user.role && <button disabled={busy} onClick={() => void run(() => repo.setAccess(user, { role: user.role!, scope: user.scope, active: !user.active, zones: user.zones }), user.active ? 'Usuario desactivado.' : 'Usuario activado.')}>{user.active ? 'Desactivar' : 'Activar'}</button>}
      </div>
    </div>
    {mode === 'password' && <form className="preview-form m02-form" onSubmit={e => { e.preventDefault(); if (password.length < 8) { setError('Mínimo 8 caracteres.'); return } void run(() => repo.setPassword(user.id, password), 'Contraseña actualizada.') }}>
      <label>Nueva contraseña<input type="text" minLength={8} maxLength={72} required autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></label>
      <div className="action-row"><button className="button primary" disabled={busy}>Guardar contraseña</button></div>
    </form>}
    {mode === 'access' && <form className="preview-form m02-form" onSubmit={e => { e.preventDefault(); if (scope === 'zones' && !access.zones.length) { setError('Asigna al menos una zona.'); return } void run(() => repo.setAccess(user, { role: access.role, scope, active: user.active, zones: scope === 'global' ? [] : access.zones }), 'Acceso actualizado.') }}>
      <label>Rol<select value={access.role} onChange={e => setAccess({ ...access, role: e.target.value as Role })}>{(['field', 'supervisor', 'admin'] as Role[]).map(r => <option key={r} value={r}>{roleLabels[r]}</option>)}</select></label>
      {access.role === 'admin' && <label className="users-check"><input type="checkbox" checked={access.global} onChange={e => setAccess({ ...access, global: e.target.checked })} />Todas las zonas (global)</label>}
      {scope === 'zones' && <ZonePicker directory={directory} value={access.zones} change={zones => setAccess({ ...access, zones })} />}
      <div className="action-row span-all"><button className="button primary" disabled={busy}>Guardar acceso</button></div>
    </form>}
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status" className="users-notice">{notice}</p>}
  </article>
}

function Territory({ repo, directory, saved }: { repo: UserRepository; directory: Directory; saved: () => void }) {
  const [city, setCity] = useState(''), [zone, setZone] = useState(''), [zoneCity, setZoneCity] = useState('')
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  async function run(action: () => Promise<void>, reset: () => void) {
    setBusy(true); setError('')
    try { await action(); reset(); saved() } catch (e) { setError(errorText(e)) } finally { setBusy(false) }
  }
  const cities = directory.cities.filter(c => c.active)
  return <Panel title="Ciudades y zonas">
    <p>Supervisores y personal de campo solo ven la información de sus zonas.</p>
    <ul className="users-territory">{cities.map(c => <li key={c.id}><b>{c.name}</b>: {directory.zones.filter(z => z.city_id === c.id && z.active).map(z => z.name).join(', ') || 'sin zonas'}</li>)}{!cities.length && <li>Aún no hay ciudades.</li>}</ul>
    <div className="m02-form">
      <form className="preview-form" onSubmit={e => { e.preventDefault(); void run(() => repo.createCity(city), () => setCity('')) }}>
        <label>Nueva ciudad<input required maxLength={120} value={city} onChange={e => setCity(e.target.value)} placeholder="ej. Quito" /></label>
        <div className="action-row"><button disabled={busy}>Agregar ciudad</button></div>
      </form>
      <form className="preview-form" onSubmit={e => { e.preventDefault(); void run(() => repo.createZone(zoneCity, zone), () => setZone('')) }}>
        <label>Ciudad<select required value={zoneCity} onChange={e => setZoneCity(e.target.value)}><option value="">Elige…</option>{cities.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Nueva zona<input required maxLength={120} value={zone} onChange={e => setZone(e.target.value)} placeholder="ej. Norte" /></label>
        <div className="action-row"><button disabled={busy || !cities.length}>Agregar zona</button></div>
      </form>
    </div>
    {error && <p role="alert">{error}</p>}
  </Panel>
}
