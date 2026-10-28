import type { ReactNode } from 'react'

export interface Metric { label: string; value: ReactNode; detail: string }
export function MetricStrip({ items }: { items: Metric[] }) {
  return <dl className="metrics">{items.map((item) => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd><span>{item.detail}</span></div>)}</dl>
}
