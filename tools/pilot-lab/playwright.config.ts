import { defineConfig } from '@playwright/test'
import { runtime } from './common.mjs'
export default defineConfig({
  testDir: '.', testMatch: ['browser.test.ts', 'capture.browser.test.ts','pilot.browser.test.ts'], workers: 1, fullyParallel: false, timeout: 120000,
  outputDir: runtime + '/browser-artifacts',
  reporter: [['list'], ['json', { outputFile: runtime + '/browser-results.json' }]],
  expect: { timeout: 15000 },
  use: { headless: true, actionTimeout: 15000, navigationTimeout: 20000, viewport: { width: 1440, height: 900 }, locale: 'es-EC', timezoneId: 'America/Guayaquil', reducedMotion: 'reduce',
    permissions: ['geolocation'], geolocation: { latitude: -.215, longitude: -78.51, accuracy: 51 },
    trace: 'off', screenshot: 'off', video: 'off',
    launchOptions: { executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--disable-background-networking', '--no-first-run', '--no-default-browser-check'] } },
})
