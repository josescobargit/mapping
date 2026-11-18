import { createPilotRepository } from '../pilot/repository'
import { createPersonnelRepository } from '../personnel/repository'
import { createCommercialRepository } from '../commercial/repository'
import { createOfficeRepository } from '../commercial-office/repository'
import { createOfflineRepository } from '../offline/repository'
import { createDashboardRepository } from '../dashboard/repository'
import { createReviewRepository } from '../reviews/repository'
import { createExecutionRepository } from '../execution/repository'
import { createPlanningRepository } from '../planning/repository'
import { createStoreRepository } from '../stores/repository'
import { createClient } from '@supabase/supabase-js'
import type { AuthPort } from './types'
import { parseAccess } from './types'
import { fetchWithDeadline } from './fetch'
import { authTarget, type AuthEnvironment } from './environment'
export const AUTH_STORAGE_KEY = 'mapeo.auth.local'
export function browserAuthPort(url: string, publicKey: string, storage: Storage, environment:AuthEnvironment={kind:'local'}): AuthPort {
  const origin = authTarget(url,environment)
  // Impedir incorporar una clave privilegiada accidentalmente al navegador.
  if (publicKey.startsWith('sb_secret_')) throw Error('La clave debe ser pública.')
  if (!publicKey.startsWith('sb_publishable_')) {
    try { if (JSON.parse(atob(publicKey.split('.')[1]!.replace(/-/g,'+').replace(/_/g,'/'))).role !== 'anon') throw Error() }
    catch { throw Error('Configura la clave pública local; nunca una clave de servicio.') }
  }
  const client = createClient(origin, publicKey,{global:{fetch:fetchWithDeadline},auth:{storage,storageKey:AUTH_STORAGE_KEY,persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}})
  async function rpc(name: string) { const {data,error}=await client.rpc(name); if(error)throw Object.assign(Error('No se pudo verificar la operación de sesión'),{accessDenied:error.code==='42501'}); return data }
  return {
    ...(['pilot-lab','pilot-cloud'].includes(environment.kind)?{pilot:createPilotRepository(client,origin)}:{}),
    commercial:createCommercialRepository(client),
    commercialOffice:createOfficeRepository(client),
    personnel:createPersonnelRepository(client,origin,publicKey),
    offline:createOfflineRepository(client),
    dashboard:createDashboardRepository(client),
    catalog:createStoreRepository(client),
    planning:createPlanningRepository(client),
    execution:createExecutionRepository(client),
    reviews:createReviewRepository(client),
    async session() { const {data,error}=await client.auth.getSession(); if(error)throw error; return data.session?{userId:data.session.user.id}:null },
    async login(code,password) { if(['pilot-lab','pilot-cloud'].includes(environment.kind)){if(typeof password!=='string')throw Error('Usuario y contraseña requeridos.');const response=await fetchWithDeadline(origin+'/pilot/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:code,password})});const result=await response.json();if(!response.ok||!result.session)throw Error('No se pudo iniciar sesión.');const signed=await client.auth.setSession(result.session);if(signed.error)throw Error('No se pudo iniciar sesión.');return} const {error}=await client.auth.verifyOtp({token_hash:code,type:'magiclink'}); if(error)throw error },
    async register(){ await rpc('start_session') },
    async access(){ return parseAccess(await rpc('my_access')) },
    async activity(){ await rpc('touch_session') },
    async logout(){
      try{await rpc('end_session')}catch{ /* Auth signOut sigue intentando revocar la sesión real. */ }
      const {error}=await client.auth.signOut({scope:'local'})
      if(error)throw error
    },
    clear(){ storage.removeItem(AUTH_STORAGE_KEY);storage.removeItem(AUTH_STORAGE_KEY+'-code-verifier');storage.removeItem(AUTH_STORAGE_KEY+'-user') },
    listen(callback){ const {data}=client.auth.onAuthStateChange((event)=>{
      if(event==='SIGNED_OUT')setTimeout(()=>callback('signedOut'),0)
      else if(event==='SIGNED_IN'||event==='TOKEN_REFRESHED')setTimeout(()=>callback('changed'),0)
    });return()=>data.subscription.unsubscribe() },
  }
}
