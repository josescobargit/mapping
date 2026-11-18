import {chromium} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
import {lab,beforeOrigin,credentials,output} from './common.mjs'
const before=process.argv.includes('--before'),origin=before?beforeOrigin:lab.origin,folder=output+(before?'/before':'/after');mkdirSync(folder,{recursive:true})
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--disable-background-networking','--no-first-run']})
const results=[]
async function shot(page,name){await page.screenshot({path:folder+'/'+name+'.png',animations:'disabled'});results.push({name,metrics:await page.locator('.operations-metrics dd').allTextContents(),overflow:await page.evaluate(()=>globalThis.document.documentElement.scrollWidth>globalThis.innerWidth)})}
try{for(const width of [1440,768,390,320]){
 const page=await browser.newPage({ignoreHTTPSErrors:true,viewport:{width,height:900},locale:'es-EC',reducedMotion:'reduce'})
 try{
  await page.route('https://tile.openstreetmap.org/**',r=>r.abort());await page.goto(origin);const c=credentials().admin
  await page.getByLabel('Usuario',{exact:true}).fill(c.username);await page.getByLabel('Contraseña',{exact:true}).fill(c.password);await page.getByRole('button',{name:'Ingresar',exact:true}).click()
  await page.locator('.operations-recent-row').first().waitFor();await page.locator('.office-map-marker,.office-map-cluster').first().waitFor();await page.waitForFunction(()=>!globalThis.document.querySelector('.office-map-toolbar [role=status]')?.textContent.includes('Consultando'))
  await shot(page,'overview-'+width)
  if(width===1440||width===390){
   const history=width===1440?page.getByRole('button',{name:'Ir a Visitas e historial',exact:true}):page.getByRole('navigation',{name:'Navegación móvil'}).getByRole('button',{name:'Ir a Visitas',exact:true})
   await history.click();await shot(page,'history-'+width)
   const centered=page.waitForResponse(r=>{if(!r.url().includes('/rpc/commercial_office_map'))return false;const b=r.request().postDataJSON().bounds;return b.east-b.west<.1});await page.locator('.operations-recent-row').filter({hasText:'1 fotografía'}).first().getByRole('button',{name:'Ver en mapa',exact:true}).click();await centered;await page.locator('.office-detail-heading h2').waitFor();await page.locator('.office-marker-selected').first().waitFor();await page.waitForFunction(()=>{const marker=globalThis.document.querySelector('.office-marker-selected')?.getBoundingClientRect(),map=globalThis.document.querySelector('.office-national-map')?.getBoundingClientRect();return marker&&map&&marker.right>map.left&&marker.left<map.right&&marker.bottom>map.top&&marker.top<map.bottom});await shot(page,'selection-'+width)
   const photo=page.locator('.operations-selected-visit').getByRole('button',{name:'Ver fotografía privada 1',exact:true})
   if(await photo.count()){await photo.click();await page.waitForFunction(()=>globalThis.document.querySelector('.operations-selected-visit img')?.naturalWidth>0);await page.locator('.operations-selected-visit img').scrollIntoViewIfNeeded();await shot(page,'photo-'+width)}
   await page.getByRole('button',{name:'Volver a visitas',exact:true}).click()
   if(width===1440)await page.getByRole('button',{name:'Ir a Indicadores',exact:true}).click();else{await page.getByRole('button',{name:'Abrir menú de cuenta',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Ir a Indicadores',exact:true}).click()}await page.locator('.office-dashboard').waitFor();await shot(page,'dashboard-'+width)
   await page.locator('.office-filters>summary').click();await page.locator('.operations-tools').scrollIntoViewIfNeeded();await shot(page,'filters-'+width)
  }
 }finally{await page.close()}
}writeFileSync(folder+'/metadata.json',JSON.stringify({origin,results,tiles:'blocked deliberately; real local Natural Earth reference geometry',devices:'emulated',cloud:false},null,2)+'\n');console.log(JSON.stringify(results))}finally{await browser.close()}
