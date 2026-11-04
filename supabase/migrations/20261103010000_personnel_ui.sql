-- Additive directory and profile label RPCs. Existing permissions and access mutations unchanged.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='60s';
GRANT mapeo_identity_admin TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE FUNCTION private.personnel_alias(target uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT email::text FROM auth.users WHERE id=target AND deleted_at IS NULL AND NOT is_anonymous;
$f$;
REVOKE ALL ON FUNCTION private.personnel_alias(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.personnel_alias(uuid) TO mapeo_identity_admin;
CREATE FUNCTION public.m08_personnel() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE data jsonb; BEGIN
 IF NOT private.global_admin() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sólo global vigente'; END IF;
 data:=public.operator_status();
 RETURN data||jsonb_build_object('users',(SELECT coalesce(jsonb_agg(u||jsonb_build_object('alias',private.personnel_alias((u->>'id')::uuid))),'[]') FROM jsonb_array_elements(data->'users') u));
END;$f$;
CREATE FUNCTION public.m08_set_label(target uuid,label text,reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 PERFORM private.require_global_admin(reason);
 IF label IS NULL OR length(btrim(label)) NOT BETWEEN 3 AND 120 OR btrim(label) NOT LIKE 'Prueba %' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Aceptación requiere nombre ficticio iniciado por Prueba'; END IF;
 UPDATE public.profiles SET full_name=btrim(label) WHERE id=target;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Identidad no disponible'; END IF;
END;$f$;
GRANT CREATE ON SCHEMA public TO mapeo_identity_admin;
ALTER FUNCTION public.m08_personnel() OWNER TO mapeo_identity_admin;
ALTER FUNCTION public.m08_set_label(uuid,text,text) OWNER TO mapeo_identity_admin;
REVOKE CREATE ON SCHEMA public FROM mapeo_identity_admin;
REVOKE ALL ON FUNCTION public.m08_personnel(),public.m08_set_label(uuid,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.m08_personnel(),public.m08_set_label(uuid,text,text) TO authenticated;
GRANT mapeo_identity_admin TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
