import {defineConfig,devices} from '@playwright/test'
const runtime='/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110'
export default defineConfig({testDir:'.',workers:1,fullyParallel:false,timeout:150000,expect:{timeout:20000},outputDir:runtime+'/browser-artifacts',reporter:[['list'],['json',{outputFile:runtime+'/browser-results.json'}]],use:{headless:true,locale:'es-EC',timezoneId:'America/Guayaquil',reducedMotion:'reduce',trace:'off',screenshot:'off',video:'off',permissions:['geolocation'],geolocation:{latitude:-0.181,longitude:-78.468,accuracy:8}},projects:[
 {name:'desktop-chrome',testMatch:'desktop.browser.test.ts',use:{browserName:'chromium',viewport:{width:1440,height:900},launchOptions:{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--disable-background-networking','--no-first-run','--no-default-browser-check']}}},
 {name:'android-chromium-emulated',testMatch:'mobile.browser.test.ts',use:{...devices['Pixel 7'],browserName:'chromium',launchOptions:{executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--disable-background-networking','--no-first-run','--no-default-browser-check']}}},
 {name:'iphone-webkit-emulated',testMatch:'mobile.browser.test.ts',use:{...devices['iPhone 13'],browserName:'webkit'}}
]})
