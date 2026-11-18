import {expect,type Page} from '@playwright/test'
import {mkdirSync} from 'node:fs'
import {cloud,runtime,credentials,fixtures,login,rpc} from './common.mjs'
export {cloud,runtime,credentials,fixtures,login,rpc}
export const evidence=runtime+'/evidence';mkdirSync(evidence,{recursive:true,mode:0o700})
export async function enter(page:Page,role='admin'){
 const c=credentials()[role];await page.goto(cloud.app_origin);await page.getByLabel('Usuario',{exact:true}).fill(c.username);await page.getByLabel('Contraseña',{exact:true}).fill(c.password);await page.getByRole('button',{name:'Ingresar',exact:true}).click();await expect(page.getByRole('heading',{name:role.startsWith('field')||role==='ui'?'¿Qué farmacia visitas?':'Cobertura comercial',exact:true})).toBeVisible()
}
export async function shot(page:Page,name:string){await expect(page.getByText('Consultando cuentas…',{exact:true})).toHaveCount(0);await expect(page.getByText('Consultando catálogo…',{exact:true})).toHaveCount(0);await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo(0,0)});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:evidence+'/'+name+'.png',fullPage:true,animations:'disabled'})}
export async function selectSeed(page:Page){const seed=fixtures().seed_pharmacy;await page.getByLabel('Nombre de la farmacia',{exact:true}).fill(seed.name);await page.getByRole('button',{name:'Buscar',exact:true}).click();await page.getByRole('button',{name:new RegExp(seed.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))}).click()}
export async function gps(page:Page,low=false){await page.getByRole('button',{name:'Obtener ubicación',exact:true}).click();await page.getByRole('checkbox',{name:low?'Confirmo usar esta lectura con precisión mayor de 50 m':'Confirmo usar esta ubicación para la visita',exact:true}).check();await page.getByRole('button',{name:'Continuar',exact:true}).click()}
export async function activity(page:Page){await page.getByRole('button',{name:'Continuar',exact:true}).click();await page.getByRole('checkbox',{name:'ENSAYO NUBE · Demostración ficticia',exact:true}).check()}
export async function queue(page:Page,name:string){await page.getByRole('button',{name:/^Mis visitas/}).click();const row=page.locator('.commercial-queue-row').filter({hasText:name}).first();await expect(row).toBeVisible();const id=(await row.locator('small').innerText()).trim().split(' ').at(-1)!;expect(id).toMatch(/^[0-9a-f-]{36}$/);return{row,id}}
