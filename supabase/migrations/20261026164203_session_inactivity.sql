-- Acceso local: 24 horas de inactividad. No cambia ninguna política M01 existente.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE TABLE private.browser_sessions (
  session_id uuid PRIMARY KEY REFERENCES auth.sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_activity_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  ended_at timestamptz
);
CREATE INDEX browser_sessions_user_idx ON private.browser_sessions(user_id);
ALTER TABLE private.browser_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.browser_sessions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON private.browser_sessions FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON private.browser_sessions TO mapeo_authz;
CREATE POLICY browser_sessions_reader ON private.browser_sessions FOR SELECT TO mapeo_authz USING(true);
GRANT mapeo_authz TO postgres WITH INHERIT TRUE,SET TRUE;

CREATE FUNCTION private.session_id() RETURNS uuid LANGUAGE sql STABLE SET search_path='' AS $fn$
 SELECT CASE WHEN private.jwt_claims()->>'session_id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 THEN (private.jwt_claims()->>'session_id')::uuid ELSE NULL END;
$fn$;
REVOKE ALL ON FUNCTION private.session_id() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.session_id() TO mapeo_authz;

-- Conservar intactas las validaciones M01 de identidad, JWT, sesión y corte.
CREATE FUNCTION private.identity_eligible() RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE claims jsonb:=private.jwt_claims(); actor uuid:=private.actor_uid(); issued numeric; expires numeric;
BEGIN
 IF actor IS NULL OR claims->>'role' IS DISTINCT FROM 'authenticated'
  OR coalesce(claims->>'is_anonymous','false')<>'false' OR private.session_id() IS NULL
  OR jsonb_typeof(claims->'iat') IS DISTINCT FROM 'number' OR jsonb_typeof(claims->'exp') IS DISTINCT FROM 'number' THEN RETURN false; END IF;
 issued:=(claims->>'iat')::numeric; expires:=(claims->>'exp')::numeric;
 RETURN issued<=extract(epoch FROM statement_timestamp()) AND expires>extract(epoch FROM statement_timestamp())
  AND private.current_session_valid() AND EXISTS(SELECT 1 FROM private.user_access a
   WHERE a.user_id=actor AND a.active AND a.role_code IS NOT NULL AND issued>extract(epoch FROM a.tokens_valid_after));
END;
$fn$;
CREATE OR REPLACE FUNCTION private.active_actor() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fn$
 SELECT private.identity_eligible() AND EXISTS(SELECT 1 FROM private.browser_sessions s
  WHERE s.session_id=private.session_id() AND s.user_id=private.actor_uid() AND s.ended_at IS NULL
   AND s.last_activity_at>statement_timestamp()-interval '24 hours');
$fn$;
GRANT CREATE ON SCHEMA private TO mapeo_authz;
ALTER FUNCTION private.identity_eligible() OWNER TO mapeo_authz;
REVOKE CREATE ON SCHEMA private FROM mapeo_authz;
REVOKE ALL ON FUNCTION private.identity_eligible() FROM PUBLIC,anon,authenticated,service_role;

-- Helper de sólo lectura de la sesión propia; propietario de mantenimiento existente.
CREATE FUNCTION private.session_started_at() RETURNS timestamptz
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fn$
 SELECT created_at FROM auth.sessions WHERE id=private.session_id() AND user_id=private.actor_uid();
$fn$;
REVOKE ALL ON FUNCTION private.session_started_at() FROM PUBLIC,anon,authenticated,service_role;
CREATE ROLE mapeo_session_manager NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT mapeo_session_manager TO postgres WITH INHERIT TRUE,SET TRUE;
GRANT USAGE ON SCHEMA private,public TO mapeo_session_manager;
GRANT EXECUTE ON FUNCTION private.identity_eligible(),private.actor_uid(),private.session_id(),private.session_started_at() TO mapeo_session_manager;
GRANT SELECT,INSERT,UPDATE ON private.browser_sessions TO mapeo_session_manager;
CREATE POLICY browser_sessions_manager ON private.browser_sessions FOR ALL TO mapeo_session_manager USING(true) WITH CHECK(true);

CREATE FUNCTION public.start_session() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
BEGIN
 IF NOT private.identity_eligible() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acceso no autorizado'; END IF;
 -- Registro inicial sólo para una sesión Auth reciente; nunca reanimar una caducada.
 IF private.session_started_at()>statement_timestamp()-interval '24 hours' THEN
  INSERT INTO private.browser_sessions(session_id,user_id) VALUES(private.session_id(),private.actor_uid()) ON CONFLICT DO NOTHING;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM private.browser_sessions WHERE session_id=private.session_id() AND user_id=private.actor_uid()
   AND ended_at IS NULL AND last_activity_at>statement_timestamp()-interval '24 hours') THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sesión cerrada por inactividad';
 END IF;
END;
$fn$;
CREATE FUNCTION public.touch_session() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
BEGIN
 IF NOT private.identity_eligible() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acceso no autorizado'; END IF;
 UPDATE private.browser_sessions SET last_activity_at=statement_timestamp()
 WHERE session_id=private.session_id() AND user_id=private.actor_uid() AND ended_at IS NULL
  AND last_activity_at>statement_timestamp()-interval '24 hours';
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sesión expirada'; END IF;
END;
$fn$;
CREATE FUNCTION public.end_session() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $fn$
 UPDATE private.browser_sessions SET ended_at=coalesce(ended_at,statement_timestamp())
 WHERE session_id=private.session_id() AND user_id=private.actor_uid();
$fn$;
GRANT CREATE ON SCHEMA public TO mapeo_session_manager;
ALTER FUNCTION public.start_session() OWNER TO mapeo_session_manager;
ALTER FUNCTION public.touch_session() OWNER TO mapeo_session_manager;
ALTER FUNCTION public.end_session() OWNER TO mapeo_session_manager;
REVOKE CREATE ON SCHEMA public FROM mapeo_session_manager;
REVOKE ALL ON FUNCTION public.start_session(),public.touch_session(),public.end_session() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.start_session(),public.touch_session(),public.end_session() TO authenticated;
GRANT mapeo_authz,mapeo_session_manager TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
