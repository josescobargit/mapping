import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { FilterSelect } from './FilterSelect'
import { activeFilterEntries } from './filter-presentation'
import { cleanFilters, filterProblem, labels, stateOrder } from './domain'
import {useProductContext} from './product-context'
import type { Choice, Filters, OfficeRepository, OptionKind } from './types'
type Props = { children?:ReactNode; exactVariant?:boolean; compactCount?:boolean; summaryLabel?: string; filters: Filters; displayLabels?: Record<string, string>; repo: OfficeRepository; apply: (filters: Filters, display: Record<string, string>) => void; denied: (error: unknown) => void }
export function OfficeFilters({ children, exactVariant=false, compactCount=false, summaryLabel='Filtrar farmacias', filters, displayLabels = {}, repo, apply, denied }: Props) {
  const [draft, setDraft] = useState(filters), [display, setDisplay] = useState<Record<string, string>>(displayLabels), [error, setError] = useState('')
  const details = useRef<HTMLDetailsElement>(null)
  const context=useProductContext(repo,draft,exactVariant,0,denied)
  function choose(kind: OptionKind, value: Choice) {
    setDraft(current => {
      const next = { ...current, ...(kind==='presentation'?{}:{[kind]:value.value}) }
      if (kind === 'province') next.city = ''
      if (kind === 'product') next.variant = ''
      if(kind==='product'||kind==='variant')next.product_id=''
      if(kind==='presentation'){next.product_id=value.value;if(value.variant!==undefined)next.variant=value.variant}
      if (exactVariant&&(kind==='product'||kind==='variant'||kind==='presentation'))next.availability=''
      if (!next.product && !next.variant) next.availability = ''
      return next
    })
    setDisplay(current => ({ ...current, [kind==='presentation'?'product_id':kind]: value.label }))
  }
  function submit(value: Filters) {
    if(exactVariant&&value.availability&&context.mode!=='ready'){setError('Elige producto y sabor que identifiquen una sola presentación antes de filtrar disponibilidad.');return}
    const problem = filterProblem(value)
    if (problem) { setError(problem); return }
    setError(''); apply(cleanFilters(value), display); if (details.current) details.current.open = false
  }
  const filterCount=activeFilterEntries(filters).length
  return <details className="office-filters" ref={details}>
    <summary aria-label={filterCount ? summaryLabel+", "+filterCount+" filtros activos" : summaryLabel}>{summaryLabel}{filterCount > 0 && <span>{compactCount?`(${filterCount})`:`${filterCount} filtros activos`}</span>}</summary>
    <form onSubmit={event => { event.preventDefault(); submit(draft) }}>
      <div className="office-filter-grid">
        {([['province', 'Provincia'], ['city', 'Ciudad'], ['chain', 'Cadena'], ['actor', 'Impulsador'], ['product', 'Producto'], ['variant', 'Sabor']] as const).map(([kind, label]) =>
          <FilterSelect key={kind} kind={kind} label={label} value={draft[kind] ?? ''} display={display[kind]} repo={repo} scope={kind === 'city' ? draft.province : kind === 'variant' ? draft.product : ''} change={choice => choose(kind, choice)} denied={denied} />)}
        {exactVariant&&<FilterSelect label="Presentación" kind="presentation" disabled={!draft.product} value={draft.product_id??context.id??''} display={display.product_id??(context.presentation||'Sin presentación declarada')} scope={JSON.stringify({product:draft.product,variant:draft.variant})} repo={repo} change={choice=>choose('presentation',choice)} denied={denied}/>}
        <label>Farmacia<input value={draft.pharmacy ?? ''} maxLength={160} autoComplete="off" onChange={event => setDraft({ ...draft, pharmacy: event.target.value })} placeholder="Nombre o parte del nombre" /></label>
        <label>Disponibilidad<select value={draft.availability ?? ''} disabled={exactVariant?context.mode!=='ready':!draft.product && !draft.variant} onChange={event => setDraft({ ...draft, availability: event.target.value })}>
          <option value="">Todas</option>{stateOrder.map(state => <option key={state} value={state}>{labels[state]}</option>)}</select></label>
        <label>Desde<input type="date" value={draft.from ?? ''} max={draft.to || undefined} onChange={event => setDraft({ ...draft, from: event.target.value })} /></label>
        <label>Hasta<input type="date" value={draft.to ?? ''} min={draft.from || undefined} onChange={event => setDraft({ ...draft, to: event.target.value })} /></label>
      </div>
      {children}
      <p className="office-help">Fechas de actividad: Ecuador continental (UTC−5). La disponibilidad conserva la última revisión conocida hasta el fin, incluso si ocurrió antes del inicio. Para filtrar disponibilidad, elige producto o sabor.</p>
      {error && <p role="alert">{error}</p>}
      <div className="office-filter-actions"><button className="office-primary" type="submit">Aplicar filtros</button><button type="button" onClick={() => { setDraft({}); setDisplay({}); setError(''); apply({}, {}); if (details.current) details.current.open = false }}>Limpiar filtros</button></div>
    </form>
  </details>
}
