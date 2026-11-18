import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {login,rpc,anonymous,output,runtime} from './common.mjs'
const fixture=JSON.parse(readFileSync(runtime+'/presentation-fixtures.json','utf8')),bounds={west:-93,east:-75,south:-6,north:3},checks=[]
for(const role of ['admin','supervisor']){
 const client=await login(role)
 for(const [index,product] of fixture.products.entries()){
  const base={search:'ENSAYO V5',product_id:product.id,product:product.name,variant:product.variant,visibility:'all'}
  for(const [name,extra,reverse] of [['current',{},false],['past',{to:fixture.past.slice(0,10)},true],['future-period',{from:'2099-01-01',to:'2099-01-02'},false]]){
   const filters={...base,...extra},map=await rpc(client,'commercial_office_map',{filters,bounds,zoom:5}),list=await rpc(client,'commercial_office_pharmacies',{filters,bounds,page_size:100})
   assert.equal(map.total,2);assert.equal(list.items.length,2);assert.equal(new Set(list.items.map(p=>p.id)).size,2)
   const aggregate={disponible:0,agotado:0,no_comercializa:0,sin_informacion:0};for(const feature of map.features)for(const key of Object.keys(aggregate))aggregate[key]+=feature.states[key]
   assert.deepEqual(aggregate,{disponible:1,agotado:1,no_comercializa:0,sin_informacion:0})
   const outIndex=reverse?index:1-index,out=await rpc(client,'commercial_office_pharmacies',{filters:{...filters,availability:'agotado'},bounds,page_size:100});assert.deepEqual(out.items.map(p=>p.id),[fixture.pharmacies[outIndex].id])
   for(const p of list.items){assert.equal(p.latitude,fixture.sharedMaster.latitude);assert.equal(p.longitude,fixture.sharedMaster.longitude);const detail=await rpc(client,'commercial_office_detail',{pharmacy_id:p.id,as_of:filters.to??null}),state=detail.products.find(p=>p.id===product.id);assert.ok(state);assert.equal(state.availability,p.status);assert.equal(state.verified_at,p.verified_at)}
   checks.push({role,presentation:product.presentation,period:name,exactUuid:true,sharedGpsDistinctUuids:true,completeRing:true,oppositeSkuStatus:true,lastKnownMatchesDetail:true})
  }
 }
 for(const bad of [{product_id:'bad'},{product_id:'00000000-0000-4000-8000-000000000000'},{product_id:fixture.products[0].id,product:'Incompatible'},{product_id:fixture.products[0].id,variant:'Incompatible'}]){const r=await client.rpc('commercial_office_map',{filters:bad,bounds,zoom:5});assert.equal(r.error?.code,'22023')}
}
for(const role of ['fieldA','anonymous']){const c=role==='anonymous'?anonymous():await login(role);const r=await c.rpc('commercial_office_map',{filters:{product_id:fixture.products[0].id},bounds,zoom:5});assert.equal(r.error?.code,'42501')}
writeFileSync(output+'/presentation-fixture-contract.json',JSON.stringify({checks,invalidInputsRejected:true,unauthorizedRolesDenied:true,cloud:false},null,2)+'\n');console.log(JSON.stringify({checks:checks.length,invalidInputsRejected:true,unauthorizedRolesDenied:true}))
