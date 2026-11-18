import { offlineShell } from './tools/offline-shell.ts'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  if (!['commercial-lab','commercial-preview','development','production','test','demo','supabase','mobile-trial','functional-trial','operational'].includes(mode)) throw new Error('Modo desconocido; selecciona demo o supabase explícitamente.')
  return {
    build: { outDir: mode === 'commercial-lab' ? 'dist-commercial-lab' : mode === 'operational' ? 'dist-operation' : mode === 'functional-trial' ? 'dist-functional' : mode === 'mobile-trial' ? 'dist-trial' : mode === 'supabase' ? 'dist-auth' : 'dist' },
    server: { watch: { ignored: ['**/dist/**','**/dist-auth/**','**/dist-trial/**','**/dist-functional/**'] } },
    plugins: [react(),offlineShell(['commercial-lab','supabase','mobile-trial','functional-trial','operational'].includes(mode), mode === 'commercial-lab' ? '/#/field/comercial' : undefined)],
    test: { include: ['tests/**/*.test.{ts,tsx}'] },
  }
})
