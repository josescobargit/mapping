import {defineConfig} from '@playwright/test'
import base from './playwright.config'
import {runtime} from './common.mjs'
export default defineConfig({...base,testMatch:['recovery.browser.test.ts'],reporter:[['list'],['json',{outputFile:runtime+'/recovery-browser-results.json'}]]})
