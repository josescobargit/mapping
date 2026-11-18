import {createClient} from '@supabase/supabase-js'
import {readFileSync,writeFileSync} from 'node:fs'
import {cloud,runtime,credentials} from './secrets.mjs'
export {cloud,runtime,credentials}
export const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}
export const guest=()=>createClient(cloud.app_origin,cloud.public_key,options)
export function fixtures(){return JSON.parse(readFileSync(runtime+'/cloud-fixtures.json','utf8'))}
export function saveFixtures(value){if(value.project_ref!==cloud.project_ref)throw Error('Wrong cloud fixtures');writeFileSync(runtime+'/cloud-fixtures.json',JSON.stringify(value,null,2)+'\n',{mode:0o600})}
export async function post(path,body,client){const session=client?await client.auth.getSession():null;const response=await fetch(cloud.app_origin+path,{method:'POST',headers:{'content-type':'application/json',...(session?.data.session?{authorization:'Bearer '+session.data.session.access_token}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(25000)});let data;try{data=await response.json()}catch{throw Error('Non-JSON response: '+response.status)};if(!response.ok)throw Object.assign(Error(path+': '+response.status+' '+(data.error??'')),{status:response.status});return data}
export async function login(role){const result=await post('/pilot/auth/login',credentials()[role]);if(!result.session)throw Error('Missing Auth session');const client=guest(),signed=await client.auth.setSession(result.session);if(signed.error)throw Error('Auth setSession: '+signed.error.status);await rpc(client,'start_session');const access=await rpc(client,'my_access');if(access.status!=='active')throw Error('Inactive access');return client}
export async function rpc(client,name,args={}){const r=await client.rpc(name,args);if(r.error)throw Error(name+': '+r.error.code+' '+r.error.message);return r.data}
export async function direct(client){const session=(await client.auth.getSession()).data.session;return createClient(cloud.supabase_url,cloud.public_key,{...options,global:{headers:{Authorization:'Bearer '+session.access_token}}})}
