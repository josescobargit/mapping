import { mkdirSync } from 'node:fs'
import { lab, login, runtime } from './common.mjs'
import { Browser } from '/Users/joseescobar/.codex/skills/design-taste-frontend/scripts/lib/cdp.mjs'
const client = await login('admin'), session = (await client.auth.getSession()).data.session
if (!session) throw Error('Se requiere sesión real de la cuenta ficticia de administración.')
mkdirSync(runtime + '/inspector-profiles', { recursive: true, mode: 0o700 })
process.env.TASTE_SKILL_TMP = runtime + '/inspector-profiles'
const launch = Browser.launch
Browser.launch = async function (...args) {
  const browser = await launch.apply(this, args), newPage = browser.newPage.bind(browser)
  browser.newPage = async options => {
    const page = await newPage(options)
    await page.send('Network.enable')
    await page.send('Network.setBlockedURLs', { urls: ['https://tile.openstreetmap.org/*'] })
    // Private session, obtained from real GoTrue. No auth bypass or public route.
    // The skill's probe, measurements and verdict logic are used unchanged.
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `if(location.origin===${JSON.stringify(lab.origin)}){sessionStorage.setItem('mapeo.auth.local',${JSON.stringify(JSON.stringify(session))});sessionStorage.setItem('mapeo.lastActivity',String(Date.now()));}` })
    return page
  }
  return browser
}
const extra = process.argv.slice(2)
process.argv = [process.argv[0], '/Users/joseescobar/.codex/skills/design-taste-frontend/scripts/inspect.mjs', lab.origin+'/#/admin/comercial', '--app','--allow','broken-image', '--out', runtime + '/taste-inspect', '--widths', '1440,768,390', ...extra]
await import('/Users/joseescobar/.codex/skills/design-taste-frontend/scripts/inspect.mjs')
