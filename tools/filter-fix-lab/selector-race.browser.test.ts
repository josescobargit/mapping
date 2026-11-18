import {test,expect} from '@playwright/test'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {lab,repo} from './common.mjs'
test('una página de opciones fuera de orden no sobrescribe el contexto nuevo',async({page})=>{
 const folder=resolve(repo,'.local/selector-harness')
 await page.route('**/__selector-test/**',route=>{const suffix=new URL(route.request().url()).pathname.slice('/__selector-test/'.length)||'index.html',file=resolve(folder,suffix);if(!file.startsWith(folder+'/'))throw Error('Invalid harness path');return route.fulfill({contentType:file.endsWith('.js')?'application/javascript':'text/html',body:readFileSync(file)})})
 await page.goto(lab.origin+'/__selector-test/');await page.getByRole('button',{name:'Sabor Todos',exact:true}).click();await expect(page.getByRole('option',{name:'A',exact:true})).toBeVisible();await page.getByRole('button',{name:'Cargar más opciones',exact:true}).click();await page.getByRole('button',{name:'Cambiar contexto',exact:true}).click();await expect(page.getByRole('option',{name:'B',exact:true})).toBeVisible();await page.getByRole('button',{name:'Responder página anterior',exact:true}).click();await expect(page.getByRole('option',{name:'B',exact:true})).toBeVisible();await expect(page.getByRole('option',{name:'Anterior fuera de orden',exact:true})).toHaveCount(0)
})
