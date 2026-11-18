import {test,expect,type Page} from '@playwright/test'
import {lab,credentials} from './common.mjs'
const product='ENSAYO · Producto A',variant='Sabor naranja de prueba'
async function enter(page:Page){await page.route('https://tile.openstreetmap.org/**',r=>r.abort());await page.goto(lab.origin);const c=credentials().admin;await page.getByLabel('Usuario',{exact:true}).fill(c.username);await page.getByLabel('Contraseña',{exact:true}).fill(c.password);await page.getByRole('button',{name:'Ingresar',exact:true}).click();await page.locator('.office-map-marker,.office-map-cluster').first().waitFor()}
async function choose(page:Page,label:string,value:string){const section=page.getByRole('region',{name:'Filtros rápidos',exact:true});await section.getByRole('button',{name:new RegExp('^'+label+' ')}).click();await section.getByRole('option',{name:value,exact:true}).click()}
async function exact(page:Page){await choose(page,'Producto',product);await choose(page,'Sabor',variant);await expect(page.getByLabel('Disponibilidad rápida',{exact:true})).toBeEnabled();await expect(page.getByLabel('Leyenda de disponibilidad')).toBeVisible();await page.waitForLoadState('networkidle');await page.waitForTimeout(250);await page.waitForLoadState('networkidle');await expect(page.locator('.office-map-count-long')).not.toContainText('Consultando')}
test('producto amplio permanece neutral; variante exacta colorea automáticamente y solo agotados conserva la variante',async({page})=>{
 await enter(page);await expect(page.locator('.office-cluster-colored')).toHaveCount(0);await expect(page.getByLabel('Disponibilidad rápida',{exact:true})).toBeDisabled()
 await choose(page,'Producto',product);await expect(page.locator('.quick-product-context')).toContainText('Hay varias variantes');await expect(page.locator('.office-cluster-colored')).toHaveCount(0);await expect(page.getByLabel('Disponibilidad rápida',{exact:true})).toBeDisabled()
 await choose(page,'Sabor',variant);await expect(page.getByLabel('Disponibilidad rápida',{exact:true})).toBeEnabled();await expect(page.getByLabel('Leyenda de disponibilidad')).toContainText('Presentación ficticia');await expect(page.locator('.office-cluster-colored').first()).toBeVisible()
 const sent=page.waitForRequest(r=>r.url().endsWith('/rpc/commercial_office_map')&&r.postDataJSON().filters.availability==='agotado');await page.getByLabel('Disponibilidad rápida',{exact:true}).selectOption('agotado');expect((await sent).postDataJSON().filters).toMatchObject({product,variant,availability:'agotado'});await expect(page.locator('.office-map-count-long')).not.toContainText('Consultando')
 await expect(page.locator('.office-pin-disponible')).toHaveCount(0);await expect(page.locator('.office-ring-disponible')).toHaveCount(0)
 await page.locator('.operations-reset').click();await expect(page.locator('.office-cluster-colored')).toHaveCount(0);await expect(page.getByLabel('Disponibilidad rápida',{exact:true})).toBeDisabled()
})
test('composición 20/15/5/10 es un anillo proporcional con contador 50, accesible sin abrir fichas',async({page})=>{
 await page.route('**/rpc/commercial_office_map',route=>route.fulfill({contentType:'application/json',body:JSON.stringify({total:50,effective_zoom:5,features:[{key:'composition',id:null,name:null,count:50,latitude:-1.5,longitude:-79,status:'cluster',verified_at:null,verified_product:null,states:{disponible:20,agotado:15,no_comercializa:5,sin_informacion:10},bounds:{west:-79.01,east:-78.99,south:-1.51,north:-1.49}}]})}))
 await enter(page);await exact(page)
 const cluster=page.locator('.office-map-cluster');await expect(cluster).toHaveAttribute('aria-label',/Disponible: 20; Agotado: 15; No comercializa: 5; Sin información: 10/);await expect(cluster.locator('.office-cluster-count')).toHaveText('50')
 for(const [state,length,start] of [['disponible',40,0],['agotado',30,40],['no_comercializa',10,70],['sin_informacion',20,80]] as const){await expect(cluster.locator('[data-state="'+state+'"]')).toHaveAttribute('stroke-dasharray',`${length} ${100-length}`);await expect(cluster.locator('[data-state="'+state+'"]')).toHaveAttribute('stroke-dashoffset',String(-start))}
 await cluster.focus();await page.keyboard.press('Enter');await expect(page.getByRole('heading',{name:'50 farmacias únicas',exact:true})).toBeVisible()
})
test('una página de catálogo con dos coincidencias totales no se confunde con una variante única; errores conservan neutralidad',async({page})=>{
 let fail=false
 await page.route('**/rest/v1/commercial_products?**',route=>fail?route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'ENSAYO no disponible'})}):route.fulfill({contentType:'application/json',headers:{'content-range':'0-0/2'},body:JSON.stringify([{name:product,variant,presentation:'370 ml'}])}))
 await enter(page);await choose(page,'Producto',product);await choose(page,'Sabor',variant);await expect(page.locator('.quick-product-context')).toContainText('varias variantes o presentaciones');await expect(page.getByLabel('Disponibilidad rápida',{exact:true})).toBeDisabled();await expect(page.locator('.office-cluster-colored')).toHaveCount(0)
 fail=true;await page.getByRole('button',{name:'Actualizar datos',exact:true}).click();await expect(page.locator('.quick-product-context')).toContainText('No se pudo verificar');await expect(page.locator('.office-cluster-colored')).toHaveCount(0)
 await page.unroute('**/rest/v1/commercial_products?**');await page.getByRole('button',{name:'Actualizar datos',exact:true}).click();await expect(page.getByLabel('Disponibilidad rápida',{exact:true})).toBeEnabled()
})
test('colores y áreas táctiles se conservan en 320, 390, 768 y 1440 sin solapamiento de objetivos',async({page})=>{
 await enter(page);await exact(page)
 for(const width of [320,390,768,1440]){const resized=page.waitForResponse(r=>r.url().endsWith('/rpc/commercial_office_map'));await page.setViewportSize({width,height:844});await resized;const region=page.getByRole('combobox',{name:'Región del mapa',exact:true});if(await region.isVisible())await region.selectOption('ecuador');else await page.getByRole('button',{name:'Todo Ecuador',exact:true}).click();await expect(page.locator('.office-map-marker,.office-map-cluster').first()).toBeVisible();await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  const boxes=await page.locator('.office-map-marker,.office-map-cluster').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height}}));expect(boxes.every(b=>b.w>=44&&b.h>=44)).toBe(true)
  for(let i=0;i<boxes.length;i++)for(let j=0;j<i;j++){const a=boxes[i]!,b=boxes[j]!;expect(Math.abs(a.x-b.x)>=(a.w+b.w)/2-1||Math.abs(a.y-b.y)>=(a.h+b.h)/2-1).toBe(true)}
 }
})
