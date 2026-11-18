import { defineConfig } from 'vitest/config'
export default defineConfig({ test: { include: ['tools/commercial-lab/api.test.ts'], maxWorkers: 1, testTimeout: 30000, hookTimeout: 60000 } })
