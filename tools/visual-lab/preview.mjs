import {chromium} from '@playwright/test'
import {writeFileSync} from 'node:fs'
import {lab,runtime} from './common.mjs'
import {credentials} from './vault.mjs'
const browser=await chromium.launch({headless:false,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--no-first-run','--no-default-browser-check','--disable-background-networking']})
const page=await browser.newPage({viewport:{width:1440,height:900},locale:'es-EC',reducedMotion:'reduce'})
const c=credentials().admin;await page.goto(lab.origin);await page.getByLabel('Usuario',{exact:true}).fill(c.username);await page.getByLabel('Contraseña',{exact:true}).fill(c.password);await page.getByRole('button',{name:'Ingresar',exact:true}).click();await page.getByRole('heading',{name:'Centro de operaciones',exact:true}).waitFor();writeFileSync(runtime+'/preview.pid',String(process.pid),{mode:0o600});console.log('Vista previa abierta en Chrome con cuenta ficticia de administración. '+lab.origin)
await new Promise(resolve=>{browser.on('disconnected',resolve);process.on('SIGTERM',async()=>{await browser.close();resolve()})})
