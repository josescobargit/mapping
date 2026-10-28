-- M01: suite transaccional ejecutada por run-local.mjs.
-- Contexto SQL equivalente a PostgREST: SET ROLE authenticated + claims.
-- Sesiones Auth reales creadas por el runner futuro; nunca INSERT en auth.*.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL statement_timeout = '60s';
CREATE TEMP TABLE fixture (name text PRIMARY KEY, id uuid UNIQUE, claims jsonb);
INSERT INTO fixture SELECT name,id,claims FROM jsonb_to_recordset('__FIXTURES_JSON__'::jsonb)
  AS x(name text,id uuid,claims jsonb);
CREATE FUNCTION pg_temp.assert_true(ok boolean, message text) RETURNS void
LANGUAGE plpgsql AS $$ BEGIN
  IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'M01 FAIL: %',message; END IF;
END $$;
CREATE FUNCTION pg_temp.expect_error(command text, expected_state text) RETURNS void
LANGUAGE plpgsql AS $$ BEGIN
  BEGIN
    EXECUTE command;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE = expected_state THEN RETURN; END IF;
    RAISE EXCEPTION 'M01 FAIL: expected %, received %',expected_state,SQLSTATE;
  END;
  RAISE EXCEPTION 'M01 FAIL: statement unexpectedly succeeded: %',command;
END $$;
CREATE FUNCTION pg_temp.actor(actor_name text) RETURNS void
LANGUAGE plpgsql AS $$ BEGIN
  PERFORM set_config('request.jwt.claims',
    (claims || jsonb_build_object('iat',floor(extract(epoch FROM clock_timestamp()))::bigint))::text,true)
  FROM pg_temp.fixture WHERE name=actor_name;
  IF NOT FOUND THEN RAISE EXCEPTION 'Unknown fixture actor'; END IF;
END $$;
CREATE FUNCTION pg_temp.all_dml_denied() RETURNS void
LANGUAGE plpgsql AS $$ DECLARE item record; BEGIN
  FOR item IN SELECT * FROM (VALUES
    ('public.profiles','full_name'),('public.cities','name'),('public.zones','name'),
    ('private.roles','label'),('private.user_access','active'),
    ('private.user_zones','zone_id'),('private.audit_events','reason'),('private.supervisor_workers','revoked_at'),('private.schema_migrations','version')
  ) AS tables(relation,column_name) LOOP
    PERFORM pg_temp.expect_error('INSERT INTO '||item.relation||' DEFAULT VALUES','42501');
    PERFORM pg_temp.expect_error('UPDATE '||item.relation||' SET '||item.column_name||'='||item.column_name||' WHERE false','42501');
    PERFORM pg_temp.expect_error('DELETE FROM '||item.relation||' WHERE false','42501');
  END LOOP;
END $$;
DO $$ DECLARE namespace_name text; BEGIN
  SELECT nspname INTO namespace_name FROM pg_namespace WHERE oid=pg_my_temp_schema();
  EXECUTE format('GRANT USAGE ON SCHEMA %I TO authenticated, anon',namespace_name);
END $$;
GRANT SELECT ON fixture TO authenticated, anon;
-- Funciones temporales INVOKER: no elevan privilegios de las aserciones.
SELECT pg_temp.assert_true((SELECT count(*)=10 FROM fixture),'ten synthetic identities');
SELECT pg_temp.assert_true((SELECT count(*)=10 FROM private.user_access a JOIN fixture f ON f.id=a.user_id
  WHERE NOT a.active AND a.role_code IS NULL AND a.scope_mode='zones'),'bootstrap ignores admin metadata; inactive and no role');
SELECT pg_temp.assert_true((SELECT count(*)=10 FROM public.profiles p JOIN fixture f ON f.id=p.id WHERE p.full_name=''),'metadata not copied');
SELECT pg_temp.assert_true((SELECT count(*)=8 AND bool_and(relrowsecurity AND relforcerowsecurity)
 FROM pg_class WHERE oid IN ('public.profiles'::regclass,'public.cities'::regclass,'public.zones'::regclass,
 'private.roles'::regclass,'private.user_access'::regclass,'private.user_zones'::regclass,'private.audit_events'::regclass,'private.supervisor_workers'::regclass)), 'RLS and FORCE on all M01 tables');
SELECT pg_temp.assert_true(NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname LIKE 'mapeo_%' AND (rolcanlogin OR rolbypassrls OR rolsuper)), 'technical owners do not bypass RLS');
SELECT pg_temp.assert_true(NOT pg_has_role('authenticated','mapeo_authz','MEMBER')
 AND NOT pg_has_role('authenticated','mapeo_bootstrap','MEMBER')
 AND NOT pg_has_role('authenticated','mapeo_audit_writer','MEMBER'),'no technical role membership');
SELECT pg_temp.assert_true((SELECT proowner='postgres'::regrole FROM pg_proc WHERE oid='private.current_session_valid()'::regprocedure),'session helper has maintenance owner and no client execute');
SELECT pg_temp.assert_true(NOT has_function_privilege('authenticated','private.current_session_valid()','EXECUTE'),'no direct session helper');

-- Únicamente fixtures de negocio en transacción; ROLLBACK al finalizar/error.
INSERT INTO public.cities(id,code,name) VALUES
 ('10000000-0000-4000-8000-000000000001','TEST_A','Ciudad sintética A'),
 ('10000000-0000-4000-8000-000000000002','TEST_B','Ciudad sintética B');
INSERT INTO public.zones(id,city_id,code,name) VALUES
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','A','Zona sintética A'),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','B','Zona sintética B');
UPDATE private.user_access a SET active=true,
 role_code=CASE WHEN f.name IN ('global','global_b','zonal') THEN 'admin' WHEN f.name IN ('sup_a','sup_b') THEN 'supervisor' ELSE 'field' END,
 scope_mode=CASE WHEN f.name IN ('global','global_b') THEN 'global' ELSE 'zones' END
FROM fixture f WHERE a.user_id=f.id AND f.name NOT IN ('inactive','unprovisioned');
INSERT INTO private.user_zones(user_id,zone_id)
 SELECT id,CASE WHEN name IN ('sup_b','field_b') THEN '20000000-0000-4000-8000-000000000002'::uuid
 ELSE '20000000-0000-4000-8000-000000000001'::uuid END
 FROM fixture WHERE name NOT IN ('global','global_b','inactive','unprovisioned');
SELECT pg_temp.expect_error($q$UPDATE private.user_access SET scope_mode='global' WHERE role_code='field'$q$,'23514');
SELECT pg_temp.expect_error($q$UPDATE private.user_access SET active=true WHERE role_code IS NULL$q$,'23514');
SELECT pg_temp.expect_error($q$UPDATE private.user_access SET tokens_valid_after=tokens_valid_after-interval '1 day'$q$,'23514');
SELECT pg_temp.expect_error($q$INSERT INTO public.zones(city_id,code,name) VALUES ('ffffffff-ffff-4fff-8fff-ffffffffffff','BAD','FK')$q$,'23503');
SELECT pg_temp.expect_error($q$INSERT INTO private.user_zones SELECT user_id,zone_id,created_at FROM private.user_zones LIMIT 1$q$,'23505');
INSERT INTO private.supervisor_workers(supervisor_id,worker_id)
 VALUES ((SELECT id FROM fixture WHERE name='sup_a'),(SELECT id FROM fixture WHERE name='field_a')),
 ((SELECT id FROM fixture WHERE name='sup_b'),(SELECT id FROM fixture WHERE name='field_b'));
SELECT pg_temp.expect_error($q$INSERT INTO private.supervisor_workers(supervisor_id,worker_id)
 SELECT (SELECT id FROM fixture WHERE name='sup_b'),(SELECT id FROM fixture WHERE name='field_c')$q$,'23514');
SELECT pg_temp.expect_error($q$INSERT INTO private.supervisor_workers(supervisor_id,worker_id)
 SELECT (SELECT id FROM fixture WHERE name='sup_a'),(SELECT id FROM fixture WHERE name='field_a')$q$,'23505');
SELECT pg_temp.expect_error($q$INSERT INTO private.supervisor_workers(supervisor_id,worker_id)
 SELECT (SELECT id FROM fixture WHERE name='sup_a'),(SELECT id FROM fixture WHERE name='inactive')$q$,'23514');
SELECT pg_temp.expect_error($q$UPDATE private.supervisor_workers SET worker_id=(SELECT id FROM fixture WHERE name='field_c')
 WHERE supervisor_id=(SELECT id FROM fixture WHERE name='sup_a')$q$,'23514');
SELECT pg_temp.expect_error($q$INSERT INTO private.supervisor_workers(supervisor_id,worker_id,assigned_at,revoked_at)
 SELECT (SELECT id FROM fixture WHERE name='sup_a'),(SELECT id FROM fixture WHERE name='field_c'),statement_timestamp(),statement_timestamp()-interval '1 hour'$q$,'23514');
INSERT INTO private.browser_sessions(session_id,user_id) SELECT (claims->>'session_id')::uuid,id FROM fixture WHERE name NOT IN ('inactive','unprovisioned');
-- Dejar pasar el segundo de precisión iat después del corte de activación.
SELECT pg_sleep(1.1);

SET LOCAL ROLE authenticated;
SELECT pg_temp.actor('global');
SELECT pg_temp.all_dml_denied();
SELECT pg_temp.assert_true(private.global_admin(),'global recognized');
SELECT pg_temp.assert_true((SELECT count(*)=10 FROM public.profiles),'global sees minimal administrative profiles');
SELECT pg_temp.assert_true((SELECT count(*)=2 FROM public.zones),'global sees both zones');
SELECT pg_temp.assert_true(public.my_access()->>'scope_mode'='global','own access response');
-- Ni el admin global escribe permisos directamente: operaciones de servidor M04.
SELECT pg_temp.expect_error('UPDATE private.user_access SET active=false','42501');
SELECT pg_temp.expect_error('INSERT INTO public.cities(code,name) VALUES (''X'',''X'')','42501');
SELECT pg_temp.expect_error('DELETE FROM private.audit_events','42501');
SELECT pg_temp.expect_error('UPDATE private.audit_events SET reason=''fake''','42501');
SELECT pg_temp.expect_error('INSERT INTO private.audit_events DEFAULT VALUES','42501');
SELECT pg_temp.expect_error('SELECT * FROM private.audit_events','42501');
-- SET ROLE se evalúa contra session_user; comprobar el rol real de PostgREST.
SELECT pg_temp.assert_true(NOT pg_has_role('authenticator','mapeo_authz','SET'),'authenticator cannot adopt technical owner');

SELECT pg_temp.actor('zonal');
SELECT pg_temp.all_dml_denied();
SELECT pg_temp.assert_true(NOT private.global_admin(),'zonal is not global');
SELECT pg_temp.assert_true((SELECT count(*)=4 FROM public.profiles),'zonal minimal directory only A');
SELECT pg_temp.assert_true((SELECT count(*)=1 AND min(code)='A' FROM public.zones),'zonal only A');
SELECT pg_temp.assert_true((SELECT count(*)=1 AND min(code)='TEST_A' FROM public.cities),'zonal only assigned city');
SELECT pg_temp.expect_error('UPDATE private.user_access SET scope_mode=''global''','42501');
SELECT pg_temp.expect_error('INSERT INTO private.user_zones DEFAULT VALUES','42501');
SELECT pg_temp.expect_error('DELETE FROM private.user_zones','42501');
SELECT pg_temp.expect_error('UPDATE public.zones SET city_id=''10000000-0000-4000-8000-000000000002''','42501');

SELECT pg_temp.actor('sup_a');
SELECT pg_temp.all_dml_denied();
SELECT pg_temp.assert_true((SELECT count(*)=2 FROM public.profiles),'supervisor A only own profile and assigned worker');
SELECT pg_temp.assert_true((SELECT count(*)=1 AND min(code)='A' FROM public.zones),'supervisor A only A');
SELECT pg_temp.actor('sup_b');
SELECT pg_temp.all_dml_denied();
SELECT pg_temp.assert_true((SELECT count(*)=2 FROM public.profiles),'supervisor B only own profile and assigned worker');
SELECT pg_temp.assert_true((SELECT count(*)=1 AND min(code)='B' FROM public.zones),'supervisor B only B');
SELECT pg_temp.actor('field_a');
SELECT pg_temp.all_dml_denied();
SELECT pg_temp.assert_true((SELECT count(*)=1 FROM public.profiles),'field A cannot read field C in same zone');
SELECT pg_temp.assert_true((SELECT count(*)=1 AND min(code)='A' FROM public.zones),'field A only A');
SELECT pg_temp.actor('field_b');
SELECT pg_temp.all_dml_denied();
SELECT pg_temp.assert_true((SELECT count(*)=1 AND min(code)='B' FROM public.zones),'field B only B');
SELECT pg_temp.actor('field_c');
SELECT pg_temp.all_dml_denied();
SELECT pg_temp.assert_true((SELECT count(*)=1 FROM public.profiles),'field C cannot read field A or supervisor');
SELECT pg_temp.expect_error('SELECT * FROM private.user_access','42501');
SELECT pg_temp.expect_error('SELECT * FROM private.roles','42501');
SELECT pg_temp.expect_error('UPDATE private.roles SET code=''admin''','42501');
SELECT pg_temp.expect_error('UPDATE public.profiles SET full_name=''Changed''','42501');
SELECT pg_temp.expect_error('DELETE FROM public.profiles','42501');
SELECT pg_temp.expect_error('INSERT INTO public.profiles DEFAULT VALUES','42501');
SELECT pg_temp.expect_error('UPDATE private.user_access SET role_code=''admin'',active=true,scope_mode=''global''','42501');
SELECT pg_temp.expect_error('SELECT private.bootstrap_profile()','42501');
SELECT pg_temp.expect_error('SELECT * FROM private.supervisor_workers','42501');
SELECT pg_temp.expect_error('SELECT * FROM private.schema_migrations','42501');
SELECT pg_temp.expect_error('SELECT private.require_global_admin(''fake'')','42501');
-- Claims controlados sólo en el contexto SQL de prueba, no una firma JWT.
SELECT set_config('request.jwt.claims',(current_setting('request.jwt.claims')::jsonb || '{"user_metadata":{"role":"admin","scope_mode":"global"},"app_metadata":{"role":"admin"}}')::text,true);
SELECT pg_temp.assert_true(NOT private.global_admin() AND public.my_access()->>'role'='field','metadata cannot elevate');
SELECT set_config('request.jwt.claims',(current_setting('request.jwt.claims')::jsonb || '{"session_id":"00000000-0000-4000-8000-000000000000"}')::text,true);
SELECT pg_temp.assert_true((SELECT count(*)=0 FROM public.zones),'missing/revoked session denied');
SELECT pg_temp.actor('field_a');
SELECT set_config('request.jwt.claims',(current_setting('request.jwt.claims')::jsonb || jsonb_build_object('session_id',(SELECT claims->>'session_id' FROM pg_temp.fixture WHERE name='field_b')))::text,true);
SELECT pg_temp.assert_true(NOT private.active_actor(),'other user session cannot be substituted');
SELECT pg_temp.actor('field_a');
SELECT set_config('request.jwt.claims',(current_setting('request.jwt.claims')::jsonb || '{"exp":0}')::text,true);
SELECT pg_temp.assert_true(NOT private.active_actor(),'expired token denied');
SELECT pg_temp.actor('field_a');
SELECT set_config('request.jwt.claims',(current_setting('request.jwt.claims')::jsonb || '{"iat":"bad"}')::text,true);
SELECT pg_temp.assert_true(NOT private.active_actor(),'malformed issued time denied');
SELECT pg_temp.actor('inactive');
SELECT pg_temp.all_dml_denied();
SELECT pg_temp.assert_true((SELECT count(*)=0 FROM public.profiles),'inactive sees no profile');
SELECT pg_temp.assert_true((SELECT count(*)=0 FROM public.cities),'inactive sees no territory');
SELECT pg_temp.assert_true(public.my_access()='{"status":"denied"}'::jsonb,'denied response reveals no role');
SELECT pg_temp.actor('unprovisioned');
SELECT pg_temp.all_dml_denied();
SELECT pg_temp.assert_true(NOT private.active_actor(),'unprovisioned denied');
RESET ROLE;

-- Retirar ámbito elimina lectura en la siguiente consulta con la misma sesión.
SET LOCAL request.jwt.claims = '{}';
DELETE FROM private.user_zones WHERE user_id=(SELECT id FROM fixture WHERE name='field_a');
SET LOCAL ROLE authenticated;
SELECT pg_temp.actor('field_a');
SELECT pg_temp.assert_true((SELECT count(*)=0 FROM public.zones),'revocation immediate');
RESET ROLE;
-- Corte real se avanza al desactivar/reactivar: token emitido antes no resucita.
UPDATE private.user_access SET active=false WHERE user_id=(SELECT id FROM fixture WHERE name='field_c');
SET LOCAL ROLE authenticated;
SELECT pg_temp.actor('field_c');
SELECT pg_temp.assert_true(NOT private.active_actor(),'disabled with otherwise valid session');
RESET ROLE;
UPDATE private.user_access SET active=true WHERE user_id=(SELECT id FROM fixture WHERE name='field_c');
SET LOCAL ROLE authenticated;
SELECT pg_temp.actor('field_c');
SELECT set_config('request.jwt.claims',(current_setting('request.jwt.claims')::jsonb || '{"iat":1}')::text,true);
SELECT pg_temp.assert_true(NOT private.active_actor(),'reactivation does not resurrect old token');
RESET ROLE;
DELETE FROM private.user_access WHERE user_id=(SELECT id FROM fixture WHERE name='unprovisioned');
SET LOCAL ROLE authenticated;
SELECT pg_temp.actor('unprovisioned');
SELECT pg_temp.assert_true(NOT private.active_actor(),'missing access row denied');
RESET ROLE;
SET LOCAL request.jwt.claims = '{}';
DELETE FROM private.user_access WHERE user_id=(SELECT id FROM fixture WHERE name='inactive');
DELETE FROM public.profiles WHERE id=(SELECT id FROM fixture WHERE name='inactive');
SET LOCAL ROLE authenticated;
SELECT pg_temp.actor('inactive');
SELECT pg_temp.assert_true((SELECT count(*)=0 FROM public.profiles),'missing profile denied');
SET LOCAL request.jwt.claims = '{}';
SELECT pg_temp.assert_true((SELECT count(*)=0 FROM public.profiles),'authenticated without subject denied');
SET LOCAL ROLE anon;
SELECT pg_temp.all_dml_denied();
SELECT pg_temp.expect_error('SELECT * FROM public.profiles','42501');
SELECT pg_temp.expect_error('SELECT * FROM public.zones','42501');
SELECT pg_temp.expect_error('SELECT public.my_access()','42501');
RESET ROLE;

SELECT pg_temp.assert_true(EXISTS(SELECT 1 FROM private.audit_events WHERE entity_name='user_zones' AND action='DELETE'),'scope revocation audited');
SELECT pg_temp.assert_true(EXISTS(SELECT 1 FROM private.audit_events WHERE entity_name='user_access' AND action='UPDATE'),'authorization change audited');
SELECT pg_temp.assert_true(NOT EXISTS(SELECT 1 FROM private.audit_events WHERE changes::text LIKE '%full_name%'),'audit omits personal name');
SELECT pg_temp.assert_true(NOT EXISTS(SELECT 1 FROM private.audit_events WHERE actor_id IS NULL AND system_actor IS NULL),'system actor identified');
-- Auditoría participa en la misma transacción: fallo de statement no deja evento.
CREATE TEMP TABLE audit_checkpoint AS SELECT count(*) AS n FROM private.audit_events;
SELECT pg_temp.expect_error($q$WITH attempt AS (INSERT INTO public.cities(code,name) VALUES ('ROLLBACK_TEST','Temporal') RETURNING id) SELECT id,1/(length(id::text)-36) FROM attempt$q$,'22012');
SELECT pg_temp.assert_true((SELECT count(*)=(SELECT n FROM audit_checkpoint) FROM private.audit_events),'failed statement rolls back audit');
SELECT pg_temp.assert_true(NOT EXISTS(SELECT 1 FROM public.cities WHERE code='ROLLBACK_TEST'),'failed statement leaves no data');
SELECT 'M01 SQL assertions passed; rolling back fixtures' AS result;
ROLLBACK;
