import { useEffect, useRef, useState } from 'react'
import { Panel } from '../../components/Primitives'
import type { MarkResult, MyZone, TrackingRepository } from './types'
import { MARK_MAX_ACCURACY_M } from './types'

type Fix = { latitude: number; longitude: number; accuracy: number }
type Gps = { state: 'waiting' } | { state: 'ok'; fix: Fix } | { state: 'denied' | 'unavailable' | 'insecure' }

/** La impulsadora marca un local donde está parada: GPS automático + nombre. */
export function MarkPoint({ repo }: { repo: TrackingRepository }) {
  const [gps, setGps] = useState<Gps>(() => !window.isSecureContext ? { state: 'insecure' } : !navigator.geolocation ? { state: 'unavailable' } : { state: 'waiting' })
  const [zones, setZones] = useState<MyZone[]>([])
  const [zone, setZone] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [done, setDone] = useState<MarkResult[]>([])
  const key = useRef(crypto.randomUUID())
  useEffect(() => { let alive = true; void repo.myZones().then(z => { if (alive) { setZones(z); if (z.length === 1) setZone(z[0]!.id) } }).catch(() => {}); return () => { alive = false } }, [repo])
  useEffect(() => {
    if (!window.isSecureContext || !navigator.geolocation) return
    // Seguimos leyendo el GPS para quedarnos con la mejor precisión mientras está en pantalla.
    const watch = navigator.geolocation.watchPosition(p => setGps(prev => {
      const fix = { latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: Number.isFinite(p.coords.accuracy) ? p.coords.accuracy : 9999 }
      return prev.state === 'ok' && prev.fix.accuracy < fix.accuracy && prev.fix.accuracy <= 15 ? prev : { state: 'ok', fix }
    }), e => setGps({ state: e.code === 1 ? 'denied' : 'unavailable' }), { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 })
    return () => navigator.geolocation.clearWatch(watch)
  }, [])
  const fix = gps.state === 'ok' ? gps.fix : null
  const precise = !!fix && fix.accuracy <= MARK_MAX_ACCURACY_M
  const quality = !fix ? '' : fix.accuracy <= 30 ? 'good' : precise ? 'fair' : 'bad'
  async function mark() {
    if (!fix || !precise) return
    setBusy(true); setError('')
    try {
      const result = await repo.markPoint({ name, latitude: fix.latitude, longitude: fix.longitude, accuracy: fix.accuracy, zone: zone || null, key: key.current })
      setDone(d => [result, ...d]); setName(''); key.current = crypto.randomUUID()
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo marcar el punto.') } finally { setBusy(false) }
  }
  return <div className="mark-point">
    <div className="page-heading"><div><h1>Marcar punto</h1><p>Párate frente al local, escribe el nombre y márcalo. Si el lugar ya estaba marcado, se cuenta como otra visita.</p></div></div>
    <Panel title="Tu ubicación">
      {gps.state === 'waiting' && <p className="mark-gps" role="status">Buscando señal GPS… acepta el permiso si el navegador lo pide.</p>}
      {fix && <p className={`mark-gps mark-${quality}`} role="status"><b>{quality === 'good' ? 'Ubicación lista' : quality === 'fair' ? 'Ubicación aceptable' : 'GPS poco preciso'}</b> · precisión ±{Math.round(fix.accuracy)} m{quality === 'bad' && ` (máximo ${MARK_MAX_ACCURACY_M} m). Espera unos segundos al aire libre.`}</p>}
      {gps.state === 'denied' && <p className="mark-gps mark-bad" role="alert">Ubicación bloqueada. Actívala en los permisos del navegador para poder marcar.</p>}
      {gps.state === 'unavailable' && <p className="mark-gps mark-bad" role="alert">Este teléfono no entrega ubicación ahora. Revisa que el GPS esté encendido.</p>}
      {gps.state === 'insecure' && <p className="mark-gps mark-bad" role="alert">La ubicación necesita conexión segura (https). Pide al administrador la dirección segura de la app.</p>}
      <form className="preview-form mark-form" onSubmit={e => { e.preventDefault(); void mark() }}>
        <label>Nombre del local<input required maxLength={160} value={name} onChange={e => setName(e.target.value)} placeholder="ej. Tienda Don Pepe" autoComplete="off" /></label>
        {zones.length > 1 && <label>Zona<select required value={zone} onChange={e => setZone(e.target.value)}><option value="">Elige tu zona…</option>{zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}</select></label>}
        {error && <p role="alert" className="mark-error">{error}</p>}
        <button className="button primary mark-button" disabled={busy || !precise || !name.trim() || (zones.length > 1 && !zone)}>{busy ? 'Marcando…' : 'Marcar punto aquí'}</button>
      </form>
    </Panel>
    {done.length > 0 && <Panel title="Marcados ahora"><ul className="mark-done">{done.map((d, i) => <li key={i} className={d.repeat ? 'mark-repeat' : ''}>{d.repeat ? <>⚠ Este lugar ya estaba marcado como <b>«{d.name}»</b>. Se sumó tu visita: ya van <b>{d.visits} visitas</b>.</> : <>✓ {d.name}</>}</li>)}</ul></Panel>}
  </div>
}
