import type {Choice,Filters,OptionKind} from './types'
/** A dependent value and its displayed label change in the same transaction. */
export function filterChoice(filters:Filters,display:Record<string,string>,kind:OptionKind,choice:Choice){
 const next={...filters},names={...display},key=kind==='presentation'?'product_id':kind
 if(choice.value){next[key]=choice.value;names[key]=choice.label}else{delete next[key];delete names[key]}
 const clear=(field:keyof Filters)=>{delete next[field];delete names[field]}
 if(kind==='province')clear('city')
 if(kind==='product')clear('variant')
 if(kind==='product'||kind==='variant'||kind==='presentation')clear('availability')
 if(kind==='product'||kind==='variant')clear('product_id')
 if(kind==='presentation'&&choice.value&&choice.variant!==undefined){next.variant=choice.variant;names.variant=choice.variant||'Sin sabor declarado'}
 return {filters:next,display:names}
}
