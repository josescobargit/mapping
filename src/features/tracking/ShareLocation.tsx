import { useEffect, useRef, useState } from 'react'
import type { TrackingRepository } from './types'
import { SEND_DISTANCE_M, SEND_EVERY_MS, distanceM } from './types'

type Status = 'starting' | 'sharing' | 'denied' | 'unavailable' | 'insecure' | 'error'
type Fix = { latitude:number; longitude:number; accuracy:number|null }

/** Comparte la ubicación de la impulsadora mientras tiene la app abierta. */
export function ShareLocation({ repo }: { repo: TrackingRepository }) {
  const [status, setStatus] = useState<Status>(() => !window.isSecureContext ? 'insecure' : !navigator.geolocation ? 'unavailable' : 'starting')
  const [sentAt, setSentAt] = useState<number | null>(null)
  const [now, setNow] = useState(0)
  const last = useRef<Fix | null>(null), sent = useRef<{ fix: Fix; at: number } | null>(null)
  useEffect(() => {
    if (!window.isSecureContext || !navigator.geolocation) return
    let alive = true
    async function send(fix: Fix) {
      try { await repo.report(fix.latitude, fix.longitude, fix.accuracy); if (!alive) return; sent.current = { fix, at: Date.now() }; const at = Date.now(); setSentAt(at); setNow(at); setStatus('sharing') }
      catch { if (alive) setStatus('error') }
    }
    const watch = navigator.geolocation.watchPosition(p => {
      const fix = { latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: Number.isFinite(p.coords.accuracy) ? p.coords.accuracy : null }
      last.current = fix
      const previous = sent.current
      if (!previous || Date.now() - previous.at >= SEND_EVERY_MS || distanceM(previous.fix, fix) >= SEND_DISTANCE_M) void send(fix)
    }, e => { if (alive) setStatus(e.code === 1 ? 'denied' : 'unavailable') }, { enableHighAccuracy: true, maximumAge: 10_000, timeout: 30_000 })
    // Latido: aunque no se mueva, el supervisor ve que sigue conectada.
    const heartbeat = setInterval(() => { if (last.current && (!sent.current || Date.now() - sent.current.at >= SEND_EVERY_MS)) void send(last.current); setNow(Date.now()) }, 10_000)
    return () => { alive = false; navigator.geolocation.clearWatch(watch); clearInterval(heartbeat) }
  }, [repo])
  const text = status === 'sharing' ? `Compartiendo tu ubicación con tu supervisor · enviada hace ${Math.max(0, Math.round((now - (sentAt ?? now)) / 1000))} s`
    : status === 'starting' ? 'Activando ubicación… acepta el permiso del navegador.'
    : status === 'denied' ? 'Ubicación bloqueada. Actívala en los permisos del navegador para que tu supervisor te vea en el mapa.'
    : status === 'insecure' ? 'La ubicación necesita conexión segura (https). Pide al administrador la dirección segura de la app.'
    : status === 'error' ? 'No se pudo enviar tu ubicación. Reintentando…'
    : 'Este dispositivo no entrega ubicación.'
  return <p className={`share-location share-${status === 'sharing' ? 'ok' : status === 'starting' || status === 'error' ? 'wait' : 'off'}`} role="status"><span aria-hidden="true" className="share-dot" />{text}</p>
}
