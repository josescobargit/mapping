import {openPreviewWindow} from './preview-window.mjs'
import {lab,credentials,runtime} from './common.mjs'
import {writeFileSync} from 'node:fs'
const {browser,page}=await openPreviewWindow()
await page.goto(lab.origin);const c=credentials().fieldA;await page.getByLabel('Usuario',{exact:true}).fill(c.username);await page.getByLabel('Contraseña',{exact:true}).fill(c.password);await page.getByRole('button',{name:'Ingresar',exact:true}).click();await page.getByRole('heading',{name:'¿Qué farmacia visitas?',exact:true}).waitFor();const session=await page.context().newCDPSession(page),native=await session.send('Browser.getWindowForTarget');await session.send('Browser.setWindowBounds',{windowId:native.windowId,bounds:{width:500,height:900}});writeFileSync(runtime+'/browser.pid',String(process.pid),{mode:0o600});console.log('Vista previa abierta en Chrome con impulsador ficticio: '+lab.origin)
await new Promise(resolve=>{browser.on('disconnected',resolve);process.on('SIGTERM',async()=>{await browser.close();resolve()})})
