import { useEffect, useId, useRef, useState } from 'react'
import type { Choice, OfficeRepository, OptionKind, Options } from './types'

type Props = { label: string; value: string; display?: string; disabled?:boolean; disabledReason?:string; inline?:boolean; kind: OptionKind; scope?: string; repo: OfficeRepository; change: (choice: Choice) => void; denied: (error: unknown) => void }
export function FilterSelect({ label, value, display, disabled=false, disabledReason, inline=false, kind, scope = '', repo, change, denied }: Props) {
  const [open, setOpen] = useState(false), [search, setSearch] = useState(''), [result, setResult] = useState<{key:string;data:Options}|null>(null)
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  const trigger = useRef<HTMLButtonElement>(null), input = useRef<HTMLInputElement>(null), popup = useRef<HTMLDivElement>(null)
  const key=JSON.stringify([kind,scope,search]),data=result?.key===key?result.data:null
  const id = useId(), controller = useRef<AbortController | null>(null)
  useEffect(() => {
    if (!open||disabled) { controller.current?.abort(); return }
    const abort = new AbortController(); controller.current = abort
    const timer = setTimeout(() => {
      setBusy(true); setError('')
      repo.options(kind, search, scope, '', abort.signal).then(result => { if (!abort.signal.aborted) setResult({key,data:result}) }).catch(e => {
        if (abort.signal.aborted) return
        denied(e); setError('No se pudieron cargar las opciones. Reintenta la búsqueda.')
      }).finally(() => { if (!abort.signal.aborted) setBusy(false) })
    }, 180)
    return () => { clearTimeout(timer); abort.abort();controller.current?.abort() }
  }, [open, disabled, search, scope, kind, repo, denied,key])
  useEffect(() => { if (open) input.current?.focus() }, [open])
  useEffect(() => () => controller.current?.abort(), [])
  function close() { setOpen(false); trigger.current?.focus() }
  async function more() {
    if (!data?.has_more || busy) return
    setBusy(true); setError('')
    const abort = new AbortController(); controller.current?.abort(); controller.current = abort
    try { const result = await repo.options(kind, search, scope, data.cursor ?? '', abort.signal); if (!abort.signal.aborted) setResult({key,data:{...result,items:[...data.items,...result.items]}}) }
    catch (e) { if (!abort.signal.aborted) { denied(e); setError('No se pudieron cargar más opciones. Reintenta.') } }
    finally { if (!abort.signal.aborted) setBusy(false) }
  }
  return <div className="office-select" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }} onKeyDown={event => {
    if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); close() }
    if (open && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault()
      const options = [...popup.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []]
      const index = options.indexOf(document.activeElement as HTMLButtonElement)
      const next=index<0?(event.key==='ArrowDown'?0:options.length-1):(index+(event.key==='ArrowDown'?1:-1)+options.length)%options.length
      options[next]?.focus()
    }
  }}>
    <span id={id + '-label'} className="office-field-label">{label}</span>
    <button type="button" disabled={disabled} ref={trigger} title={disabled&&disabledReason?disabledReason:value?`${label}: ${display||value}`:label} aria-labelledby={id + '-label ' + id + '-value'} aria-haspopup="listbox" aria-expanded={open} aria-controls={id} onClick={() => { setSearch(''); setResult(null); setOpen(!open) }}>
      <span id={id + '-value'}>{value ? display || value : 'Todos'}</span><svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
    </button>
    {disabled&&disabledReason&&<p className="office-help">{disabledReason}</p>}
    {open&&!disabled && <div className={"office-select-popup"+(inline?" office-select-inline":"")} ref={popup} onMouseDown={event=>{if((event.target as HTMLElement).closest('button'))event.preventDefault()}}>
      <label className="visually-hidden" htmlFor={id + '-search'}>Buscar {label.toLowerCase()}</label>
      <input id={id + '-search'} ref={input} value={search} onChange={e => setSearch(e.target.value)} autoComplete="off" placeholder="Buscar opciones" />
      <div id={id} role="listbox" aria-labelledby={id + '-label'} aria-busy={busy||!data&&!error}>
        <button type="button" role="option" aria-selected={!value} onClick={() => { change({ value: '', label: 'Todos' }); close() }}>Todos</button>
        {data?.items.map(choice => <button type="button" role="option" aria-selected={value === choice.value} key={choice.value} onClick={() => { change(choice); close() }}>{choice.label}</button>)}
      </div>
      {(busy||!data&&!error) && <p role="status">Consultando…</p>}{error && <p role="alert">{error}</p>}
      {!busy && data?.items.length === 0 && <p>No hay coincidencias.</p>}
      {data?.has_more && <button type="button" disabled={busy} onClick={() => void more()}>Cargar más opciones</button>}
    </div>}
  </div>
}
