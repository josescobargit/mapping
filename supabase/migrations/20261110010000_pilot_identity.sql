-- Phase 3: apply only to the isolated pilot laboratory. No passwords enter SQL/RPC.
BEGIN;
SET LOCAL lock_timeout='5s';
GRANT mapeo_identity_admin TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE TABLE private.pilot_accounts(
 username text PRIMARY KEY CHECK(username ~ '^[a-z0-9][a-z0-9._-]{2,39}$'),
 user_id uuid NOT NULL UNIQUE, operation_id uuid NOT NULL UNIQUE,
 full_name text NOT NULL CHECK(length(btrim(full_name)) BETWEEN 2 AND 160),
 role_code text NOT NULL CHECK(role_code IN('admin','supervisor','field')),
 state text NOT NULL DEFAULT 'pending' CHECK(state IN('pending','ready')),
 created_by uuid REFERENCES public.profiles(id), created_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE TABLE private.pilot_account_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),actor_id uuid REFERENCES public.profiles(id),target_id uuid NOT NULL,action text NOT NULL CHECK(action IN('reserved','created','credentials_invalidated','access_changed')),at timestamptz NOT NULL DEFAULT statement_timestamp());
ALTER TABLE private.pilot_accounts ENABLE ROW LEVEL SECURITY; ALTER TABLE private.pilot_accounts FORCE ROW LEVEL SECURITY;
ALTER TABLE private.pilot_account_events ENABLE ROW LEVEL SECURITY; ALTER TABLE private.pilot_account_events FORCE ROW LEVEL SECURITY;
REVOKE ALL ON private.pilot_accounts,private.pilot_account_events FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT,UPDATE ON private.pilot_accounts TO mapeo_identity_admin;
GRANT INSERT,SELECT ON private.pilot_account_events TO mapeo_identity_admin;
CREATE POLICY pilot_accounts_manager ON private.pilot_accounts TO mapeo_identity_admin USING(true) WITH CHECK(true);
CREATE POLICY pilot_account_events_manager ON private.pilot_account_events TO mapeo_identity_admin USING(true) WITH CHECK(true);
GRANT SELECT,UPDATE ON private.browser_sessions TO mapeo_identity_admin;
CREATE POLICY pilot_credentials_sessions ON private.browser_sessions TO mapeo_identity_admin USING(true) WITH CHECK(true);

CREATE FUNCTION private.pilot_auth_exists(target uuid,username text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM auth.users WHERE id=target AND email=username||'@mapeo.invalid' AND deleted_at IS NULL AND NOT is_anonymous AND length(encrypted_password)>0);
$$;
REVOKE ALL ON FUNCTION private.pilot_auth_exists(uuid,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.pilot_auth_exists(uuid,text) TO mapeo_identity_admin;

CREATE FUNCTION public.pilot_reserve_account(operation_id uuid,username text,full_name text,role_code text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result private.pilot_accounts; clean text:=lower(btrim(username)); BEGIN
 IF NOT private.global_admin() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo administración'; END IF;
 IF clean !~ '^[a-z0-9][a-z0-9._-]{2,39}$' OR length(btrim(full_name)) NOT BETWEEN 2 AND 160 OR role_code NOT IN('admin','supervisor','field') OR operation_id IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Datos de cuenta inválidos'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(clean,301));
 SELECT a.* INTO result FROM private.pilot_accounts a WHERE a.username=clean;
 IF FOUND THEN
  IF result.state='ready' OR result.created_by<>private.actor_uid() OR result.full_name<>btrim(full_name) OR result.role_code<>pilot_reserve_account.role_code THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Nombre de usuario ya registrado'; END IF;
 ELSE
  INSERT INTO private.pilot_accounts(username,user_id,operation_id,full_name,role_code,created_by) VALUES(clean,gen_random_uuid(),operation_id,btrim(full_name),role_code,private.actor_uid()) RETURNING * INTO result;
  INSERT INTO private.pilot_account_events(actor_id,target_id,action) VALUES(private.actor_uid(),result.user_id,'reserved');
 END IF;
 RETURN jsonb_build_object('username',result.username,'id',result.user_id,'operation_id',result.operation_id,'state',result.state);
END; $$;
CREATE FUNCTION public.pilot_complete_account(operation_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a private.pilot_accounts; BEGIN
 IF NOT private.global_admin() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo administración'; END IF;
 SELECT * INTO a FROM private.pilot_accounts p WHERE p.operation_id=pilot_complete_account.operation_id FOR UPDATE;
 IF NOT FOUND OR a.created_by<>private.actor_uid() OR NOT private.pilot_auth_exists(a.user_id,a.username) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Alta no confirmada por Auth'; END IF;
 IF a.state='ready' THEN RETURN a.user_id; END IF;
 UPDATE public.profiles SET full_name=a.full_name WHERE id=a.user_id;
 UPDATE private.user_access SET active=true,role_code=a.role_code,scope_mode=CASE WHEN a.role_code='admin' THEN 'global' ELSE 'zones' END WHERE user_id=a.user_id;
 UPDATE private.pilot_accounts SET state='ready' WHERE username=a.username;
 INSERT INTO private.pilot_account_events(actor_id,target_id,action) VALUES(private.actor_uid(),a.user_id,'created');
 RETURN a.user_id;
END; $$;
CREATE FUNCTION public.pilot_resolve_login(username text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('id',p.user_id,'email',p.username||'@mapeo.invalid') FROM private.pilot_accounts p JOIN private.user_access a ON a.user_id=p.user_id
 WHERE p.username=lower(btrim(pilot_resolve_login.username)) AND p.state='ready' AND a.active;
$$;
CREATE FUNCTION public.pilot_accounts_page(search text DEFAULT '',after_username text DEFAULT '') RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT private.global_admin() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo administración'; END IF;
 IF length(search)>160 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Búsqueda demasiado larga'; END IF;
 RETURN (SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.username),'[]'::jsonb) FROM(SELECT p.username,p.user_id AS id,p.full_name,p.role_code AS role,p.state,coalesce(a.active,false) AS active FROM private.pilot_accounts p LEFT JOIN private.user_access a ON a.user_id=p.user_id WHERE p.username>after_username AND (strpos(p.username,lower(search))>0 OR strpos(lower(p.full_name),lower(search))>0) ORDER BY p.username LIMIT 40)q);
END; $$;
CREATE FUNCTION public.pilot_invalidate_credentials(target uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT private.active_actor() OR (target<>private.actor_uid() AND NOT private.global_admin()) OR NOT EXISTS(SELECT 1 FROM private.pilot_accounts WHERE user_id=target AND state='ready') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acceso no autorizado'; END IF;
 UPDATE private.user_access SET tokens_valid_after=statement_timestamp() WHERE user_id=target;
 UPDATE private.browser_sessions SET ended_at=coalesce(ended_at,statement_timestamp()) WHERE user_id=target;
 INSERT INTO private.pilot_account_events(actor_id,target_id,action) VALUES(private.actor_uid(),target,'credentials_invalidated');
END; $$;
CREATE FUNCTION public.pilot_set_account_active(target uuid,enabled boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a private.user_access; BEGIN
 IF NOT private.global_admin() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo administración'; END IF;
 SELECT * INTO a FROM private.user_access WHERE user_id=target FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM private.pilot_accounts WHERE user_id=target AND state='ready') OR target=private.actor_uid() THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='No se puede cambiar esta cuenta'; END IF;
 PERFORM public.admin_set_user_access(target,a.role_code,a.scope_mode,enabled,ARRAY(SELECT zone_id FROM private.user_zones WHERE user_id=target),'Administración de acceso comercial');
 INSERT INTO private.pilot_account_events(actor_id,target_id,action) VALUES(private.actor_uid(),target,'access_changed');
END; $$;
GRANT EXECUTE ON FUNCTION public.admin_set_user_access(uuid,text,text,boolean,uuid[],text) TO mapeo_identity_admin;
GRANT CREATE ON SCHEMA public TO mapeo_identity_admin;
DO $$ DECLARE f record; BEGIN
 FOR f IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname LIKE 'pilot_%' LOOP
  EXECUTE format('ALTER FUNCTION %s OWNER TO mapeo_identity_admin',f.signature);
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',f.signature);
  EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated',f.signature);
 END LOOP;
END; $$;
REVOKE EXECUTE ON FUNCTION public.pilot_resolve_login(text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.pilot_resolve_login(text) TO service_role;
REVOKE CREATE ON SCHEMA public FROM mapeo_identity_admin;
GRANT mapeo_identity_admin TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
