import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {fileURLToPath} from 'node:url'
export default defineConfig({root:fileURLToPath(new URL('./harness',import.meta.url)),base:'/__selector-test/',plugins:[react()],build:{outDir:fileURLToPath(new URL('../../.local/selector-harness',import.meta.url)),emptyOutDir:true}})
