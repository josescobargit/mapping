-- ARCHIVO HISTÓRICO NO VIGENTE. No ejecutar; consultar ../M01_IMPLEMENTACION.md y supabase/migrations/.
-- PROPUESTA: reversión destructiva SÓLO de M01 vacío, sin lotes posteriores.
-- No usar como migración automática ni con cuentas/datos. Requiere autorización.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $guard$
BEGIN
  IF EXISTS (SELECT 1 FROM public.profiles) OR EXISTS (SELECT 1 FROM public.cities)
    OR EXISTS (SELECT 1 FROM public.zones) OR EXISTS (SELECT 1 FROM private.user_access)
    OR EXISTS (SELECT 1 FROM private.user_zones)
    OR EXISTS (SELECT 1 FROM private.audit_events WHERE entity_name <> 'roles') THEN
    RAISE EXCEPTION 'M01 no está vacío; usar restauración o migración correctiva revisada';
  END IF;
END;
$guard$;
-- Habilitar propiedad heredada sólo dentro de esta transacción de mantenimiento.
GRANT mapeo_authz, mapeo_bootstrap, mapeo_audit_writer TO postgres WITH INHERIT TRUE, SET TRUE;
-- Recuperar el helper administrado mediante SET ROLE, sin conceder permisos nuevos a Auth.
SET LOCAL ROLE supabase_auth_admin;
DROP FUNCTION private.current_session_valid();
RESET ROLE;
DROP TRIGGER mapeo_auth_user_created ON auth.users;
DROP TABLE private.audit_events;
DROP TABLE private.user_zones;
DROP TABLE private.user_access;
DROP TABLE public.zones;
DROP TABLE public.cities;
DROP TABLE public.profiles;
DROP TABLE private.roles;
DROP FUNCTION public.my_access();
DROP FUNCTION private.bootstrap_profile();
DROP FUNCTION private.capture_m01_audit();
DROP FUNCTION private.guard_access_change();
DROP FUNCTION private.touch_updated_at();
DROP FUNCTION private.zone_allowed(uuid);
DROP FUNCTION private.global_admin();
DROP FUNCTION private.active_actor();
-- Sin CASCADE: una dependencia posterior obliga a detenerse y revisar.
DROP SCHEMA private;
REVOKE USAGE ON SCHEMA public FROM mapeo_authz, mapeo_bootstrap, mapeo_audit_writer;
REVOKE USAGE ON SCHEMA auth FROM mapeo_authz, mapeo_audit_writer;
DROP ROLE mapeo_authz;
DROP ROLE mapeo_bootstrap;
DROP ROLE mapeo_audit_writer;
COMMIT;
