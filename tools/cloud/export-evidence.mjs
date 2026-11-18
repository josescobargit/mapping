import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,readdirSync,copyFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {runtime,cloud,serverKey,credentials} from './secrets.mjs'
const target=resolve('docs/app-mapeo-2/online/evidencia');mkdirSync(target,{recursive:true})
const safe=[serverKey(),...Object.values(credentials()).map(c=>c.password)]
function copy(source,name){const body=readFileSync(source);assert.ok(!safe.some(secret=>body.includes(Buffer.from(secret))),'Secret found in proposed evidence');copyFileSync(source,target+'/'+name)}
for(const name of ['remote-api-evidence.json','cloud-migration-evidence.json','cloud-migrations.json','security-evidence.json','preservation-result.json','mobile-evidence-android-chromium-emulated.json','mobile-evidence-iphone-webkit-emulated.json','map-osm-evidence.json','visual-review-initial.md','visual-review.md','offline-copy-followup.log','unit-tests.log','worker-tests.log','lint.log','typescript.log','frontend-build.log','browser-tests.log','responsive-capture.log','design-detector.log','npm-audit.json'])copy(runtime+'/'+name,name)
mkdirSync(target+'/capturas',{recursive:true});for(const name of readdirSync(runtime+'/evidence').filter(n=>n.endsWith('.png')))copy(runtime+'/evidence/'+name,'capturas/'+name)
const full=JSON.parse(readFileSync(runtime+'/browser-results-full.json','utf8')),cases=[]
function collect(suite){for(const spec of suite.specs??[])for(const t of spec.tests)cases.push({title:spec.title,project:t.projectName,status:t.status,results:t.results.map(r=>({status:r.status,duration_ms:r.duration}))});for(const s of suite.suites??[])collect(s)}
for(const suite of full.suites)collect(suite);assert.equal(full.stats.unexpected,0);assert.equal(cases.length,8)
writeFileSync(target+'/browser-summary.json',JSON.stringify({url:cloud.app_origin,full_suite_revision:'online-pilot-20261110-v3',active_revision:cloud.revision,stats:full.stats,cases,followup:JSON.parse(readFileSync(runtime+'/browser-results.json','utf8')).stats,physical_devices_tested:false,geolocation_emulated:true,synthetic_photos:true,webkit_timestamp_fixture_only:true},null,2)+'\n')
writeFileSync(target+'/deployment.json',JSON.stringify({url:cloud.app_origin,project_ref:cloud.project_ref,worker_name:cloud.worker_name,revision:cloud.revision,worker_version:cloud.worker_version,cloudflare_secrets_in_client:false,new_resources_only:true,no_commit:true,no_push:true},null,2)+'\n')
const files=[];function walk(dir){for(const e of readdirSync(dir,{withFileTypes:true})){const p=dir+'/'+e.name;if(e.isDirectory())walk(p);else if(e.name!=='SHA256SUMS')files.push(p)}}walk(target)
for(const file of files){const body=readFileSync(file);assert.ok(!safe.some(secret=>body.includes(Buffer.from(secret))),'Secret in exported artifact')}
writeFileSync(target+'/SHA256SUMS',files.sort().map(p=>createHash('sha256').update(readFileSync(p)).digest('hex')+'  '+p.slice(target.length+1)).join('\n')+'\n');console.log(JSON.stringify({evidence_files:files.length,captures:files.filter(p=>p.endsWith('.png')).length,target,secret_scan_passed:true}))
