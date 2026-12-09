import { offlineShell } from './tools/offline-shell.ts'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  if (!['development','production','test','demo','supabase','mobile-trial','nube'].includes(mode)) throw new Error('Modo desconocido; selecciona demo o supabase explícitamente.')
  return {
    build: { outDir: mode === 'mobile-trial' ? 'dist-trial' : mode === 'supabase' ? 'dist-auth' : mode === 'nube' ? 'dist-nube' : 'dist' },
    server: { watch: { ignored: ['**/dist/**','**/dist-auth/**','**/dist-trial/**','**/dist-nube/**'] } },
    plugins: [react(),offlineShell(['supabase','mobile-trial','nube'].includes(mode)),{name:'nube-title',transformIndexHtml:(html:string)=>mode==='nube'?html.replace(/<title>[^<]*<\/title>/,'<title>APP MAPEO · Operaciones de campo</title>'):html}],
    test: { include: ['tests/**/*.test.{ts,tsx}'] },
  }
})
