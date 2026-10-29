import { offlineShell } from './tools/offline-shell.ts'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  if (!['development','production','test','demo','supabase','mobile-trial'].includes(mode)) throw new Error('Modo desconocido; selecciona demo o supabase explícitamente.')
  return {
    build: { outDir: mode === 'mobile-trial' ? 'dist-trial' : mode === 'supabase' ? 'dist-auth' : 'dist' },
    server: { watch: { ignored: ['**/dist/**','**/dist-auth/**','**/dist-trial/**'] } },
    plugins: [react(),offlineShell(['supabase','mobile-trial'].includes(mode))],
    test: { include: ['tests/**/*.test.{ts,tsx}'] },
  }
})
