import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {login,rpc,output} from './common.mjs'
const bounds={west:-93,east:-75,south:-6,north:3},report={method:'Read-only real local RPC/SELECT/RLS. Complete server aggregates compared against fully paged distinct pharmacies, never a partial page.',checks:[]}
for(const role of ['admin','supervisor']){
 const client=await login(role),catalogue=await client.from('commercial_products').select('id,name,variant,presentation,active',{count:'exact'}).eq('name','ENSAYO · Producto A').order('id').limit(1)
 assert.ifError(catalogue.error);assert.ok(catalogue.count>=1)
 const product=catalogue.data[0],family=await client.from('commercial_products').select('id',{count:'exact'}).eq('name',product.name).limit(1),exact=await client.from('commercial_products').select('id',{count:'exact'}).eq('name',product.name).eq('variant',product.variant).limit(1)
 assert.ifError(family.error);assert.ifError(exact.error);assert.equal(exact.count,1)
 report.checks.push({role,serverCatalogueCount:catalogue.count,returnedRows:catalogue.data.length,familyMatches:family.count,exactMatches:exact.count,metadataUsesExactCount:true})
 for(const extra of [{},{availability:'agotado'},{from:'2099-01-01',to:'2099-01-02',visibility:'all'}]){
  const filters={product:product.name,variant:product.variant,product_id:product.id,...extra},map=await rpc(client,'commercial_office_map',{filters,bounds,zoom:5})
  let cursor=null,more=true;const rows=[]
  while(more){const page=await rpc(client,'commercial_office_pharmacies',{filters,bounds,cursor,page_size:20});rows.push(...page.items);more=page.has_more;assert.ok(!more||JSON.stringify(cursor)!==JSON.stringify(page.cursor));cursor=page.cursor}
  const located=rows.filter(p=>p.latitude!==null),ids=new Set(located.map(p=>p.id)),states={disponible:0,agotado:0,no_comercializa:0,sin_informacion:0}
  assert.equal(ids.size,located.length)
  for(const row of located)states[row.status]++
  const aggregate={disponible:0,agotado:0,no_comercializa:0,sin_informacion:0}
  for(const feature of map.features){assert.equal(Object.values(feature.states).reduce((n,v)=>n+v,0),feature.count);for(const s of Object.keys(aggregate))aggregate[s]+=feature.states[s]}
  assert.equal(map.total,located.length);assert.equal(map.features.reduce((n,f)=>n+f.count,0),map.total);assert.deepEqual(aggregate,states)
  const row=located.find(p=>p.verified_at)
  if(row){const detail=await rpc(client,'commercial_office_detail',{pharmacy_id:row.id,as_of:filters.to??null});const current=detail.products.find(p=>p.id===product.id);assert.ok(current);assert.equal(current.availability,row.status);assert.equal(current.verified_at,row.verified_at)}
  report.checks.push({role,filters,located:located.length,states,uniquePharmacies:true,completeAggregateMatchesAllPages:true,lastKnownReviewMatchesDetail:!!row})
 }
 const neutral=await rpc(client,'commercial_office_map',{filters:{},bounds,zoom:5});assert.ok(neutral.features.every(f=>f.count>1||f.status==='general'))
 report.checks.push({role,neutralDefault:true})
}
writeFileSync(output+'/contract.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))
