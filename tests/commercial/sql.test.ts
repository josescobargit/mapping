import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { gps, ids, pharmacy, submission } from './fixtures'
import type { Submission } from '../../src/features/commercial/types'

// Real PostgreSQL engine, actual RC2 and commercial migrations. Auth/Storage schema
// fixtures supply service-owned tables only; no GoTrue, HTTP, JWT signature or file upload is simulated as verified.
const db = new PGlite()
const root = new URL('../../', import.meta.url)
const actors = [ids.owner, ids.other, ids.supervisor, ids.admin]
let serial = 10
const newId = () => `70000000-0000-4000-8000-${String(++serial).padStart(12, '0')}`
async function actor(id: string) {
  await db.exec('RESET ROLE')
  const claims = { role: 'authenticated', sub: id, session_id: id.replace(/^5/, '6'), iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 }
  await db.query("SELECT set_config('request.jwt.claims',$1,false)", [JSON.stringify(claims)])
  await db.exec('SET ROLE authenticated')
}
async function rpc<T = string>(name: string, payload: unknown) {
  return (await db.query<{ value: T }>(`SELECT public.${name}($1::jsonb) AS value`, [JSON.stringify(payload)])).rows[0]!.value
}
async function count(table: string, where = 'true') {
  return Number((await db.query<{ count: number }>(`SELECT count(*) FROM ${table} WHERE ${where}`)).rows[0]!.count)
}
async function asPostgres() { await db.exec("RESET ROLE; SELECT set_config('request.jwt.claims','{}',false)") }
beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; CREATE ROLE supabase_storage_admin;
    CREATE SCHEMA auth; CREATE SCHEMA storage; CREATE SCHEMA extensions;
    CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,encrypted_password text DEFAULT '',raw_user_meta_data jsonb DEFAULT '{}'::jsonb,raw_app_meta_data jsonb DEFAULT '{}'::jsonb,deleted_at timestamptz,is_anonymous boolean DEFAULT false);
    CREATE TABLE auth.sessions(id uuid PRIMARY KEY,user_id uuid REFERENCES auth.users,not_after timestamptz,created_at timestamptz DEFAULT now());
    CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text REFERENCES storage.buckets,name text,metadata jsonb,UNIQUE(bucket_id,name));
    ALTER SCHEMA storage OWNER TO supabase_storage_admin;
    ALTER TABLE storage.objects OWNER TO supabase_storage_admin;
    ALTER TABLE storage.buckets OWNER TO supabase_storage_admin;
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    GRANT USAGE ON SCHEMA public,storage TO authenticated;
    GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO authenticated;
  `)
  for (const folder of ['supabase/migrations/', 'supabase/storage/']) {
    if(folder==='supabase/storage/') await db.exec('SET ROLE supabase_storage_admin')
    for (const name of readdirSync(new URL(folder, root)).filter(n => n.endsWith('.sql')).sort()) {
      try { await db.exec(readFileSync(new URL(folder + name, root), 'utf8')) }
      catch (e) { throw Error(`Falló migración real ${name}: ${e instanceof Error ? e.message : String(e)}`) }
    }
  }
  await db.exec('RESET ROLE')
  for (const [index, id] of actors.entries()) {
    await db.query('INSERT INTO auth.users(id,email) VALUES($1,$2)', [id, `sql-fixture-${index}@example.invalid`])
    await db.query('UPDATE private.user_access SET active=true,role_code=$2,scope_mode=$3 WHERE user_id=$1', [id, index === 3 ? 'admin' : index === 2 ? 'supervisor' : 'field', index === 3 ? 'global' : 'zones'])
    await db.query('INSERT INTO auth.sessions(id,user_id) VALUES($1,$2)', [id.replace(/^5/, '6'), id])
  }
  // RC2 intentionally invalidates tokens at the instant a role changes; use a later integer JWT iat.
  await new Promise(resolve => setTimeout(resolve, 1100))
  for (const id of actors) { await actor(id); await db.exec('SELECT public.start_session()') }
  await actor(ids.admin)
  for (const [kind, id, item] of [
    ['products', ids.product, { name: 'Producto ficticio', variant: 'Variante de prueba', presentation: '', active: true }],
    ['products', ids.product2, { name: 'Producto ficticio 2', variant: '', presentation: '', active: true }],
    ['activities', ids.activity, { name: 'Actividad ficticia', active: true }],
    ['categories', ids.category, { name: 'Categoría ficticia', active: true }],
  ] as const) await db.query('SELECT public.commercial_save_catalogue($1,$2,$3::jsonb)', [kind, id, JSON.stringify(item)])
}, 30000)
afterAll(async () => { await db.close() })

describe('SQL real · Fase 1 comercial sobre RC2 (Auth/Storage con tablas de laboratorio)', () => {
  it('catálogo configurado solo por admin; no requiere zonas para campo', async () => {
    await actor(ids.owner)
    const result = await db.query<{ value: { products: unknown[] } }>('SELECT public.commercial_catalogue() AS value')
    expect(result.rows[0]!.value.products).toHaveLength(2)
    await expect(db.query('SELECT public.commercial_save_catalogue($1,NULL,$2)', ['activities', { name: 'No permitido', active: true }])).rejects.toMatchObject({ code: '42501' })
  })
  it('sin GPS revierte toda la transacción, incluida farmacia nueva', async () => {
    await actor(ids.owner)
    await expect(rpc('commercial_submit_visit', submission({ gps: null as never }))).rejects.toMatchObject({ code: '22023' })
    await asPostgres(); expect(await count('public.commercial_pharmacies')).toBe(0)
  })
  it('GPS sin confirmar y producto/actividad ausentes son rechazados por servidor', async () => {
    await actor(ids.owner)
    await expect(rpc('commercial_submit_visit', submission({ gps: { ...gps(51), confirmed_at: null } }))).rejects.toMatchObject({ code: '22023' })
    await expect(rpc('commercial_submit_visit', submission({ reviews: [] }))).rejects.toMatchObject({ code: '22023' })
  })
  it('50 m guarda visita; separa tiempos y entrega acuse estable', async () => {
    await actor(ids.owner)
    expect(await rpc('commercial_submit_visit', submission())).toBe(ids.visit)
    const visit = (await db.query<{ accuracy: number; recorded_at: Date; received_at: Date }>('SELECT * FROM public.commercial_visits')).rows[0]!
    expect(visit.accuracy).toBe(50); expect(visit.recorded_at).not.toEqual(visit.received_at)
    expect(await rpc('commercial_submit_visit', submission())).toBe(ids.visit)
    expect(await count('public.commercial_visits')).toBe(1)
  })
  it('misma clave con otro contenido o con otra identidad no se acepta', async () => {
    await actor(ids.owner)
    await expect(rpc('commercial_submit_visit', submission({ observation: { category_id: ids.category, comment: 'Cambio' } }))).rejects.toMatchObject({ code: '23505' })
    await actor(ids.other)
    await expect(rpc('commercial_submit_visit', submission())).rejects.toMatchObject({ code: '42501' })
  })
  it('51 m confirmado permite otra visita el mismo día y no mueve el GPS maestro', async () => {
    await actor(ids.owner)
    const value = submission({ visit_id: newId(), new_pharmacy: null, gps: { ...gps(51), latitude: -2, longitude: -79 }, reviews: [], activity_ids: [ids.activity] })
    expect(await rpc('commercial_submit_visit', value)).toBe(value.visit_id)
    expect(await count('public.commercial_visits')).toBe(2)
    await actor(ids.supervisor)
    const master = (await db.query<{ latitude: number; longitude: number }>('SELECT latitude,longitude FROM public.commercial_pharmacies')).rows[0]!
    expect(master).toEqual({ latitude: gps().latitude, longitude: gps().longitude })
  })
  it('farmacias cercanas e incluso de igual nombre permanecen independientes; sin GPS no tienen marcador', async () => {
    await actor(ids.owner)
    const near = { ...pharmacy('10000000-0000-4000-8000-000000000002'), initial_location: { ...gps(), latitude: gps().latitude + 0.000001 } }
    const unlocated = { ...pharmacy('10000000-0000-4000-8000-000000000003'), initial_location: null }
    expect(await rpc('commercial_create_pharmacy', near)).toBe(near.id)
    expect(await rpc('commercial_create_pharmacy', unlocated)).toBe(unlocated.id)
    expect(await rpc('commercial_create_pharmacy', unlocated)).toBe(unlocated.id)
    const result = (await db.query<{ value: Record<string, unknown>[] }>("SELECT public.commercial_search_pharmacies('Farmacia',0) AS value")).rows[0]!.value
    expect(result).toHaveLength(3)
    expect(result[0]).toHaveProperty('city'); expect(result[0]).toHaveProperty('address'); expect(result[0]).not.toHaveProperty('latitude')
    expect(await count('public.commercial_pharmacies')).toBe(0)
    await actor(ids.supervisor)
    expect(await count('public.commercial_pharmacies', 'latitude IS NULL')).toBe(1)
  })
  it('productos no inspeccionados no generan filas; propuesta no altera catálogo', async () => {
    await actor(ids.owner)
    const value: Submission = submission({ visit_id: newId(), new_pharmacy: null, reviews: [{ product_id: null, proposal: { name: 'Nuevo de prueba', variant: 'Otro sabor', presentation: '' }, availability: 'agotado' }] })
    await rpc('commercial_submit_visit', value)
    expect(await count('public.commercial_reviews', `product_id='${ids.product2}'`)).toBe(0)
    expect(await count('public.commercial_products')).toBe(2)
    expect(await count('public.commercial_reviews', 'product_id IS NULL')).toBe(1)
  })
  it('campo no lee visitas/productos/fotos de colegas aunque conozca sus IDs', async () => {
    await actor(ids.other)
    expect(await count('public.commercial_visits')).toBe(0)
    expect(await count('public.commercial_reviews')).toBe(0)
    expect(await count('public.commercial_photos')).toBe(0)
    const history = (await db.query<{ value: unknown[] }>('SELECT public.commercial_own_history(0) AS value')).rows[0]!.value
    expect(history).toEqual([])
    await expect(db.query('SELECT public.commercial_visit_acknowledged($1)', [ids.visit])).rejects.toMatchObject({ code: '42501' })
    await expect(db.query('SELECT private.c20_create_pharmacy($1)', [pharmacy()])).rejects.toMatchObject({ code: '42501' })
  })
  it('supervisor tiene lectura nacional comercial sin zonas; campo no edita visita ni maestro', async () => {
    await actor(ids.supervisor)
    expect(await count('public.commercial_pharmacies')).toBe(3)
    expect(await count('public.commercial_visits')).toBe(3)
    await actor(ids.owner)
    await expect(db.exec("UPDATE public.commercial_pharmacies SET latitude=0")).rejects.toMatchObject({ code: '42501' })
    await expect(db.exec("UPDATE public.commercial_visits SET observation_comment='No permitido'")).rejects.toMatchObject({ code: '42501' })
  })
  it('fotografía privada: solo autor inserta en reserva; otro usuario no lee ni firma; acuse espera metadata validada', async () => {
    await actor(ids.owner)
    const value = submission({ visit_id: newId(), new_pharmacy: null, photos: [{ id: ids.photo, mime: 'image/png', bytes: 30, sha256: 'a'.repeat(64) }] })
    await rpc('commercial_submit_visit', value)
    const path = `${ids.owner}/${value.visit_id}/${ids.photo}.png`
    expect((await db.query<{ value: boolean }>('SELECT public.commercial_visit_acknowledged($1) AS value', [value.visit_id])).rows[0]!.value).toBe(false)
    await actor(ids.other)
    await expect(db.query('INSERT INTO storage.objects(bucket_id,name,metadata) VALUES($1,$2,$3)', ['mapeo-commercial', path, { size: 30, mimetype: 'image/png' }])).rejects.toMatchObject({ code: '42501' })
    await expect(db.query('SELECT public.commercial_photo_path($1)', [ids.photo])).rejects.toMatchObject({ code: '42501' })
    await actor(ids.owner)
    await db.query('INSERT INTO storage.objects(bucket_id,name,metadata) VALUES($1,$2,$3)', ['mapeo-commercial', path, { size: 30, mimetype: 'image/png' }])
    await db.query('SELECT public.commercial_finish_photo($1)', [ids.photo])
    expect((await db.query<{ value: boolean }>('SELECT public.commercial_visit_acknowledged($1) AS value', [value.visit_id])).rows[0]!.value).toBe(true)
    await actor(ids.other); expect(await count('storage.objects')).toBe(0)
    await actor(ids.supervisor); expect(await count('storage.objects')).toBe(1)
    await asPostgres()
    expect((await db.query<{ public: boolean }>("SELECT public FROM storage.buckets WHERE id='mapeo-commercial'")).rows[0]!.public).toBe(false)
  })
  it('etiquetas históricas sobreviven al cambio de catálogo y la auditoría permanece privada', async () => {
    await actor(ids.admin)
    await db.query('SELECT public.commercial_save_catalogue($1,$2,$3)', ['products', ids.product, { name: 'Renombrado', variant: '', presentation: '', active: false }])
    await actor(ids.owner)
    expect(await rpc('commercial_submit_visit', submission())).toBe(ids.visit)
    const history = (await db.query<{ value: { commercial_reviews: { product_label: string }[] }[] }>('SELECT public.commercial_own_history(0) AS value')).rows[0]!.value
    expect(history.flatMap(v => v.commercial_reviews).some(r => r.product_label.includes('Producto ficticio'))).toBe(true)
    await expect(db.exec('SELECT * FROM private.commercial_audit')).rejects.toMatchObject({ code: '42501' })
    await asPostgres(); expect(await count('private.commercial_audit')).toBeGreaterThan(5)
    expect(await count('public.stores')).toBe(0)
  })
  it('dos actividades completan visita y una ficha sin ubicación conserva su maestro vacío', async () => {
    const secondActivity = '30000000-0000-4000-8000-000000000002'
    await actor(ids.admin)
    await db.query('SELECT public.commercial_save_catalogue($1,$2,$3)', ['activities', secondActivity, { name: 'Segunda actividad de prueba', active: true }])
    await actor(ids.owner)
    const value = submission({ visit_id: newId(), pharmacy_id: '10000000-0000-4000-8000-000000000003', new_pharmacy: null, reviews: [], activity_ids: [ids.activity, secondActivity] })
    await rpc('commercial_submit_visit', value)
    expect(await count('public.commercial_visit_activities', `visit_id='${value.visit_id}'`)).toBe(2)
    await actor(ids.supervisor)
    expect(await count('public.commercial_pharmacies', "id='10000000-0000-4000-8000-000000000003' AND latitude IS NULL AND longitude IS NULL")).toBe(1)
  })
  it('cuenta revocada y anónimo quedan bloqueados en backend', async () => {
    await asPostgres(); await db.query('UPDATE private.user_access SET active=false WHERE user_id=$1', [ids.owner])
    await actor(ids.owner)
    await expect(db.query("SELECT public.commercial_search_pharmacies('Farmacia',0)")).rejects.toMatchObject({ code: '42501' })
    expect(await count('public.commercial_visits')).toBe(0)
    await db.exec('RESET ROLE; SET ROLE anon')
    await expect(db.exec('SELECT public.commercial_catalogue()')).rejects.toMatchObject({ code: '42501' })
  })
})

describe('Centro de operaciones · SQL y permisos reales', () => {
  let late = ''
  it('separa visibilidad general de actividad; ocultar sin actividad requiere opción expresa', async () => {
    await actor(ids.supervisor)
    const all = (await db.query<{v:{pharmacies:number;visits:number}}> ('SELECT public.commercial_office_overview($1) v',[{visibility:'all',from:'2099-01-01',to:'2099-01-02'}])).rows[0]!.v
    expect(all.pharmacies).toBeGreaterThan(0);expect(all.visits).toBe(0)
    const only = (await db.query<{v:{pharmacies:number}}> ('SELECT public.commercial_office_overview($1) v',[{visibility:'activity',from:'2099-01-01',to:'2099-01-02'}])).rows[0]!.v
    expect(only.pharmacies).toBe(0)
  })
  it('ordena recepción tardía primero y conserva GPS maestro; cursores no repiten registros', async () => {
    await actor(ids.other);late=newId()
    await rpc('commercial_submit_visit',submission({visit_id:late,new_pharmacy:null,reviews:[],activity_ids:[ids.activity],recorded_at:'2026-01-01T08:00:00Z'}))
    await actor(ids.supervisor)
    const outside=(await db.query<{v:{items:unknown[]}}> ('SELECT public.commercial_office_recent($1) v',[{from:'2099-01-01',to:'2099-01-02'}])).rows[0]!.v;expect(outside.items).toHaveLength(0)
    const first=(await db.query<{v:{items:{id:string;recorded_at:string;activities:unknown[]}[];cursor:unknown;has_more:boolean}}>('SELECT public.commercial_office_recent($1,NULL,1) v',[{from:'2026-01-01',to:'2026-12-31',visibility:'activity'}])).rows[0]!.v
    expect(first.items[0]!.id).toBe(late);expect(first.items[0]!.activities).toHaveLength(1);expect(first.has_more).toBe(true)
    const next=(await db.query<{v:{items:{id:string}[]}}>('SELECT public.commercial_office_recent($1,$2,1) v',[{},first.cursor])).rows[0]!.v
    expect(next.items[0]!.id).not.toBe(late)
    expect((await db.query<{latitude:number}>('SELECT latitude FROM public.commercial_pharmacies WHERE id=$1',[ids.pharmacy])).rows[0]!.latitude).toBe(pharmacy().initial_location!.latitude)
  })
  it('búsqueda por ciudad y dirección y altas paginadas no dependen de visitas del período', async () => {
    await actor(ids.supervisor)
    const city=(await db.query<{v:{items:unknown[]}}>('SELECT public.commercial_office_pharmacies($1) v',[{search:pharmacy().city,visibility:'all'}])).rows[0]!.v
    expect(city.items.length).toBeGreaterThan(0)
    const address=(await db.query<{v:{items:unknown[]}}>('SELECT public.commercial_office_pharmacies($1) v',[{search:pharmacy().address,visibility:'all'}])).rows[0]!.v
    expect(address.items.length).toBeGreaterThan(0)
    const fresh=(await db.query<{v:{items:unknown[]}}> ('SELECT public.commercial_office_new_pharmacies($1,NULL,2) v',[{from:'2026-01-01',to:'2026-12-31',visibility:'activity'}])).rows[0]!.v
    expect(fresh.items).toHaveLength(2)
  })
  it('obtiene por UUID una visita fuera de la primera página del historial', async () => {
    await actor(ids.other)
    for(let i=0;i<21;i++)await rpc('commercial_submit_visit',submission({visit_id:newId(),new_pharmacy:null,reviews:[],activity_ids:[ids.activity]}))
    await actor(ids.supervisor)
    const history=(await db.query<{v:{items:{id:string}[]}}> ('SELECT public.commercial_office_history($1,NULL,20) v',[ids.pharmacy])).rows[0]!.v
    expect(history.items.some(v=>v.id===late)).toBe(false)
    const detail=(await db.query<{v:{id:string;pharmacy_id:string}}> ('SELECT public.commercial_office_visit($1) v',[late])).rows[0]!.v
    expect(detail.id).toBe(late);expect(detail.pharmacy_id).toBe(ids.pharmacy)
    await expect(db.query('SELECT public.commercial_office_visit($1)',[newId()])).rejects.toMatchObject({code:'P0002'})
  })
  it('campo y anónimos no pueden consultar recepciones, altas ni visita exacta', async () => {
    await actor(ids.other)
    for(const q of ["SELECT public.commercial_office_recent('{}')","SELECT public.commercial_office_new_pharmacies('{}')",`SELECT public.commercial_office_visit('${late}')`])await expect(db.exec(q)).rejects.toMatchObject({code:'42501'})
    await db.exec('RESET ROLE; SET ROLE anon');await expect(db.exec("SELECT public.commercial_office_recent('{}')")).rejects.toMatchObject({code:'42501'})
  })
})
