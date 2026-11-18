import {number,stateOrder,labels} from './domain'
import type {StateCounts} from './types'
/** Exact server counts, never inferred from visits, pages or variant totals. */
export function clusterSegments(states:StateCounts,count:number){
 if(!Number.isSafeInteger(count)||count<=0||stateOrder.some(s=>!Number.isSafeInteger(states[s])||states[s]<0)||stateOrder.reduce((n,s)=>n+states[s],0)!==count)return null
 let start=0
 return stateOrder.filter(s=>states[s]>0).map(state=>{const length=states[state]/count*100,segment={state,count:states[state],start,length};start+=length;return segment})
}
export function clusterSymbol(count:number,states:StateCounts,colored:boolean){
 const element=document.createElement('span');element.className='office-cluster-mark office-state-cluster';element.setAttribute('aria-hidden','true')
 const segments=colored?clusterSegments(states,count):null
 if(segments){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 48 48');svg.setAttribute('focusable','false')
  for(const segment of segments){const arc=document.createElementNS(ns,'circle');arc.setAttribute('cx','24');arc.setAttribute('cy','24');arc.setAttribute('r','20');arc.setAttribute('pathLength','100');arc.setAttribute('stroke-dasharray',`${segment.length} ${100-segment.length}`);arc.setAttribute('stroke-dashoffset',String(-segment.start));arc.setAttribute('transform','rotate(-90 24 24)');arc.setAttribute('class','office-ring-'+segment.state);arc.setAttribute('data-state',segment.state);arc.setAttribute('data-count',String(segment.count));svg.append(arc)}
  element.append(svg);element.classList.add('office-cluster-colored')
 }
 const label=document.createElement('span');label.className='office-cluster-count';label.textContent=number(count);if(label.textContent.length>4)label.classList.add('office-cluster-count-long');element.append(label)
 return element
}
export function clusterDescription(count:number,states:StateCounts,colored:boolean){
 const segments=colored?clusterSegments(states,count):null
 return `Grupo de ${number(count)} farmacias únicas.${segments?' '+segments.map(s=>`${labels[s.state]}: ${number(s.count)}`).join('; ')+'.':colored?' Composición no disponible.':''} Toca o pulsa Enter para explorarlas.`
}
