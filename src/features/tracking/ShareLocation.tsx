import { useEffect, useRef, useState } from 'react'
import type { TrackingRepository } from './types'
import { SEND_DISTANCE_M, SEND_EVERY_MS, distanceM } from './types'

type Status = 'starting' | 'sharing' | 'denied' | 'unavailable' | 'insecure' | 'error'
type Fix = { latitude:number; longitude:number; accuracy:number|null }

/** Envía la ubicación de la impulsadora mientras tiene la app abierta. No muestra nada si funciona. */
export function ShareLocation({ repo }: { repo: TrackingRepository }) {
  const [status, setStatus] = useState<Status>(() => !window.isSecureContext ? 'insecure' : !navigator.geolocation ? 'unavailable' : 'starting')
  const [permission, setPermission] = useState<PermissionState | 'unknown'>('unknown')
  const last = useRef<Fix | null>(null), sent = useRef<{ fix: Fix; at: number } | null>(null)
  // Saber si el navegador va a pedir permiso (para no mostrar avisos si ya está concedido).
  useEffect(() => {
    let alive = true
    void navigator.permissions?.query({ name: 'geolocation' }).then(p => { if (!alive) return; setPermission(p.state); p.onchange = () => { if (alive) setPermission(p.state) } }).catch(() => { if (alive) setPermission('prompt') })
    return () => { alive = false }
  }, [])
  useEffect(() => {
    if (!window.isSecureContext || !navigator.geolocation) return
    let alive = true
    async function send(fix: Fix) {
      try { await repo.report(fix.latitude, fix.longitude, fix.accuracy); if (!alive) return; sent.current = { fix, at: Date.now() }; setStatus('sharing') }
      catch { if (alive) setStatus('error') }
    }
    const watch = navigator.geolocation.watchPosition(p => {
      const fix = { latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: Number.isFinite(p.coords.accuracy) ? p.coords.accuracy : null }
      last.current = fix
      const previous = sent.current
      if (!previous || Date.now() - previous.at >= SEND_EVERY_MS || distanceM(previous.fix, fix) >= SEND_DISTANCE_M) void send(fix)
    }, e => { if (alive) setStatus(e.code === 1 ? 'denied' : 'unavailable') }, { enableHighAccuracy: true, maximumAge: 10_000, timeout: 30_000 })
    // Latido: aunque no se mueva, el supervisor ve que sigue conectada.
    const heartbeat = setInterval(() => { if (last.current && (!sent.current || Date.now() - sent.current.at >= SEND_EVERY_MS)) void send(last.current) }, 10_000)
    return () => { alive = false; navigator.geolocation.clearWatch(watch); clearInterval(heartbeat) }
  }, [repo])
  // Funcionando: no se muestra nada. Solo avisamos cuando falta el permiso o el GPS.
  if (status === 'sharing' || status === 'error' || (status === 'starting' && permission !== 'prompt')) return null
  const text = status === 'starting' ? 'La app necesita tu ubicación para funcionar. Toca «Permitir» cuando el navegador lo pida.'
    : status === 'denied' ? 'La app necesita tu ubicación para funcionar y está bloqueada. Actívala en los permisos del navegador (Ubicación → Permitir).'
    : status === 'insecure' ? 'La ubicación necesita conexión segura (https). Pide al administrador la dirección segura de la app.'
    : 'Enciende la ubicación (GPS) del teléfono para que la app funcione.'
  return <div className={`share-location share-${status === 'starting' ? 'wait' : 'off'}`} role="alert">
    <span>{text}</span>
    {(status === 'denied' || status === 'unavailable') && <button type="button" onClick={() => window.location.reload()}>Ya lo activé</button>}
  </div>
}
