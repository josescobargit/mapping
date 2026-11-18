import type { OfficeStatus } from './types'
const silhouette='M16 2C8.8 2 3 7.7 3 14.8c0 5.3 3.3 9.1 7.1 13.3L16 36l5.9-7.9C25.7 23.9 29 20.1 29 14.8 29 7.7 23.2 2 16 2Z'
const symbols:Record<OfficeStatus,string>={
 general:'<path d="M10 11h12v11H10zM9 11l2-4h10l2 4M13 15h6M16 15v7"/>',
 disponible:'<circle cx="16" cy="15" r="7"/><path d="m12.5 15 2.5 2.5 4.5-5"/>',
 agotado:'<path d="m16 7 8 8-8 8-8-8 8-8ZM12.5 15h7"/>',
 no_comercializa:'<rect x="9" y="8" width="14" height="14" rx="1.5"/><path d="m12 19 8-8"/>',
 sin_informacion:'<circle cx="16" cy="15" r="7"/><path d="M16 18v.1M13.8 12.8a2.2 2.2 0 1 1 3.4 1.8c-1.2.7-1.2.8-1.2 1.4"/>'
}
/** Authored SVG geometry; all user-supplied names stay in text-only tooltips. */
export function pharmacySymbol(status:OfficeStatus):HTMLElement{
 const element=document.createElement('span');element.className=`office-pin office-pin-${status}`;element.setAttribute('aria-hidden','true')
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 32 38');svg.setAttribute('focusable','false')
 svg.innerHTML=`<path class="office-pin-outline" d="${silhouette}"/><path class="office-pin-body" d="${silhouette}"/><g class="office-pin-glyph" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round">${symbols[status]}</g>`
 element.append(svg);return element
}
