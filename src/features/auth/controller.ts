import { IDLE_MS } from './types'
import type { AuthPort, AuthState } from './types'

export class AuthController {
  private state: AuthState = { status: 'initializing' }
  private subscribers = new Set<() => void>()
  private sequence = 0
  private running = false
  private unlisten?: () => void
  private timer?: ReturnType<typeof setTimeout>
  private activityTimer?: ReturnType<typeof setTimeout>
  private lastActivity = 0
  private busy = false
  constructor(private port: AuthPort, private storage: Pick<Storage,'getItem'|'setItem'|'removeItem'>, private now = () => Date.now()) {}
  snapshot = () => this.state
  subscribe = (listener: () => void) => { this.subscribers.add(listener); return () => { this.subscribers.delete(listener) } }
  private set(state: AuthState) { if (this.running) { this.state = state; this.subscribers.forEach(listener => listener()) } }
  private expired() { return !this.lastActivity || this.now() < this.lastActivity || this.now() - this.lastActivity >= IDLE_MS }
  async start() {
    this.running = true
    this.lastActivity = Number(this.storage.getItem('mapeo.lastActivity')) || 0
    this.unlisten = this.port.listen(event => {
      if (this.busy || !this.running) return
      void event
      void this.refresh()
    })
    await this.refresh()
  }
  stop() { this.running = false; this.sequence++; this.unlisten?.(); clearTimeout(this.timer); clearTimeout(this.activityTimer) }
  private clearLocal() {
    this.lastActivity = 0; this.storage.removeItem('mapeo.lastActivity'); this.port.clear()
    clearTimeout(this.timer); clearTimeout(this.activityTimer)
  }
  private schedule() {
    clearTimeout(this.timer)
    if (this.state.status !== 'authorized') return
    this.timer = setTimeout(() => void this.refresh(), Math.max(1,Math.min(30_000, this.lastActivity + IDLE_MS - this.now())))
  }
  async refresh() {
    if (!this.running) return
    const sequence = ++this.sequence
    // Background revalidation must not unmount forms or lose a one-time delivery.
    // RLS still checks every backend operation; errors/revocation block the screen below.
    const prior = this.state.status === 'authorized' ? this.state : null
    if (!prior) this.set({status:'checking'})
    try {
      const session = await this.port.session()
      if (!this.running || sequence !== this.sequence) return
      if (!session) { this.clearLocal(); this.set({status:'signedOut'}); return }
      if (this.expired()) { await this.logout('Sesión cerrada tras 24 horas de inactividad.'); return }
      try { await this.port.register() } // No renueva actividad de sesiones existentes.
      catch {
        const denied = await this.port.access()
        if (!this.running || sequence !== this.sequence) return
        if (denied.status === 'denied') { this.set({status:'blocked',message:'La cuenta o sesión no tiene acceso autorizado. Vuelve a ingresar.'}); return }
        throw Error('No se pudo registrar la sesión')
      }
      const access = await this.port.access()
      if (!this.running || sequence !== this.sequence) return
      if (access.status !== 'active') { this.set({status:'blocked',message:'Tu cuenta no tiene acceso autorizado.'}); clearTimeout(this.timer); return }
      this.set({status:'authorized',access:prior && prior.access.role===access.role && prior.access.scope_mode===access.scope_mode ? prior.access : access}); this.schedule()
    } catch {
      if (this.running && sequence === this.sequence) this.set({status:'error',message:'No se pudo verificar la sesión. Reintenta o cierra sesión.'})
    }
  }
  async login(code: string,password?: string) {
    if (!this.running || this.busy) return
    this.busy = true; this.sequence++; this.set({status:'checking'})
    try {
      await (password===undefined?this.port.login(code):this.port.login(code,password))
      this.lastActivity = this.now(); this.storage.setItem('mapeo.lastActivity',String(this.lastActivity))
      await this.refresh()
    } catch {
      this.clearLocal(); this.set({status:'signedOut',message:password===undefined?'Código inválido, vencido o ya utilizado.':'Usuario o contraseña incorrectos, cuenta no habilitada o conexión no disponible. Reintenta o consulta a administración.'})
    } finally { this.busy = false }
  }
  async logout(message?: string) {
    if (!this.running) return
    this.sequence++; this.busy = true
    this.set({status:'checking'})
    try { await this.port.logout() }
    catch { message = 'Sesión cerrada en este navegador. No se pudo confirmar el cierre remoto; reintenta cuando haya conexión.' }
    finally { this.clearLocal(); this.busy = false; this.set({status:'signedOut',message}) }
  }
  activity = () => {
    if (this.state.status !== 'authorized') return
    if (this.expired()) { void this.logout('Sesión cerrada tras 24 horas de inactividad.'); return }
    this.lastActivity = this.now(); this.storage.setItem('mapeo.lastActivity',String(this.lastActivity)); this.schedule()
    if (!this.activityTimer) this.activityTimer = setTimeout(() => {
      this.activityTimer = undefined
      if (!this.running || this.state.status !== 'authorized') return
      const activitySequence=this.sequence
      void this.port.activity().catch(error => {
        if(!this.running||this.state.status!=='authorized'||this.sequence!==activitySequence)return
        this.sequence++
        const denied=error!==null&&typeof error==='object'&&'accessDenied' in error&&error.accessDenied===true
        this.set(denied?{status:'blocked',message:'La sesión expiró o ya no está autorizada. Vuelve a ingresar.'}:{status:'error',message:'No se pudo verificar la sesión con el servidor. Reintenta con conexión.'})
      })
    }, 1000)
  }
}
