import {fileURLToPath} from 'node:url'
import {mkdirSync, readFileSync, copyFileSync} from 'node:fs'
import assert from 'node:assert/strict'
export {credentials} from './vault.mjs'
export const repo=fileURLToPath(new URL('../../',import.meta.url)).replace(/\/$/,'')
export const runtime='/Users/joseescobar/Documents/NEXXT/.local/field-visit-refinement'
export const sourceRuntime='/Users/joseescobar/Documents/NEXXT/.local/field-mobile-ux/backend'
export const sourceLab=JSON.parse(readFileSync(sourceRuntime+'/lab.json','utf8'))
assert.equal(sourceLab.purpose,'APP_MAPEO_FIELD_MOBILE_UX')
assert.equal(sourceLab.origin,'http://127.0.0.1:5255')
assert.equal(sourceLab.engine_id,'d3affaa6-5ed3-4fb4-ad1b-200254141d81')
export const beforeOrigin='https://127.0.0.1:5487'
export const lab={...sourceLab,origin:process.env.MAPEO_VISIT_BASELINE==='1'?beforeOrigin:'https://127.0.0.1:5485'}
export const output=repo+'/docs/app-mapeo-2/field-visit-refinement/evidence'
mkdirSync(runtime,{recursive:true,mode:0o700});mkdirSync(output,{recursive:true})
copyFileSync(sourceRuntime+'/evidence-test.png',runtime+'/evidence-test.png')
copyFileSync('/Users/joseescobar/Documents/NEXXT/.local/map-explorer-v5/presentation-fixtures.json',runtime+'/presentation-fixtures.json')

import {createClient} from '@supabase/supabase-js'
import {credentials} from './vault.mjs'
const clientOptions={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}
export const anonymous=()=>createClient(sourceLab.origin,sourceLab.secrets.anon_key,clientOptions)
export const service=()=>createClient(sourceLab.origin,sourceLab.secrets.service_key,clientOptions)
export const fixtures=()=>JSON.parse(readFileSync(sourceRuntime+'/fixtures.json','utf8'))
export async function rpc(client,name,args={}){const result=await client.rpc(name,args);if(result.error)throw Error(name+': '+result.error.code+' '+result.error.message);return result.data}
export async function login(role){
 const client=anonymous(),response=await fetch(sourceLab.origin+'/pilot/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(credentials()[role])})
 const result=await response.json();if(!response.ok)throw Error('Local fixture login failed: '+response.status)
 const session=await client.auth.setSession(result.session);if(session.error)throw Error('Local session failed')
 await rpc(client,'start_session');const access=await rpc(client,'my_access');if(access.status!=='active')throw Error('Local identity inactive');return client
}
