import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {login,rpc,anonymous,output} from './common.mjs'
const bounds={west:-93,east:-75,south:-6,north:3},client=await login('admin'),before=JSON.parse(readFileSync(output+'/legacy-before.json','utf8'))
const overview=await rpc(client,'commercial_office_overview',{filters:{visibility:'all'}});delete overview.generated_at
const map=await rpc(client,'commercial_office_map',{filters:{visibility:'all'},bounds,zoom:5});assert.deepEqual({overview,map},before)
const result={legacyCallsUnchanged:true,roles:[],invalidInputs:[]}
const list=await client.from('commercial_products').select('id,name,variant,presentation').limit(1);assert.ifError(list.error);const product=list.data[0]
for(const role of ['admin','supervisor']){const c=await login(role),filters={product_id:product.id,visibility:'all'},m=await rpc(c,'commercial_office_map',{filters,bounds,zoom:5}),page=await rpc(c,'commercial_office_pharmacies',{filters,bounds,page_size:100});assert.equal(m.total,page.items.filter(p=>p.latitude!==null).length);for(const feature of m.features)assert.equal(Object.values(feature.states).reduce((a,b)=>a+b,0),feature.count);result.roles.push({role,exactIdAllowed:true,count:m.total})}
for(const bad of [{product_id:'bad'},{product_id:'00000000-0000-4000-8000-000000000000'},{product_id:product.id,product:'Nombre incompatible'},{product_id:product.id,variant:'Sabor incompatible'}]){const r=await client.rpc('commercial_office_map',{filters:bad,bounds,zoom:5});assert.equal(r.error?.code,'22023');result.invalidInputs.push({rejected:true,code:r.error.code})}
for(const role of ['fieldA','anonymous']){const c=role==='anonymous'?anonymous():await login(role);const r=await c.rpc('commercial_office_map',{filters:{product_id:product.id},bounds,zoom:5});assert.equal(r.error?.code,'42501');result.roles.push({role,officeDenied:true})}
writeFileSync(output+'/presentation-contract.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result))
