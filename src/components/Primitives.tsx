import type { ReactNode } from 'react'

export function Panel({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return <section className="panel"><div className="panel-heading"><h2>{title}</h2>{action}</div>{children}</section>
}
export function Pending({ title, children }: { title: string; children: ReactNode }) {
  return <div className="pending"><span className="pending-mark" aria-hidden="true">—</span><h3>{title}</h3><p>{children}</p><span className="small">Disponible en una fase posterior, con tu aprobación.</span></div>
}
export function DemoButton({ children }: { children: ReactNode }) {
  return <span className="disabled-action"><button disabled>{children}</button><small>Sin conexión · no disponible en esta demo</small></span>
}
