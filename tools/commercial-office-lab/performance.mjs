/* global console, Buffer */
import assert from 'node:assert/strict'
import { fixtures, lab, login, maintenance, privateJson, runtime } from './common.mjs'

const client = await login('admin'), base = fixtures()
const session = (await client.auth.getSession()).data.session
assert.ok(session)
const claims = JSON.parse(Buffer.from(session.access_token.split('.')[1], 'base64url').toString())
assert.equal(claims.sub, base.users.admin.id)
const literal = value => "'" + String(value).replaceAll("'", "''") + "'"
const counts = () => JSON.parse(maintenance(`SELECT json_build_object('pharmacies',(SELECT count(*) FROM public.commercial_pharmacies),'visits',(SELECT count(*) FROM public.commercial_visits),'reviews',(SELECT count(*) FROM public.commercial_reviews),'audit',(SELECT count(*) FROM private.commercial_audit));`))
const before = counts()
const queries = {
  overview: "SELECT public.commercial_office_overview('{}'::jsonb)",
  page: "SELECT public.commercial_office_pharmacies('{}'::jsonb,NULL,20,NULL)",
  map: "SELECT public.commercial_office_map('{}'::jsonb,'{\"west\":-93,\"east\":-74,\"south\":-6,\"north\":3}'::jsonb,6)",
  filtered_overview: "SELECT public.commercial_office_overview('{\"product\":\"ENSAYO · Producto A\",\"variant\":\"Sabor naranja de prueba\",\"availability\":\"agotado\"}'::jsonb)",
  filtered_map: "SELECT public.commercial_office_map('{\"product\":\"ENSAYO · Producto A\",\"variant\":\"Sabor naranja de prueba\",\"availability\":\"agotado\"}'::jsonb,'{\"west\":-93,\"east\":-74,\"south\":-6,\"north\":3}'::jsonb,6)",
}
const statements = Object.entries(queries).map(([name, query]) => `EXECUTE ${literal('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) ' + query)} INTO plan;
 INSERT INTO pg_temp.c21_perf VALUES(${literal(name)},(plan->0->>'Execution Time')::float8,(plan->0->>'Planning Time')::float8);`).join('\n')
const source = `BEGIN;
 SET LOCAL statement_timeout='45s';
 INSERT INTO public.commercial_pharmacies(id,name,province,city,address,chain_kind,chain_proposal,latitude,longitude,created_by,creation_payload)
 SELECT md5('c21-bench-p-'||i)::uuid,'ENSAYO carga · Farmacia '||i,'ENSAYO de rendimiento','ENSAYO nacional','Datos sintéticos transitorios, no locales reales','independent','',-3+(i%100)::float8/100,-80+(i/100)::float8/100,'${base.users.fieldA.id}','{}'::jsonb FROM generate_series(1,10000) i;
 INSERT INTO public.commercial_visits(id,pharmacy_id,field_user_id,latitude,longitude,accuracy,captured_at,confirmed_at,recorded_at,client_clock_suspect)
 SELECT md5('c21-bench-v-'||i)::uuid,md5('c21-bench-p-'||(i%10000+1))::uuid,'${base.users.fieldA.id}',-2.5,-79.5,10,now(),now(),now()-(i%30)*interval '1 day',false FROM generate_series(1,30000) i;
 INSERT INTO public.commercial_reviews(visit_id,product_id,product_label,availability)
 SELECT md5('c21-bench-v-'||i)::uuid,'${base.catalogues.productA}','ENSAYO producto de carga',CASE i%3 WHEN 0 THEN 'disponible' WHEN 1 THEN 'agotado' ELSE 'no_comercializa' END FROM generate_series(1,30000) i;
 ANALYZE public.commercial_pharmacies; ANALYZE public.commercial_visits; ANALYZE public.commercial_reviews;
 CREATE TEMP TABLE c21_perf(name text,execution_ms float8,planning_ms float8);
 GRANT INSERT,SELECT ON pg_temp.c21_perf TO authenticated;
 DO $claims$ BEGIN PERFORM set_config('request.jwt.claims',${literal(JSON.stringify(claims))},true); END $claims$;
 SET LOCAL ROLE authenticated;
 DO $bench$ DECLARE plan jsonb; BEGIN ${statements} END $bench$;
 SELECT json_agg(row_to_json(r)) FROM pg_temp.c21_perf r;
 ROLLBACK;`
const results = JSON.parse(maintenance(source))
const after = counts(); assert.deepEqual(after, before, 'La transacción de rendimiento debe dejar cero registros persistentes.')
assert.ok(results.every(row => Number.isFinite(row.execution_ms)))
const output = { run_id: lab.run_id, at: new Date().toISOString(), synthetic_additional_pharmacies: 10000, synthetic_additional_visits: 30000,
  synthetic_additional_reviews: 30000, target: 'PostgreSQL real, consultas públicas bajo rol authenticated con sesión administrativa ficticia',
  results, persistent_data_before: before, persistent_data_after: after, rolled_back: true,
  limitations: 'Medición local de una ejecución, sin concurrencia, sin SLA ni equivalencia a capacidad de producción.' }
privateJson(runtime + '/performance-result.json', output)
console.log(JSON.stringify(output))
