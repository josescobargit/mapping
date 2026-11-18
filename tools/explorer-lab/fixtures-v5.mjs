import {randomUUID} from 'node:crypto'
import {writeFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {login,rpc,runtime,sourceLab} from './common.mjs'
assert.equal(sourceLab.purpose,'APP_MAPEO_EXPLORER_V5');assert.equal(sourceLab.origin,'http://127.0.0.1:5253')
const file=runtime+'/presentation-fixtures.json'
if(existsSync(file)){console.log('V5 fictitious presentation fixtures already exist.');process.exit(0)}
const products=[{id:randomUUID(),name:'ENSAYO V5 · Producto Romero',variant:'Romero de ensayo',presentation:'370 ml',active:true},{id:randomUUID(),name:'ENSAYO V5 · Producto Romero',variant:'Romero de ensayo',presentation:'750 ml',active:true}]
const admin=await login('admin'),flavorId=randomUUID();await rpc(admin,'pilot_catalogue_save',{kind:'flavors',item:{id:flavorId,name:'Romero de ensayo',active:true}});
for(const product of products){const presentationId=randomUUID();await rpc(admin,'pilot_catalogue_save',{kind:'presentations',item:{id:presentationId,name:product.presentation,active:true}});await rpc(admin,'pilot_catalogue_save',{kind:'products',item:{id:product.id,name:product.name,active:true,flavor_id:flavorId,presentation_id:presentationId}})}
const field=await login('fieldA'),pharmacies=[],now=new Date().toISOString(),past=new Date(Date.now()-86400000).toISOString()
for(let i=0;i<2;i++){
 const id=randomUUID(),name='ENSAYO V5 · Presentaciones '+(i===0?'A':'B'),gps={latitude:-0.221,longitude:-78.511,accuracy:8,captured_at:past,confirmed_at:past}
 const visits=[]
 for(const [index,date] of [[0,past],[1,now]]){
  const visit_id=randomUUID(),available=(i+index)%2===1
  const submission={visit_id,pharmacy_id:id,new_pharmacy:index===0?{id,name,province:'Pichincha',city:'Quito',address:'Punto de ensayo V5',chain_kind:'independent',chain_id:null,chain_proposal:'',initial_location:gps}:null,gps,recorded_at:date,reviews:products.map((p,j)=>({product_id:p.id,proposal:null,availability:j===(available?0:1)?'disponible':'agotado'})),activity_ids:[],photos:[],observation:{category_id:null,comment:''}}
  await rpc(field,'commercial_submit_visit',{submission});visits.push(visit_id)
 }
 pharmacies.push({id,name,visits})
}
const fixture={purpose:'APP_MAPEO_EXPLORER_V5',products,pharmacies,now,past,sharedMaster:{latitude:-0.221,longitude:-78.511},v4DataTouched:false};writeFileSync(file,JSON.stringify(fixture,null,2)+'\n',{mode:0o600});console.log(JSON.stringify({products:products.length,newFictitiousPharmacies:pharmacies.length,newFictitiousVisits:4,onlyV5:true}))
