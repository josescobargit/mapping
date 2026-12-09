import { useCallback, useEffect, useState } from 'react'
import { Panel } from '../../components/Primitives'
import type { CatalogItem, CatalogKind, PointCatalog, Product, TrackingRepository } from './types'

type Item = CatalogItem & Partial<Pick<Product, 'variant' | 'presentation'>>
const sections: { kind: CatalogKind; key: keyof Omit<PointCatalog, 'chains'>; title: string; help: string }[] = [
  { kind: 'product', key: 'products', title: 'Productos', help: 'Lo que la impulsadora revisa en la farmacia (con su disponibilidad).' },
  { kind: 'activity', key: 'activities', title: 'Actividades', help: 'Lo que puede marcar como realizado en la visita.' },
  { kind: 'category', key: 'categories', title: 'Categorías de observación', help: 'Para clasificar la nota de la visita (opcional).' },
]

/** Admin global: catálogo que ve la impulsadora al registrar una visita. */
export function CatalogWorkspace({ repo }: { repo: TrackingRepository }) {
  const [catalog, setCatalog] = useState<PointCatalog | null>(null), [error, setError] = useState('')
  const load = useCallback(() => repo.catalog(true).then(setCatalog).catch(e => setError(e instanceof Error ? e.message : 'No se pudo cargar.')), [repo])
  useEffect(() => { void load() }, [load])
  return <div className="catalog-admin">
    <div className="page-heading"><div><h1>Catálogo de visitas</h1><p>Lo que ven las impulsadoras al registrar una visita. Las cadenas se configuran en <a href="#/admin/cadenas">Cadenas</a>.</p></div></div>
    {error && <p role="alert">{error}</p>}
    {!catalog ? <p role="status">Cargando…</p> : sections.map(s => <Section key={s.kind} repo={repo} kind={s.kind} title={s.title} help={s.help} items={catalog[s.key] as Item[]} reload={load} />)}
  </div>
}

function Section({ repo, kind, title, help, items, reload }: { repo: TrackingRepository; kind: CatalogKind; title: string; help: string; items: Item[]; reload: () => Promise<void> }) {
  const product = kind === 'product'
  const [draft, setDraft] = useState({ name: '', variant: '', presentation: '' })
  const [editing, setEditing] = useState<Item | null>(null)
  const [busy, setBusy] = useState(false), [error, setError] = useState('')
  async function save(item: { id: string | null; name: string; variant: string; presentation: string; active: boolean }) {
    setBusy(true); setError('')
    try { await repo.saveCatalogItem({ ...item, kind }); await reload(); return true } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar.'); return false } finally { setBusy(false) }
  }
  const label = (i: Item) => [i.name, i.variant, i.presentation].filter(Boolean).join(' · ')
  return <Panel title={title}>
    <p className="small">{help}</p>
    <form className="catalog-add" onSubmit={e => { e.preventDefault(); void save({ id: null, ...draft, active: true }).then(ok => { if (ok) setDraft({ name: '', variant: '', presentation: '' }) }) }}>
      <label>Nombre<input required maxLength={160} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
      {product && <><label>Sabor o variante<input maxLength={160} value={draft.variant} onChange={e => setDraft({ ...draft, variant: e.target.value })} /></label>
        <label>Presentación<input maxLength={160} value={draft.presentation} onChange={e => setDraft({ ...draft, presentation: e.target.value })} /></label></>}
      <button className="button primary" disabled={busy}>Agregar</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {items.length === 0 ? <p className="small">Todavía no hay elementos.</p> : <ul className="catalog-list">{items.map(i => <li key={i.id} className={i.active ? '' : 'is-off'}>
      {editing?.id === i.id ? <form className="catalog-add" onSubmit={e => { e.preventDefault(); void save({ id: i.id, name: editing.name, variant: editing.variant ?? '', presentation: editing.presentation ?? '', active: i.active }).then(ok => { if (ok) setEditing(null) }) }}>
        <label>Nombre<input required maxLength={160} value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} /></label>
        {product && <><label>Sabor o variante<input maxLength={160} value={editing.variant ?? ''} onChange={e => setEditing({ ...editing, variant: e.target.value })} /></label>
          <label>Presentación<input maxLength={160} value={editing.presentation ?? ''} onChange={e => setEditing({ ...editing, presentation: e.target.value })} /></label></>}
        <button className="button primary" disabled={busy}>Guardar</button><button type="button" onClick={() => setEditing(null)}>Cancelar</button>
      </form> : <>
        <span>{label(i)}{!i.active && <em> · desactivado</em>}</span>
        <span className="catalog-actions"><button type="button" disabled={busy} onClick={() => setEditing(i)}>Editar</button>
          <button type="button" disabled={busy} onClick={() => void save({ id: i.id, name: i.name, variant: i.variant ?? '', presentation: i.presentation ?? '', active: !i.active })}>{i.active ? 'Desactivar' : 'Activar'}</button></span>
      </>}
    </li>)}</ul>}
  </Panel>
}
