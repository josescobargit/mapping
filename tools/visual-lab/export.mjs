import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,readdirSync,copyFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {lab,runtime} from './common.mjs'
import {credentials} from './vault.mjs'
const run='/Users/joseescobar/Documents/NEXXT/.local/visual-refresh-20261110',out=resolve('docs/app-mapeo-2/visual-refresh/evidencia');mkdirSync(out,{recursive:true})
const secrets=[...Object.entries(lab.secrets).filter(([key])=>key!=='anon_key').map(([,value])=>value),...Object.values(credentials()).map(v=>v.password)]
function copy(path,name){const bytes=readFileSync(path);assert.ok(!secrets.some(s=>bytes.includes(Buffer.from(s))),'Secret in proposed evidence');mkdirSync(resolve(out,name,'..'),{recursive:true});copyFileSync(path,out+'/'+name)}
for(const name of ['unit-tests.log','typecheck.log','lint.log','after-build.log','browser-tests.log','security.log','preservation-result.json','visual-review-initial.md','visual-review.md','taste-inspect.log','taste-direction.txt','design-detector.json','capture-metadata.json','journey-desktop-chrome.json','journey-iphone-webkit-emulated.json','bundle-comparison.json','migrations.log']){try{copy(run+'/'+name,name)}catch(error){if(name==='visual-review-initial.md'&&error.code==='ENOENT')continue;throw error}}
for(const name of readdirSync(run+'/review').filter(n=>n.endsWith('.png')))copy(run+'/review/'+name,'despues/'+name)
for(const name of readdirSync(run+'/before').filter(n=>n.endsWith('.png')))copy(run+'/before/'+name,'antes/'+name)
copy(runtime+'/operations-security.json','operations-security.json')
copy(runtime+'/taste-inspect/report.json','taste-report.json')
for(const name of readdirSync(runtime+'/taste-inspect').filter(n=>n.endsWith('.jpg')))copy(runtime+'/taste-inspect/'+name,'inspector/'+name)
const source=JSON.parse(readFileSync(run+'/browser-results.json','utf8')),cases=[];function collect(s){for(const spec of s.specs??[])for(const t of spec.tests)cases.push({title:spec.title,project:t.projectName,status:t.status,results:t.results.map(r=>({status:r.status,duration_ms:r.duration}))});for(const child of s.suites??[])collect(child)}for(const s of source.suites)collect(s)
assert.equal(source.stats.unexpected,0);assert.equal(source.stats.expected,14);assert.equal(source.stats.skipped,0);assert.equal(source.stats.flaky,0);writeFileSync(out+'/browser-summary.json',JSON.stringify({origin:lab.origin,stats:source.stats,cases,physical_device:false,synthetic_gps_and_photos:true,cloud_writes:false},null,2)+'\n')
writeFileSync(out+'/lab-state.json',JSON.stringify({purpose:lab.purpose,engine_id:lab.engine_id,run_id:lab.run_id,project:lab.project,origin:lab.origin,lan_enabled:false,cloud_deployments:false,cloud_writes:false,shared_previous_volumes:false},null,2)+'\n')
const all=[];function walk(d){for(const e of readdirSync(d,{withFileTypes:true})){const p=d+'/'+e.name;if(e.isDirectory())walk(p);else if(e.name!=='SHA256SUMS')all.push(p)}}walk(out)
for(const p of all)assert.ok(!secrets.some(s=>readFileSync(p).includes(Buffer.from(s))),'Secret in output')
let scanned=0;function scan(d){for(const e of readdirSync(d,{withFileTypes:true})){const p=d+'/'+e.name;if(e.isDirectory())scan(p);else{assert.ok(!secrets.some(s=>readFileSync(p).includes(Buffer.from(s))),'Private secret in built client');scanned++}}}scan(resolve('dist-pilot-lab'))
writeFileSync(out+'/secret-scan.json',JSON.stringify({passed:true,client_files_scanned:scanned,private_secrets_found:false,evidence_secret_scan_passed:true},null,2)+'\n');if(!all.includes(out+'/secret-scan.json'))all.push(out+'/secret-scan.json')
writeFileSync(out+'/SHA256SUMS',all.sort().map(p=>createHash('sha256').update(readFileSync(p)).digest('hex')+'  '+p.slice(out.length+1)).join('\n')+'\n');console.log(JSON.stringify({files:all.length,client_files_scanned:scanned,secret_scan_passed:true,out}))
