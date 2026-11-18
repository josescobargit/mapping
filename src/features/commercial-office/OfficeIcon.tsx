import type { ReactNode } from 'react'
const paths:Record<string,ReactNode>={
 map:<><path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Z"/><path d="M9 3v16M15 5v16"/></>,
 visits:<><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 10h6M9 14h6M9 18h3"/></>,
 pharmacy:<><path d="M3 10h18M5 10v11h14V10M3 10l2-7h14l2 7M10 21v-6h4v6"/><path d="M9 6h6"/></>,
 chart:<><path d="M4 3v18h17M8 17v-6M13 17V7M18 17V4"/></>,
 team:<><circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 4v3"/></>,
 account:<><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
 refresh:<><path d="M20 8a8 8 0 0 0-14-3L3 8m0-5v5h5M4 16a8 8 0 0 0 14 3l3-3m0 5v-5h-5"/></>,
 search:<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
 arrow:<path d="M4 12h16m-6-6 6 6-6 6"/>,
 photo:<><rect x="3" y="5" width="18" height="15" rx="2"/><path d="m7 5 2-3h6l2 3"/><circle cx="12" cy="12" r="4"/></>,
 menu:<path d="M4 6h16M4 12h16M4 18h16"/>,
 close:<path d="m6 6 12 12M6 18 18 6"/>,
 logout:<><path d="M9 3H4v18h5M10 12h11m-5-5 5 5-5 5"/></>
}
export function OfficeIcon({name}:{name:keyof typeof paths}){return <svg className="office-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>}
