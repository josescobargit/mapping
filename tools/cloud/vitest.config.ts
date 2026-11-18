import { defineConfig } from 'vitest/config'
export default defineConfig({test:{include:['tools/cloud/*.test.mjs'],fileParallelism:false}})
