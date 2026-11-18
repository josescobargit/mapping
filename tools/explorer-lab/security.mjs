import assert from 'node:assert/strict'
import {writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {login,anonymous,rpc,lab,fixtures,sourceRuntime as runtime,service,output,sourceLab} from './common.mjs'
const result={at:new Date().toISOString(),preview_origin:lab.origin,backend_origin:sourceLab.origin,checks:[]}
const admin=await login('admin'),supervisor=await login('supervisor'),field=await login('fieldA'),guest=anonymous()
const recent=await rpc(admin,'commercial_office_recent',{filters:{},page_size:2});assert.ok(recent.items.length);const visit=recent.items[0]
for(const [role,client] of [['admin',admin],['supervisor',supervisor]]){
 const exact=await rpc(client,'commercial_office_visit',{visit_id:visit.id});assert.equal(exact.pharmacy_id,visit.pharmacy_id);result.checks.push({role,office_exact_allowed:true})
}
for(const [role,client] of [['field',field],['anonymous',guest]])for(const [name,args] of [['commercial_office_recent',{filters:{}}],['commercial_office_new_pharmacies',{filters:{}}],['commercial_office_visit',{visit_id:visit.id}]]){const r=await client.rpc(name,args);assert.equal(r.error?.code,'42501');result.checks.push({role,rpc:name,denied:true,code:r.error.code})}
const future={from:'2099-01-01',to:'2099-01-02',visibility:'all'},overview=await rpc(admin,'commercial_office_overview',{filters:future}),feed=await rpc(admin,'commercial_office_recent',{filters:future});assert.ok(overview.pharmacies>0);assert.equal(overview.visits,0);assert.equal(feed.items.length,0);result.checks.push({date_filter_preserves_map:true,reception_filter_applied:true})
const bucket=await service().storage.getBucket('mapeo-commercial');assert.equal(bucket.data.public,false);result.checks.push({private_bucket:true})
const original=fixtures().seed_pharmacy,p=await rpc(admin,'commercial_office_detail',{pharmacy_id:original.id});assert.equal(p.pharmacy.latitude,original.initial_location.latitude);assert.equal(p.pharmacy.longitude,original.initial_location.longitude);result.checks.push({seed_master_unchanged:true})
const extra=JSON.parse(readFileSync(runtime+'/office-fixtures.json','utf8')),photoId=extra.special.photo_id
const object=await rpc(admin,'commercial_photo_path',{photo_id:photoId}),foreign=await login('fieldB')
for(const [role,client] of [['field',field],['anonymous',guest]])for(const [name,args] of [['commercial_office_overview',{filters:{}}],['commercial_office_map',{filters:{},bounds:{west:-92,east:-75,south:-6,north:2},zoom:5}]]){const r=await client.rpc(name,args);assert.equal(r.error?.code,'42501');result.checks.push({role,rpc:name,denied:true})}
assert.equal(await rpc(field,'commercial_photo_path',{photo_id:photoId}),object)
for(const [role,client] of [['foreign_field',foreign],['anonymous',guest]]){const r=await client.rpc('commercial_photo_path',{photo_id:photoId});assert.ok(r.error);const signed=await client.storage.from('mapeo-commercial').createSignedUrl(object,60);assert.ok(signed.error);result.checks.push({role,foreign_photo_path_denied:true,foreign_photo_sign_denied:true})}
const signed=await admin.storage.from('mapeo-commercial').createSignedUrl(object,60);assert.ifError(signed.error)
const response=await fetch(signed.data.signedUrl);assert.equal(response.status,200)
const sha=b=>createHash('sha256').update(b).digest('hex');assert.equal(sha(Buffer.from(await response.arrayBuffer())),sha(readFileSync(runtime+'/evidence-test.png')))
result.checks.push({authorized_private_photo_sha256_verified:true})
result.complete=true;writeFileSync(output+'/security.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result))
