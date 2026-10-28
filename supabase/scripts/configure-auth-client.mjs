/* global console */
import { writeFileSync } from 'node:fs'
import { verifyLocal,localKeys,api,root } from './local-db.mjs'
verifyLocal()
writeFileSync(root+'.env.supabase.local',`# Sólo URL y clave PÚBLICA local. Modo supabase explícito.\nVITE_SUPABASE_URL=${api}\nVITE_SUPABASE_ANON_KEY=${localKeys().public}\n`,{flag:'wx',mode:0o600})
console.log('Configuración pública local preparada. Ejecutar npm run dev:auth. No se modificó infraestructura.')
