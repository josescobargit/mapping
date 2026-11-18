import { useEffect, useId, useRef, useState } from 'react'
import type { CatalogueItem, Pharmacy } from './types'

type Result = { query: string; items: Pharmacy[]; offset: number; hasMore: boolean; error?: string }
type Props = {
  pharmacy: Pharmacy | null; name: string; chain: string; online: boolean; chains: CatalogueItem[]
  search: (name: string, offset?: number) => Promise<Pharmacy[]>
  onName: (name: string) => void; onChain: (chain: string, name: string) => void
  select: (pharmacy: Pharmacy) => void; clear: () => void
}
/**
 * One screen for every visit: pick the chain, write the pharmacy name and, if it is already registered,
 * reuse it from the matches. Identification belongs to the visit: never select or merge by name or proximity.
 */
export function PharmacyIdentifier({ pharmacy, name, chain, online, chains, search, onName, onChain, select, clear }: Props) {
  const [result, setResult] = useState<Result | null>(null)
  const [start, setStart] = useState(0), [loading, setLoading] = useState(false), [revision, setRevision] = useState(0)
  const input = useRef<HTMLInputElement>(null), options = useRef<HTMLDivElement>(null), request = useRef({ sequence: 0 }), searchRef = useRef(search)
  const normalized = name.trim(), current = result?.query === normalized ? result : null, id = useId()
  useEffect(() => { searchRef.current = search }, [search])
  useEffect(() => {
    const pending = request.current, sequence = ++pending.sequence
    if (pharmacy || normalized.length < 2) return
    const timer = setTimeout(() => {
      setLoading(true)
      searchRef.current(normalized, 0).then(items => {
        if (pending.sequence === sequence) { setResult({ query: normalized, items, offset: 0, hasMore: items.length === 25 }); setStart(0) }
      }).catch(() => {
        if (pending.sequence === sequence) setResult({ query: normalized, items: [], offset: 0, hasMore: false, error: 'No se pudieron consultar las farmacias registradas. Reintenta.' })
      }).finally(() => { if (pending.sequence === sequence) setLoading(false) })
    }, 250)
    return () => { clearTimeout(timer); pending.sequence++ }
  }, [normalized, pharmacy, revision])
  async function next() {
    if (!current || loading) return
    const nextStart = start + 3, sequence = request.current.sequence
    if (nextStart + 3 > current.items.length && current.hasMore) {
      setLoading(true)
      try {
        const found = await searchRef.current(normalized, current.offset + 25)
        if (request.current.sequence !== sequence) return
        const items = [...new Map([...current.items, ...found].map(p => [p.id, p])).values()]
        setResult({ query: normalized, items, offset: current.offset + 25, hasMore: found.length === 25 })
        setStart(Math.min(nextStart, Math.max(0, items.length - 1)))
      } catch {
        if (request.current.sequence === sequence) setResult({ ...current, error: 'No se pudieron cargar más farmacias. Reintenta o precisa el nombre.' })
      } finally { if (request.current.sequence === sequence) setLoading(false) }
    } else if (nextStart < current.items.length) setStart(nextStart)
  }
  if (pharmacy) return <div className="commercial-selected-pharmacy">
    <strong>{pharmacy.name}</strong><span>{pharmacy.city} · {pharmacy.chain_label}</span><span>{pharmacy.address || 'Sin dirección o referencia'}</span>
    <button className="field-secondary" type="button" onClick={() => { clear(); requestAnimationFrame(() => input.current?.focus()) }}>Cambiar farmacia</button>
  </div>
  const listed = [...chains.filter(c => c.active).sort((a, b) => a.name.localeCompare(b.name, 'es')), { id: 'other', name: 'Otra cadena' }]
  const chainMode = chain !== 'independent'
  const chainName = chains.find(c => c.id === chain)?.name
  const visible = current?.items.slice(start, start + 3) ?? []
  return <div className="field-identification">
    <fieldset className="field-kind">
      <legend>La farmacia es</legend>
      <div className="field-kind-toggle">
        <button type="button" aria-pressed={!chainMode} onClick={() => onChain('independent', '')}>Independiente</button>
        <button type="button" aria-pressed={chainMode} onClick={() => { if (!chainMode) onChain('', '') }}>De una cadena</button>
      </div>
    </fieldset>
    {chainMode && <fieldset className="field-chain-picker">
      <legend>¿Qué cadena?</legend>
      <div className="field-chain-grid">{listed.map(item => <button key={item.id} type="button" aria-pressed={chain === item.id} onClick={() => onChain(item.id, item.name)}>{item.name}</button>)}</div>
    </fieldset>}
    <label htmlFor={id}>Nombre de la farmacia</label>
    <input ref={input} id={id} value={name} required minLength={2} maxLength={160} autoComplete="off" enterKeyHint="next" aria-controls={id + '-matches'} aria-describedby={online ? undefined : id + '-help'}
      placeholder={chainName ? `Ej. ${chainName} La Carolina` : 'Ej. Farmacia San José'}
      onChange={event => { request.current.sequence++; onName(event.target.value); setStart(0); setLoading(false) }}
      onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); if (event.key === 'ArrowDown') { event.preventDefault(); options.current?.querySelector<HTMLButtonElement>('.field-match')?.focus() } }} />
    {!online && <p className="commercial-help" id={id + '-help'}>Sin conexión: solo aparecen establecimientos ya consultados en este dispositivo.</p>}
    {normalized.length >= 2 && <div id={id + '-matches'} ref={options} className="field-matches" aria-label="Farmacias ya registradas" aria-busy={loading || !current} onKeyDown={event => {
      if (event.key === 'Escape') { event.preventDefault(); input.current?.focus() }
      if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
        event.preventDefault(); const buttons = [...options.current?.querySelectorAll<HTMLButtonElement>('.field-match') ?? []], index = buttons.indexOf(document.activeElement as HTMLButtonElement)
        buttons[(index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus()
      }
    }}>
      {(loading || !current) && <p role="status" className="field-matches-note">Buscando farmacias registradas…</p>}
      {!!visible.length && <p className="field-matches-title">¿Es alguna de estas? Tócala para usarla</p>}
      {visible.map(p => <button className="field-match" key={p.id} type="button" data-pharmacy-id={p.id} onClick={() => select(p)}><strong>{p.name}</strong><span>{p.city} · {p.chain_label}</span><span>{p.address || 'Sin dirección o referencia'}</span></button>)}
      {current?.error && <p role="alert">{current.error} <button className="field-tertiary" type="button" onClick={() => current.items.length ? void next() : setRevision(value => value + 1)}>Reintentar</button></p>}
      {!loading && current && !current.error && !current.items.length && <p role="status" className="field-matches-note">No está registrada: se dará de alta con esta visita.</p>}
      {current && current.items.length > 3 && <div className="field-match-paging"><button className="field-tertiary" type="button" disabled={loading || start === 0} onClick={() => setStart(Math.max(0, start - 3))}>Anteriores</button><span>{start + 1}–{Math.min(start + 3, current.items.length)}</span><button className="field-tertiary" type="button" disabled={loading || start + 3 >= current.items.length && !current.hasMore} onClick={() => void next()}>Más</button></div>}
    </div>}
  </div>
}
