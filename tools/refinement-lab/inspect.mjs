import {lab,login,runtime,output} from './common.mjs'
import {Browser} from '/Users/joseescobar/.codex/skills/design-taste-frontend/scripts/lib/cdp.mjs'
const client=await login('admin'),session=(await client.auth.getSession()).data.session
if(!session)throw Error('Sesión real de ensayo requerida')
process.env.TASTE_SKILL_TMP=runtime
const launch=Browser.launch
Browser.launch=async function(options={}){
 const browser=await launch.call(this,{...options,extraArgs:[...(options.extraArgs??[]),'--ignore-certificate-errors']})
 const newPage=browser.newPage.bind(browser)
 browser.newPage=async options=>{const page=await newPage(options);await page.send('Network.enable');await page.send('Network.setBlockedURLs',{urls:['https://tile.openstreetmap.org/*']});await page.send('Page.addScriptToEvaluateOnNewDocument',{source:`if(location.origin===${JSON.stringify(lab.origin)}){sessionStorage.setItem('mapeo.auth.local',${JSON.stringify(JSON.stringify(session))});sessionStorage.setItem('mapeo.lastActivity',String(Date.now()))}`});return page};return browser
}
process.argv=[process.argv[0],'/Users/joseescobar/.codex/skills/design-taste-frontend/scripts/inspect.mjs',lab.origin+'/#/admin/comercial','--app','--allow','broken-image','--out',output+'/inspector','--widths','1440,768,390']
await import('/Users/joseescobar/.codex/skills/design-taste-frontend/scripts/inspect.mjs')
