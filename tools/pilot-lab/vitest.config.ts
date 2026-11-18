import { defineConfig } from 'vitest/config'
export default defineConfig({ test: { include: ['tools/pilot-lab/api.test.ts', 'tools/pilot-lab/office.api.test.ts','tools/pilot-lab/pilot.api.test.ts'], maxWorkers: 1, testTimeout: 30000, hookTimeout: 60000 } })
