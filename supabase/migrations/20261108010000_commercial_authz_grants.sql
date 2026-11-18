-- Fase 1.1: Supabase postgres is BYPASSRLS, not SUPERUSER. Helpers owned by
-- mapeo_authz require its maintenance membership enabled while granting.
-- Plain GRANT under the RC2 NOINHERIT membership only warns and grants nothing.
-- Preserve historical functions/policies and restore the membership boundary.
BEGIN;
SET LOCAL lock_timeout='5s';
GRANT mapeo_authz TO postgres WITH INHERIT TRUE,SET TRUE;
GRANT EXECUTE ON FUNCTION private.active_actor(),private.m02_role() TO mapeo_commercial;
GRANT mapeo_authz TO postgres WITH INHERIT FALSE,SET FALSE;
DO $$ BEGIN
 IF NOT has_function_privilege('mapeo_commercial','private.active_actor()','EXECUTE')
 OR NOT has_function_privilege('mapeo_commercial','private.m02_role()','EXECUTE') THEN
  RAISE EXCEPTION 'Permisos efectivos de autorización comercial ausentes';
 END IF;
END $$;
COMMIT;
