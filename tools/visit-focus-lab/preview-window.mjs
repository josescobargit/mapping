import {chromium} from '@playwright/test'

// A review window must follow its actual client area, including native resizes.
// Fixed Playwright viewports belong in automated device emulation only.
export async function openPreviewWindow(){
 const browser=await chromium.launch({headless:false,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--disable-background-networking','--no-first-run','--no-default-browser-check']})
 const page=await browser.newPage({ignoreHTTPSErrors:true,viewport:null,locale:'es-EC'})
 return {browser,page}
}
