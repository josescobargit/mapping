import {openPreviewWindow} from './preview-window.mjs'
import {lab,credentials,runtime} from './common.mjs'
import {writeFileSync} from 'node:fs'
const {browser,page}=await openPreviewWindow()
await page.goto(lab.origin);const c=credentials().admin;await page.getByLabel('Usuario',{exact:true}).fill(c.username);await page.getByLabel('Contraseña',{exact:true}).fill(c.password);await page.getByRole('button',{name:'Ingresar',exact:true}).click();await page.getByRole('heading',{name:'Centro de operaciones',exact:true}).waitFor();writeFileSync(runtime+'/browser.pid',String(process.pid),{mode:0o600});console.log('Vista previa abierta en Chrome con administración ficticia: '+lab.origin)
await new Promise(resolve=>{browser.on('disconnected',resolve);process.on('SIGTERM',async()=>{await browser.close();resolve()})})
