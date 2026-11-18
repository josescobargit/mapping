import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { anonymous,fixtures,lab,login,maintenance,privateJson,rpc,runtime,target } from './common.mjs'
assert.equal(target,'restore');assert.equal(lab.database,'mapeo_recovery')
const source=JSON.parse(readFileSync('/Users/joseescobar/Documents/NEXXT/.local/l3-20261109/source/lab.json','utf8'))
assert.notEqual(source.engine_id,lab.engine_id);assert.notEqual(source.secrets.jwt_secret,lab.secrets.jwt_secret)
const clients={};for(const role of ['admin','supervisor','fieldA','fieldB'])clients[role]=await login(role)
const fix=fixtures(),special=JSON.parse(readFileSync(runtime+'/office-fixtures.json','utf8')).special
for(const role of ['admin','supervisor'])assert.ok((await rpc(clients[role],'commercial_office_overview',{filters:{}})).pharmacies>=26)
const deniedCalls=[['commercial_office_overview',{filters:{}}],['commercial_office_pharmacies',{filters:{}}],['commercial_office_map',{filters:{},bounds:{west:-93,east:-75,south:-6,north:2},zoom:6}],['commercial_office_options',{kind:'actor'}],['commercial_office_history',{pharmacy_id:special.pharmacy_id}],['commercial_office_detail',{pharmacy_id:special.pharmacy_id}]]
for(const role of ['fieldA','fieldB'])for(const [name,args] of deniedCalls){const result=await clients[role].rpc(name,args);assert.equal(result.error?.code,'42501')}
for(const role of Object.keys(clients))assert.equal((await clients[role].auth.getUser()).data.user.id,fix.users[role].id)
assert.deepEqual((await clients.fieldB.from('commercial_visits').select('id').eq('field_user_id',fix.users.fieldA.id)).data,[])
const own=await rpc(clients.fieldA,'commercial_own_history');assert.ok(own.length>0);assert.ok(own.every(row=>row.field_user_id===fix.users.fieldA.id||!row.field_user_id))
const photo=JSON.parse(maintenance("SELECT row_to_json(p) FROM public.commercial_photos p WHERE id='"+special.photo_id+"';"))
const path=await rpc(clients.admin,'commercial_photo_path',{photo_id:special.photo_id})
for(const role of ['admin','supervisor','fieldA']){
 const signed=await clients[role].storage.from('mapeo-commercial').createSignedUrl(path,60);assert.equal(signed.error,null)
 const downloaded=await fetch(signed.data.signedUrl);assert.equal(downloaded.status,200)
 assert.equal(createHash('sha256').update(Buffer.from(await downloaded.arrayBuffer())).digest('hex'),photo.sha256)
}
assert.ok((await clients.fieldB.rpc('commercial_photo_path',{photo_id:special.photo_id})).error)
assert.ok((await anonymous().storage.from('mapeo-commercial').download(path)).error)
assert.ok((await anonymous().rpc('pilot_accounts_page')).error)
const users=await rpc(clients.admin,'pilot_accounts_page',{search:''});assert.ok(users.some(row=>row.id===fix.users.fieldA.id))
for(const kind of ['products','flavors','presentations','chains','activities','categories'])assert.ok(Array.isArray(await rpc(clients.admin,'pilot_catalogue_page',{kind})))
// A source access token is not valid under the destination's new JWT secret.
const foreign=await fetch(lab.origin+'/rest/v1/rpc/commercial_office_overview',{method:'POST',headers:{apikey:lab.secrets.anon_key,Authorization:'Bearer '+source.secrets.anon_key,'content-type':'application/json'},body:'{"filters":{}}'});assert.equal(foreign.status,401);assert.equal((await foreign.json()).code,'PGRST301')
const result={at:new Date().toISOString(),target_engine:lab.engine_id,real_auth_password_accounts_verified:4,same_account_ids:true,roles_verified:['admin','supervisor','fieldA','fieldB'],office_denied_to_field:true,private_photo_sha256_verified:true,authorized_photo_roles:['admin','supervisor','owner'],foreign_field_and_anonymous_photo_denied:true,all_six_catalogues_queryable:true,new_jwt_secret_isolation:true,physical_device_accepted:false}
privateJson('/Users/joseescobar/Documents/NEXXT/.local/l3-20261109/recovery-functional.json',result)
console.log(JSON.stringify(result))
