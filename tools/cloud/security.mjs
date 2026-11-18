import assert from 'node:assert/strict'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {createClient} from '@supabase/supabase-js'
import {cloud,runtime,serverKey,credentials} from './secrets.mjs'
import {login,rpc,options} from './common.mjs'
const origin=cloud.app_origin,result={at:new Date().toISOString(),url:origin,checks:[]}
const record=(name,details)=>result.checks.push({name,passed:true,...details})
const response=await fetch(origin),html=await response.text();assert.equal(response.status,200);assert.match(html,/APP MAPEO/);assert.match(response.headers.get('strict-transport-security'),/max-age/);assert.match(response.headers.get('content-security-policy'),/default-src 'self'/);assert.equal(response.headers.get('access-control-allow-origin'),null);record('HTTPS, CSP, HSTS and no cross-origin public API',{})
const health=await(await fetch(origin+'/health')).json();assert.equal(health.revision,cloud.revision);record('active release',health)
const manifest=await(await fetch(origin+'/manifest.webmanifest')).json();assert.equal(manifest.id,'app-mapeo-2');assert.equal(manifest.display,'standalone');assert.ok(manifest.icons.some(i=>i.sizes==='512x512'));assert.equal((await fetch(origin+'/sw.js')).status,200);record('PWA manifest and service worker published',{physical_installation_tested:false})
for(const path of ['/pilot/admin/users','/rest/v1/rpc/commercial_office_overview','/storage/v1/object/public/mapeo-commercial/test.png']){const r=await fetch(origin+path,{method:path.includes('/rpc/')?'POST':'GET',headers:{'content-type':'application/json'},...(path.includes('/rpc/')?{body:'{}'}:{})});assert.ok(r.status>=400);record('unauthenticated restricted path',{path,status:r.status})}
const root=resolve('dist-online'),secrets=[serverKey(),...Object.values(credentials()).map(c=>c.password)];let scanned=0;function scan(dir){for(const e of readdirSync(dir,{withFileTypes:true})){const p=dir+'/'+e.name;if(e.isDirectory())scan(p);else if(/\.(?:js|html|css|json|webmanifest|map)$/.test(p)){const s=readFileSync(p,'utf8');assert.ok(!secrets.some(secret=>s.includes(secret)),'Secret in built client');assert.ok(!/sb_secret_[a-zA-Z0-9_-]{10,}/.test(s),'Secret key pattern in client');scanned++}}}scan(root);record('built client contains neither server key nor test passwords',{files_scanned:scanned})
const service=createClient(cloud.supabase_url,serverKey(),options),bucket=await service.storage.getBucket('mapeo-commercial');assert.equal(bucket.error,null);assert.equal(bucket.data.public,false);record('actual cloud private bucket',{bucket:bucket.data.name,public:bucket.data.public,max_bytes:bucket.data.file_size_limit})
const admin=await login('admin'),overview=await rpc(admin,'commercial_office_overview',{filters:{}});result.final_overview=overview;result.complete=true;writeFileSync(runtime+'/security-evidence.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result))
