// Headful regression: fixed emulation can hide the bottom outside the native
// client area while DOM-only screenshots and scroll assertions still pass.
import {chromium,expect} from '@playwright/test'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {openPreviewWindow} from './preview-window.mjs'
import {lab,credentials,output} from './common.mjs'

async function login(page){
 page.setDefaultTimeout(15000)
 await page.route('https://tile.openstreetmap.org/**',r=>r.abort())
 await page.goto(lab.origin)
 const c=credentials().admin
 await page.getByLabel('Usuario',{exact:true}).fill(c.username)
 await page.getByLabel('Contraseña',{exact:true}).fill(c.password)
 await page.getByRole('button',{name:'Ingresar',exact:true}).click()
 await page.getByRole('button',{name:'Ver actividad reciente',exact:true}).click();await page.locator('.operations-recent-row').first().waitFor()
}
async function geometry(page,target){
 return page.evaluate(selector=>{
  const r=globalThis.document.querySelector(selector)?.getBoundingClientRect()
  const nav=globalThis.document.querySelector('.office-mobile-bottom')?.getBoundingClientRect()
  const bottom=nav&&nav.height>0?nav.top:globalThis.innerHeight
  return {inner:{width:globalThis.innerWidth,height:globalThis.innerHeight},outer:{width:globalThis.outerWidth,height:globalThis.outerHeight},visualHeight:globalThis.visualViewport.height,scrollY:globalThis.scrollY,scrollHeight:globalThis.document.documentElement.scrollHeight,lastBottom:r?.bottom,lastVisible:!!r&&r.top>=0&&r.bottom<=bottom+1}
 },target)
}
async function end(page,target){
 await page.evaluate(()=>{globalThis.document.activeElement?.blur();globalThis.scrollTo(0,0)})
 // Native Chromium retains a keyboard scroll target independently of focus.
 // Start inside the page, rather than a previously clicked scrolling sidebar.
 const inside=target&&await page.locator(target).first().evaluate(el=>!!el.closest('#explorer-panel'));if(inside){await page.locator('#explorer-panel').evaluate(el=>el.scrollTop=0);await page.locator('#explorer-panel').focus()}else await page.getByRole('heading',{level:1}).click()
 await page.keyboard.press('End')
}
async function navigate(page,view){
 const width=await page.evaluate(()=>globalThis.innerWidth)
 const label=view==='visits'?'Visitas e historial':'Farmacias'
 if(width<=600)await page.getByRole('navigation',{name:'Navegación móvil',exact:true}).getByRole('button',{name:'Ir a '+(view==='visits'?'Visitas':'Farmacias'),exact:true}).click()
 else if(width>1100)await page.getByRole('button',{name:'Ir a '+label,exact:true}).click()
 else {await page.getByRole('button',{name:'Abrir menú de cuenta',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Ir a '+label,exact:true}).click()}
}
const evidence={baseline:null,native:[]}
const baseline=await chromium.launch({headless:false,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--disable-background-networking','--no-first-run','--no-default-browser-check']})
try{
 const page=await baseline.newPage({ignoreHTTPSErrors:true,viewport:{width:1440,height:900},locale:'es-EC'})
 await login(page)
 const session=await page.context().newCDPSession(page),window=await session.send('Browser.getWindowForTarget')
 await session.send('Browser.setWindowBounds',{windowId:window.windowId,bounds:{width:1100,height:700}})
 await page.getByRole('button',{name:'Indicadores',exact:true}).click()
 await end(page,'.operations-footer')
 await expect.poll(async()=>(await geometry(page,'.operations-footer')).lastVisible).toBe(true)
 const g=await geometry(page,'.operations-footer')
 // The final element passes DOM visibility yet lies below even the entire
 // native window, before subtracting Chrome's own toolbar/tab strip.
 assert.ok(g.lastBottom>g.outer.height,JSON.stringify(g))
 evidence.baseline={...g,domCheckPassesButNativeWindowClips:true}
}finally{await baseline.close()}

const {browser,page}=await openPreviewWindow()
try{
 await login(page)
 const session=await page.context().newCDPSession(page),window=await session.send('Browser.getWindowForTarget')
 async function audit(name,target){
  await page.evaluate(()=>globalThis.scrollTo(0,0))
  const size=await page.evaluate(()=>({width:globalThis.innerWidth,height:globalThis.innerHeight}))
  const inside=await page.locator(target).first().evaluate(el=>!!el.closest('#explorer-panel'));if(inside){await page.locator('#explorer-panel').evaluate(el=>el.scrollTop=0);const box=await page.locator('#explorer-panel').boundingBox();await page.mouse.move(box.x+box.width/2,box.y+100)}else await page.mouse.move(size.width*.65,Math.min(400,size.height*.55))
  for(let n=0;n<4;n++){await page.mouse.wheel(0,4000);await page.waitForTimeout(100)}
  await expect.poll(async()=>(await geometry(page,target)).lastVisible,{message:name+' wheel'}).toBe(true)
  const wheel=await geometry(page,target)
  await end(page,target)
  try{await expect.poll(async()=>(await geometry(page,target)).lastVisible,{message:name+' keyboard'}).toBe(true)}catch(error){console.log(JSON.stringify({screen:name,stage:'keyboard',geometry:await geometry(page,target),wheel}));throw error}
  const keyboard=await geometry(page,target)
  assert.ok(keyboard.inner.height<keyboard.outer.height)
  assert.equal(keyboard.inner.height,keyboard.visualHeight)
  evidence.native.push({screen:name,wheel,keyboard})
  console.log(JSON.stringify({screen:name,viewport:keyboard.inner,passed:true}))
 }
 for(const bounds of [{width:1280,height:760},{width:900,height:640},{width:390,height:720}]){
  const previous=await page.evaluate(()=>globalThis.innerHeight)
  await session.send('Browser.setWindowBounds',{windowId:window.windowId,bounds})
  await page.waitForFunction(h=>globalThis.innerHeight!==h,previous)
  await page.goto(lab.origin)
  await page.getByRole('button',{name:'Ver actividad reciente',exact:true}).click();await page.locator('.operations-recent-row').first().waitFor()
  await audit('map','.operations-footer')
  await page.getByRole('button',{name:'Indicadores',exact:true}).click()
  await page.locator('.office-dashboard').waitFor()
  await audit('dashboard','.operations-footer')
  await page.getByRole('button',{name:'Mapa y actividad',exact:true}).click()
  await page.getByRole('button',{name:'Ver actividad reciente',exact:true}).click();await page.locator('.operations-recent-row').first().getByRole('button',{name:'Ver detalles',exact:true}).click()
  await page.locator('.office-detail-heading h2').waitFor()
  await audit('pharmacy-detail','.office-detail-section:last-child .office-help:last-child')
  await page.getByRole('button',{name:'Volver a actividad',exact:true}).click()
  await navigate(page,'visits')
  await page.locator('.operations-recent-row').first().waitFor()
  await audit('visits-history','.operations-recent-row:last-of-type .operations-row-actions button:last-child')
  await navigate(page,'pharmacies')
  await page.locator('.operations-pharmacy-row').first().waitFor()
  await audit('pharmacies','.operations-footer')
  for(const [hash,name] of [['#/admin/administracion','administration'],['#/admin/cuenta','account']]){
   await page.goto(lab.origin+'/'+hash)
   await page.locator('.pilot-heading h1').waitFor()
   await audit(name,'.pilot-footer')
   if(name==='administration'){
    await page.getByRole('button',{name:'Catálogos',exact:true}).click()
    await page.locator('.pilot-import').waitFor()
    await audit('catalogues','.pilot-footer')
   }
  }
 }
 assert.equal(evidence.native.length,24)
 writeFileSync(output+'/native-scroll.json',JSON.stringify(evidence,null,2)+'\n')
 console.log(JSON.stringify({baseline:evidence.baseline,nativeScreens:evidence.native.length,wheelAndKeyboardChecks:48,nativeViewports:[...new Set(evidence.native.map(x=>`${x.keyboard.inner.width}×${x.keyboard.inner.height}`))],allLastElementsVisible:true}))
}finally{await browser.close()}
