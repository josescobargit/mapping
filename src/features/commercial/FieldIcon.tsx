type Kind = 'next' | 'back' | 'plus' | 'camera' | 'close' | 'check'
const paths: Record<Kind, string> = {
  next: 'M3 8h10M9 4l4 4-4 4', back: 'M13 8H3m4-4L3 8l4 4',
  plus: 'M8 3v10M3 8h10', camera: 'M2 5h3l1-2h4l1 2h3v8H2zm9 4a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  close: 'm4 4 8 8M12 4l-8 8', check: 'm3 8 3 3 7-7',
}
export function FieldIcon({ kind }: { kind: Kind }) {
  return <svg className="field-icon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d={paths[kind]} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
}
