import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { evidenceRoot, fixtures as accounts, lab, login, rpc, runtime } from './common.mjs'
import { credentials } from './vault.mjs'
import type { Overview } from '../../src/features/commercial-office/types'
const fixture = JSON.parse(readFileSync(runtime + '/office-fixtures.json', 'utf8')), evidence = evidenceRoot()
let pageErrors: string[] = []
test.beforeEach(async ({ page }) => {
  pageErrors = []; page.on('pageerror', error => pageErrors.push(error.message))
  // OSM explicitly disallows headless bots panning/zooming to fetch tiles.
  // Exercise Leaflet with the independently licensed local reference geometry.
  await page.route('https://tile.openstreetmap.org/**', route => route.abort('blockedbyclient'))
})
test.afterEach(() => expect(pageErrors).toEqual([]))
async function enter(page: Page, role = 'admin') {
  const account = credentials()[role]
  await page.goto(lab.origin)
  await page.getByLabel('Usuario', { exact: true }).fill(account.username)
  await page.getByLabel('Contraseña', { exact: true }).fill(account.password)
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await expect(page.getByRole('heading', { name: role.startsWith('field') ? '¿Qué farmacia visitas?' : 'Cobertura comercial', exact: true })).toBeVisible()
  if (!role.startsWith('field')) await expect(page.locator('.office-value-loading')).toHaveCount(0)
}
async function mapReady(page: Page) {
  await expect(page.locator('.office-map-toolbar').getByRole('status')).toContainText('farmacias en esta vista')
  await expect(page.locator('.office-map-foot')).toContainText('contorno de referencia local')
}
async function filters(page: Page) {
  const panel = page.locator('details.office-filters')
  if (await panel.getAttribute('open') === null) await panel.locator('summary').click()
}
async function choice(page: Page, label: string, option: string) {
  await page.getByRole('button', { name: new RegExp('^' + label + '\\b') }).click()
  await page.locator('.office-select-popup:visible').getByRole('option', { name: option, exact: true }).click()
}
async function metric(page: Page, label: string, value: number) {
  await expect(page.locator('.office-metrics > div').filter({ has: page.locator('dt', { hasText: label }) }).locator('dd')).toHaveText(new Intl.NumberFormat('es-EC').format(value))
}
async function save(page: Page, name: string) {
  await page.evaluate(async () => { await document.fonts.ready; window.scrollTo(0, 0) })
  await page.waitForTimeout(250)
  await expect(page.locator('.office-shell, .auth-shell, .pilot-shell')).toHaveCount(1)
  await page.screenshot({ path: evidence + '/' + name + '.png', fullPage: true, animations: 'disabled' })
}
async function overflow(page: Page) { expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true) }

test('administrador: mapa nacional, agrupaciones, Galápagos y listado paginado sin duplicar farmacias', async ({ page }) => {
  const client = await login('admin'), expected = await rpc(client, 'commercial_office_overview', { filters: {} }) as Overview
  const mapRequests: { zoom: number }[] = []
  page.on('request', request => { if (request.url().endsWith('/rpc/commercial_office_map')) mapRequests.push(request.postDataJSON()) })
  await enter(page); await mapReady(page)
  await metric(page, 'Farmacias únicas', expected.pharmacies); await metric(page, 'Visitas del período', expected.visits)
  await expect(page.locator('.office-map-neutral')).toBeVisible()
  await expect(page.locator('.office-map-marker .office-point-disponible')).toHaveCount(0)
  await expect(page.locator('.leaflet-control-attribution').getByRole('link', { name: 'OpenStreetMap contributors' })).toBeVisible()
  await overflow(page); await save(page, 'office-desktop-map')
  const before = mapRequests.at(-1)!.zoom
  await page.locator('.office-map-cluster').first().click()
  await expect.poll(() => mapRequests.at(-1)!.zoom).toBeGreaterThan(before)
  await page.getByRole('button', { name: 'Galápagos', exact: true }).click()
  await page.getByRole('button', { name: 'Abrir farmacia ENSAYO · Farmacia Puerto Ayora', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'ENSAYO · Farmacia Puerto Ayora', exact: true })).toBeVisible()
  await expect(page.locator('.leaflet-control-scale-line').first()).toHaveCSS('text-shadow', 'none')
  await page.getByRole('heading', { name: 'Cobertura comercial', exact: true }).hover()
  await page.getByRole('button', { name: 'Abrir farmacia ENSAYO · Farmacia Puerto Ayora', exact: true }).hover()
  await expect.poll(() => page.locator('.leaflet-tooltip:visible').evaluate(el => el.getBoundingClientRect().width)).toBeGreaterThan(120)
  await save(page, 'office-galapagos-detail')
  await page.getByRole('button', { name: 'Volver a farmacias', exact: true }).click()
  await page.setViewportSize({ width: 390, height: 900 }); await page.reload(); await mapReady(page)
  await page.getByRole('button', { name: 'Galápagos', exact: true }).click()
  await page.getByRole('button', { name: 'Abrir farmacia ENSAYO · Farmacia Puerto Ayora', exact: true }).hover()
  const tooltip = page.locator('.leaflet-tooltip:visible')
  await expect(tooltip).toBeVisible()
  const bounds = await tooltip.evaluate(el => { const r = el.getBoundingClientRect(); const m = document.querySelector('.office-national-map')!.getBoundingClientRect(); return { width: r.width, inside: r.left >= m.left && r.right <= m.right } })
  expect(bounds.width).toBeGreaterThan(120); expect(bounds.inside).toBe(true)
  // Preserve the hovered viewport: scrolling to document top can dismiss it.
  await page.screenshot({ path: evidence + '/office-mobile-tooltip.png', animations: 'disabled' })
  await page.setViewportSize({ width: 1440, height: 900 }); await page.reload(); await mapReady(page)
  while (await page.getByRole('button', { name: 'Cargar más farmacias', exact: true }).isVisible()) {
    const before = await page.locator('.office-pharmacy-row').count()
    await page.getByRole('button', { name: 'Cargar más farmacias', exact: true }).click()
    await expect.poll(() => page.locator('.office-pharmacy-row').count()).toBeGreaterThan(before)
  }
  await expect(page.locator('.office-pharmacy-row')).toHaveCount(expected.pharmacies)
  const names = await page.locator('.office-pharmacy-row > strong').allTextContents()
  expect(names.filter(name => name === 'ENSAYO · Farmacia La Alameda')).toHaveLength(1)
})

test('filtros combinados conservan estado previo; detalle muestra sabores, 27 visitas y foto privada real', async ({ page }) => {
  await enter(page); await filters(page)
  await choice(page, 'Provincia', 'Pichincha'); await choice(page, 'Ciudad', 'Quito')
  await choice(page, 'Cadena', 'ENSAYO · Cadena laboratorio')
  await choice(page, 'Impulsador', 'ENSAYO · Luis Mora')
  await choice(page, 'Producto', fixture.special.product_name); await choice(page, 'Sabor', fixture.special.variant)
  await page.getByLabel('Farmacia', { exact: true }).fill('La Alameda')
  await page.getByRole('combobox', { name: 'Disponibilidad', exact: true }).selectOption('agotado')
  await page.getByLabel('Desde', { exact: true }).fill('2026-11-08'); await page.getByLabel('Hasta', { exact: true }).fill('2026-11-08')
  await page.getByRole('button', { name: 'Aplicar filtros', exact: true }).click()
  await metric(page, 'Farmacias únicas', 1); await metric(page, 'Visitas del período', 1)
  await expect(page.locator('.office-pharmacy-row')).toHaveCount(1)
  await expect(page.locator('.office-pharmacy-row')).toContainText('Agotado')
  await expect(page.locator('.office-pharmacy-row')).toContainText('6 nov')
  await mapReady(page)
  await expect(page.locator('.office-map-marker .office-point-agotado')).toHaveCount(1)
  await save(page, 'office-filtered-state')
  await page.locator('.office-pharmacy-row').click()
  const detail = page.getByRole('region', { name: 'Detalle de farmacia' })
  await expect(detail.getByRole('heading', { name: 'ENSAYO · Farmacia La Alameda', exact: true })).toBeVisible()
  await expect(detail).toContainText('No comercializa')
  await expect(detail).toContainText('27 visitas')
  const visit = page.locator('.office-visit').filter({ has: page.locator(`code[title="${fixture.special.photo_visit}"]`) })
  await visit.locator('summary').click()
  await visit.getByRole('button', { name: 'Ver fotografía privada 1', exact: true }).click()
  await expect.poll(() => visit.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(240)
  await save(page, 'office-private-photo-desktop')
  await detail.getByRole('button', { name: 'Cargar más visitas', exact: true }).click()
  await expect(detail.locator('.office-visit')).toHaveCount(27)
  await expect(detail).toContainText('27 de 27 visitas')
})

test('dashboard: conteos reales, provincia/impulsador interactivos y resultado vacío explícito', async ({ page }) => {
  const client = await login('admin')
  const guayas = await rpc(client, 'commercial_office_overview', { filters: { province: 'Guayas' } }) as Overview
  const worker = await rpc(client, 'commercial_office_overview', { filters: { province: 'Guayas', actor: accounts().users.fieldA.id } }) as Overview
  await enter(page)
  await page.getByRole('button', { name: 'Indicadores', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Disponibilidad declarada', exact: true })).toBeVisible()
  await save(page, 'office-desktop-dashboard')
  await page.locator('.office-ranking').getByRole('button', { name: /^Guayas\b/ }).click()
  await metric(page, 'Farmacias únicas', guayas.pharmacies); await metric(page, 'Visitas del período', guayas.visits)
  await page.locator('.office-worker-ranking').getByRole('button', { name: /^ENSAYO · Ana Ríos/ }).click()
  await metric(page, 'Visitas del período', worker.visits)
  await filters(page); await choice(page, 'Producto', fixture.special.product_name); await choice(page, 'Sabor', fixture.special.variant)
  await page.getByRole('button', { name: 'Aplicar filtros', exact: true }).click()
  await page.getByRole('button', { name: /^No comercializa\s+0$/ }).click()
  await metric(page, 'Farmacias únicas', 0); await metric(page, 'Visitas del período', 0)
  await expect(page.getByText('No hay visitas en este período.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Mapa y farmacias', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'No hay coincidencias', exact: true })).toBeVisible()
  await mapReady(page)
  await save(page, 'office-empty-filters')
})

test('roles: campo no monta mapa ni consulta oficina; supervisor accede sin asignaciones territoriales', async ({ page }) => {
  const requests: string[] = []
  page.on('request', request => { if (request.url().includes('/rpc/commercial_office_')) requests.push(request.url()) })
  await enter(page, 'fieldA')
  await page.goto(lab.origin + '/#/admin/comercial')
  await expect(page.getByRole('heading', {name:'Acceso no autorizado',exact:true})).toBeVisible()
  await expect(page.locator('.leaflet-container')).toHaveCount(0)
  await page.goto(lab.origin + '/#/field/mapa')
  await expect(page.getByRole('heading', {name:'Acceso no autorizado',exact:true})).toBeVisible()
  expect(requests).toEqual([])
  await save(page, 'office-field-denied')
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click()
  await expect(page.getByLabel('Usuario', {exact:true})).toBeVisible()
  await enter(page, 'supervisor'); await mapReady(page)
  await expect(page.locator('.office-topbar')).toContainText('Supervisión')
  await filters(page); await choice(page, 'Provincia', 'Galápagos'); await page.getByRole('button', { name: 'Aplicar filtros', exact: true }).click()
  await metric(page, 'Farmacias únicas', 2)
})

test('fallo de red muestra recuperación y respuesta antigua no reemplaza los filtros nuevos', async ({ page }) => {
  await enter(page)
  await page.route('**/rpc/commercial_office_overview', route => route.fulfill({ status: 503, json: { message: 'ENSAYO · fallo de conexión' } }))
  await page.getByRole('button', { name: 'Actualizar datos', exact: true }).click()
  await expect(page.getByText('No se pudieron consultar los indicadores. Reintenta con los filtros actuales.', { exact: true })).toBeVisible()
  await mapReady(page)
  await save(page, 'office-query-error')
  await page.unroute('**/rpc/commercial_office_overview')
  await page.getByRole('button', { name: 'Reintentar indicadores', exact: true }).click()
  await expect(page.locator('.office-value-loading')).toHaveCount(0)
  await page.route('**/rpc/commercial_office_overview', async route => {
    const input = route.request().postDataJSON()
    if (input.filters.province !== 'Guayas') { await route.continue(); return }
    const response = await route.fetch()
    await new Promise(resolve => setTimeout(resolve, 800))
    try { await route.fulfill({ response }) } catch { /* Request intentionally aborted after a newer filter. */ }
  })
  await filters(page); await choice(page, 'Provincia', 'Guayas'); await page.getByRole('button', { name: 'Aplicar filtros', exact: true }).click()
  await filters(page); await choice(page, 'Provincia', 'Galápagos'); await page.getByRole('button', { name: 'Aplicar filtros', exact: true }).click()
  await metric(page, 'Farmacias únicas', 2)
  await page.waitForTimeout(900)
  await metric(page, 'Farmacias únicas', 2)
})

test('responsive: mapa, filtros y detalle conservan información a 320, 390 y 768 px', async ({ page }) => {
  await enter(page)
  await page.setViewportSize({ width: 320, height: 900 })
  await page.waitForTimeout(300); await mapReady(page)
  const shown = await page.locator('.office-map-toolbar').getByRole('status').innerText()
  expect(Number(shown.split(' ')[0])).toBeGreaterThan(5)
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 900 }); await page.reload()
    await expect(page.locator('.office-value-loading')).toHaveCount(0)
    await mapReady(page); await overflow(page)
    await save(page, 'office-' + (width === 390 ? 'mobile' : 'width-' + width) + '-map')
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await filters(page); await choice(page, 'Producto', fixture.special.product_name); await choice(page, 'Sabor', fixture.special.variant)
  await page.getByLabel('Farmacia', { exact: true }).fill('La Alameda')
  await overflow(page)
  await save(page, 'office-mobile-filters')
  await page.getByRole('button', { name: 'Aplicar filtros', exact: true }).click()
  await page.getByRole('button', { name: 'Ver listado', exact: true }).click()
  await page.locator('.office-pharmacy-row').click()
  await expect(page.getByRole('heading', { name: 'ENSAYO · Farmacia La Alameda', exact: true })).toBeVisible()
  await overflow(page); await save(page, 'office-mobile-detail')
  await page.getByRole('button', { name: 'Volver a farmacias', exact: true }).click()
  await expect(page.locator('.office-pharmacy-row')).toBeVisible()
})
