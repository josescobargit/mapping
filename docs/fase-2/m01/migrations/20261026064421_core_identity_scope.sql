-- ARCHIVO HISTÓRICO NO VIGENTE. No ejecutar; consultar ../M01_IMPLEMENTACION.md y supabase/migrations/.
-- M01 / PROPUESTA NO APLICADA. PostgreSQL 17 + Supabase Auth.
-- Fuera de supabase/migrations deliberadamente: revisar antes de promover.
-- Ejecutar como propietario de mantenimiento, en una transacción, sin sesiones concurrentes.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- Fallar ante objetos existentes: no ocultar divergencias con IF NOT EXISTS.
CREATE SCHEMA private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated, service_role;
CREATE ROLE mapeo_authz NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE mapeo_bootstrap NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE mapeo_audit_writer NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
-- Membresía sólo de mantenimiento para transferir propiedad en PostgreSQL 17.
GRANT mapeo_authz, mapeo_bootstrap, mapeo_audit_writer TO postgres WITH ADMIN TRUE, INHERIT TRUE, SET TRUE;
GRANT USAGE ON SCHEMA private TO authenticated, mapeo_authz, mapeo_bootstrap, mapeo_audit_writer;
GRANT USAGE ON SCHEMA public TO mapeo_authz, mapeo_bootstrap, mapeo_audit_writer;
GRANT USAGE ON SCHEMA auth TO mapeo_authz, mapeo_audit_writer;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
  full_name text NOT NULL DEFAULT '' CHECK (length(full_name) <= 160),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE TABLE private.roles (
  code text PRIMARY KEY CHECK (code IN ('admin', 'supervisor', 'field')),
  label text NOT NULL CHECK (length(btrim(label)) BETWEEN 1 AND 80)
);
CREATE TABLE private.user_access (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE RESTRICT,
  role_code text REFERENCES private.roles(code) ON DELETE RESTRICT,
  active boolean NOT NULL DEFAULT false,
  scope_mode text NOT NULL DEFAULT 'zones' CHECK (scope_mode IN ('zones', 'global')),
  tokens_valid_after timestamptz NOT NULL DEFAULT statement_timestamp(),
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  CONSTRAINT active_requires_role CHECK (NOT active OR role_code IS NOT NULL),
  CONSTRAINT global_only_admin CHECK (scope_mode <> 'global' OR role_code = 'admin'),
  CONSTRAINT global_requires_role CHECK (scope_mode <> 'global' OR role_code IS NOT NULL)
);
CREATE TABLE public.cities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9][A-Z0-9_-]{0,31}$'),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE TABLE public.zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id uuid NOT NULL REFERENCES public.cities(id) ON DELETE RESTRICT,
  code text NOT NULL CHECK (code ~ '^[A-Z0-9][A-Z0-9_-]{0,31}$'),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  UNIQUE (city_id, code)
);
CREATE TABLE private.user_zones (
  user_id uuid NOT NULL REFERENCES private.user_access(user_id) ON DELETE RESTRICT,
  zone_id uuid NOT NULL REFERENCES public.zones(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY (user_id, zone_id)
);
CREATE INDEX user_zones_zone_user_idx ON private.user_zones(zone_id, user_id);
CREATE INDEX user_access_role_idx ON private.user_access(role_code);
CREATE TABLE private.audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
  system_actor text,
  entity_name text NOT NULL CHECK (entity_name IN ('profiles','roles','user_access','cities','zones','user_zones')),
  entity_id text NOT NULL,
  action text NOT NULL CHECK (action IN ('INSERT','UPDATE','DELETE')),
  changes jsonb NOT NULL CHECK (jsonb_typeof(changes) = 'object'),
  reason text CHECK (length(reason) <= 500),
  request_id uuid NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  CONSTRAINT actor_required CHECK ((actor_id IS NOT NULL) <> (system_actor IS NOT NULL))
);
CREATE INDEX audit_events_actor_time_idx ON private.audit_events(actor_id, occurred_at DESC);
CREATE INDEX audit_events_entity_time_idx ON private.audit_events(entity_name, entity_id, occurred_at DESC);

-- Grants heredados de Supabase también se revocan; RLS se instala antes del COMMIT.
REVOKE ALL ON public.profiles, public.cities, public.zones FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON ALL TABLES IN SCHEMA private FROM PUBLIC, anon, authenticated, service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cities FORCE ROW LEVEL SECURITY;
ALTER TABLE public.zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zones FORCE ROW LEVEL SECURITY;
ALTER TABLE private.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.roles FORCE ROW LEVEL SECURITY;
ALTER TABLE private.user_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.user_access FORCE ROW LEVEL SECURITY;
ALTER TABLE private.user_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.user_zones FORCE ROW LEVEL SECURITY;
ALTER TABLE private.audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.audit_events FORCE ROW LEVEL SECURITY;

GRANT SELECT ON private.user_access, private.user_zones TO mapeo_authz;
CREATE POLICY access_helper_read ON private.user_access FOR SELECT TO mapeo_authz USING (true);
CREATE POLICY zones_helper_read ON private.user_zones FOR SELECT TO mapeo_authz USING (true);
-- auth.sessions tiene RLS. Helper sin parámetros, propiedad de su propietario
-- administrado existente: no añadir políticas ni BYPASSRLS a roles nuevos.
DO $preflight$
BEGIN
  IF NOT pg_has_role(current_user,'supabase_auth_admin','SET') THEN
    RAISE EXCEPTION 'Mantenimiento no puede transferir propiedad al propietario Auth';
  END IF;
  IF (SELECT relowner <> 'supabase_auth_admin'::regrole OR relforcerowsecurity
      FROM pg_catalog.pg_class WHERE oid = 'auth.sessions'::regclass) THEN
    RAISE EXCEPTION 'Revisar integración: propietario/FORCE RLS de auth.sessions distinto';
  END IF;
END;
$preflight$;
CREATE FUNCTION private.current_session_valid() RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE sid text := auth.jwt()->>'session_id';
BEGIN
  IF sid IS NULL OR sid !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN false;
  END IF;
  RETURN EXISTS (SELECT 1 FROM auth.sessions
    WHERE id = sid::uuid AND user_id = auth.uid()
      AND (not_after IS NULL OR not_after > statement_timestamp()));
END;
$fn$;
REVOKE ALL ON FUNCTION private.current_session_valid() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.current_session_valid() TO mapeo_authz;
GRANT USAGE, CREATE ON SCHEMA private TO supabase_auth_admin;
ALTER FUNCTION private.current_session_valid() OWNER TO supabase_auth_admin;
REVOKE CREATE ON SCHEMA private FROM supabase_auth_admin;

CREATE FUNCTION private.active_actor() RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE
  claims jsonb := auth.jwt();
  actor uuid := auth.uid();
  issued numeric;
  expires numeric;
BEGIN
  IF actor IS NULL OR claims->>'role' IS DISTINCT FROM 'authenticated'
     OR coalesce(claims->>'is_anonymous', 'false') <> 'false'
     OR coalesce(claims->>'session_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     OR jsonb_typeof(claims->'iat') IS DISTINCT FROM 'number'
     OR jsonb_typeof(claims->'exp') IS DISTINCT FROM 'number' THEN
    RETURN false;
  END IF;
  issued := (claims->>'iat')::numeric;
  expires := (claims->>'exp')::numeric;
  RETURN issued <= extract(epoch FROM statement_timestamp())
    AND expires > extract(epoch FROM statement_timestamp())
    AND private.current_session_valid()
    AND EXISTS (
      SELECT 1 FROM private.user_access a
      WHERE a.user_id = actor AND a.active AND a.role_code IS NOT NULL
        AND issued > extract(epoch FROM a.tokens_valid_after)
    );
END;
$fn$;
CREATE FUNCTION private.global_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
  SELECT private.active_actor() AND EXISTS (
    SELECT 1 FROM private.user_access WHERE user_id = auth.uid()
      AND role_code = 'admin' AND scope_mode = 'global'
  );
$fn$;
CREATE FUNCTION private.zone_allowed(target_zone uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
  SELECT private.active_actor() AND (private.global_admin() OR EXISTS (
    SELECT 1 FROM private.user_zones WHERE user_id = auth.uid() AND zone_id = target_zone
  ));
$fn$;
CREATE FUNCTION public.my_access() RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
  SELECT CASE WHEN private.active_actor() THEN (
    SELECT jsonb_build_object('status','active','role',role_code,'scope_mode',scope_mode)
    FROM private.user_access WHERE user_id = auth.uid()
  ) ELSE jsonb_build_object('status','denied') END;
$fn$;

-- Propietario técnico sólo con SELECT; no posee tablas ni BYPASSRLS ni login.
GRANT CREATE ON SCHEMA private, public TO mapeo_authz;
ALTER FUNCTION private.active_actor() OWNER TO mapeo_authz;
ALTER FUNCTION private.global_admin() OWNER TO mapeo_authz;
ALTER FUNCTION private.zone_allowed(uuid) OWNER TO mapeo_authz;
ALTER FUNCTION public.my_access() OWNER TO mapeo_authz;
REVOKE CREATE ON SCHEMA private, public FROM mapeo_authz;
REVOKE ALL ON FUNCTION private.active_actor(), private.global_admin(), private.zone_allowed(uuid), public.my_access() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.active_actor(), private.global_admin(), private.zone_allowed(uuid), public.my_access() TO authenticated;

GRANT SELECT ON public.profiles, public.cities, public.zones TO authenticated;
CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated
  USING (private.active_actor() AND (id = auth.uid() OR private.global_admin()));
CREATE POLICY cities_read ON public.cities FOR SELECT TO authenticated
  USING (private.active_actor() AND (private.global_admin() OR (
    active AND EXISTS (SELECT 1 FROM public.zones z WHERE z.city_id = cities.id AND z.active AND private.zone_allowed(z.id))
  )));
CREATE POLICY zones_read ON public.zones FOR SELECT TO authenticated
  USING (private.active_actor() AND (private.global_admin() OR (active AND private.zone_allowed(id))));
-- No políticas DML de cliente. Sin directorio zonal/equipos hasta M03.

CREATE FUNCTION private.capture_m01_audit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE
  previous jsonb;
  following jsonb;
  key_value text;
  who uuid := auth.uid();
  correlation uuid;
BEGIN
  IF TG_OP <> 'INSERT' THEN previous := to_jsonb(OLD) - 'full_name'; END IF;
  IF TG_OP <> 'DELETE' THEN following := to_jsonb(NEW) - 'full_name'; END IF;
  key_value := CASE TG_TABLE_NAME
    WHEN 'roles' THEN coalesce(following,previous)->>'code'
    WHEN 'user_access' THEN coalesce(following,previous)->>'user_id'
    WHEN 'user_zones' THEN jsonb_build_object('user_id',coalesce(following,previous)->>'user_id','zone_id',coalesce(following,previous)->>'zone_id')::text
    ELSE coalesce(following,previous)->>'id' END;
  correlation := nullif(current_setting('app.audit_request_id',true),'')::uuid;
  IF correlation IS NULL THEN
    correlation := gen_random_uuid();
    PERFORM set_config('app.audit_request_id',correlation::text,true);
  END IF;
  INSERT INTO private.audit_events(actor_id,system_actor,entity_name,entity_id,action,changes,reason,request_id)
  VALUES (who,CASE WHEN who IS NULL THEN 'db:' || session_user ELSE NULL END,
    TG_TABLE_NAME,key_value,TG_OP,jsonb_build_object('before',previous,'after',following),
    nullif(current_setting('app.audit_reason',true),''),correlation);
  RETURN NULL;
END;
$fn$;
GRANT INSERT ON private.audit_events TO mapeo_audit_writer;
CREATE POLICY audit_writer_insert ON private.audit_events FOR INSERT TO mapeo_audit_writer WITH CHECK (true);
GRANT CREATE ON SCHEMA private TO mapeo_audit_writer;
ALTER FUNCTION private.capture_m01_audit() OWNER TO mapeo_audit_writer;
REVOKE CREATE ON SCHEMA private FROM mapeo_audit_writer;
REVOKE ALL ON FUNCTION private.capture_m01_audit() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER profiles_audit AFTER INSERT OR UPDATE OR DELETE ON public.profiles FOR EACH ROW EXECUTE FUNCTION private.capture_m01_audit();
CREATE TRIGGER roles_audit AFTER INSERT OR UPDATE OR DELETE ON private.roles FOR EACH ROW EXECUTE FUNCTION private.capture_m01_audit();
CREATE TRIGGER access_audit AFTER INSERT OR UPDATE OR DELETE ON private.user_access FOR EACH ROW EXECUTE FUNCTION private.capture_m01_audit();
CREATE TRIGGER cities_audit AFTER INSERT OR UPDATE OR DELETE ON public.cities FOR EACH ROW EXECUTE FUNCTION private.capture_m01_audit();
CREATE TRIGGER zones_audit AFTER INSERT OR UPDATE OR DELETE ON public.zones FOR EACH ROW EXECUTE FUNCTION private.capture_m01_audit();
CREATE TRIGGER user_zones_audit AFTER INSERT OR UPDATE OR DELETE ON private.user_zones FOR EACH ROW EXECUTE FUNCTION private.capture_m01_audit();

CREATE FUNCTION private.touch_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $fn$
BEGIN
  NEW.updated_at := statement_timestamp();
  RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION private.touch_updated_at() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER profiles_touch BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();
CREATE TRIGGER access_touch BEFORE UPDATE ON private.user_access FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();
CREATE TRIGGER cities_touch BEFORE UPDATE ON public.cities FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();
CREATE TRIGGER zones_touch BEFORE UPDATE ON public.zones FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at();

-- Cambio de privilegios/activación invalida tokens previos, incluso al reactivar.
CREATE FUNCTION private.guard_access_change() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $fn$
BEGIN
  IF NEW.tokens_valid_after < OLD.tokens_valid_after THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'tokens_valid_after no puede retroceder';
  END IF;
  IF (NEW.role_code, NEW.active, NEW.scope_mode) IS DISTINCT FROM
     (OLD.role_code, OLD.active, OLD.scope_mode) THEN
    NEW.tokens_valid_after := greatest(NEW.tokens_valid_after, OLD.tokens_valid_after, statement_timestamp());
  END IF;
  RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION private.guard_access_change() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER access_guard BEFORE UPDATE ON private.user_access FOR EACH ROW EXECUTE FUNCTION private.guard_access_change();

CREATE FUNCTION private.bootstrap_profile() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
BEGIN
  -- No copiar metadata ni inferir un rol. No hay activación automática.
  INSERT INTO public.profiles(id) VALUES (NEW.id);
  INSERT INTO private.user_access(user_id) VALUES (NEW.id);
  RETURN NEW;
END;
$fn$;
GRANT INSERT (id) ON public.profiles TO mapeo_bootstrap;
GRANT INSERT (user_id) ON private.user_access TO mapeo_bootstrap;
CREATE POLICY profiles_bootstrap_insert ON public.profiles FOR INSERT TO mapeo_bootstrap WITH CHECK (full_name = '');
CREATE POLICY access_bootstrap_insert ON private.user_access FOR INSERT TO mapeo_bootstrap
  WITH CHECK (NOT active AND role_code IS NULL AND scope_mode = 'zones');
GRANT CREATE ON SCHEMA private TO mapeo_bootstrap;
ALTER FUNCTION private.bootstrap_profile() OWNER TO mapeo_bootstrap;
REVOKE CREATE ON SCHEMA private FROM mapeo_bootstrap;
REVOKE ALL ON FUNCTION private.bootstrap_profile() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER mapeo_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION private.bootstrap_profile();

-- Únicos registros de referencia de la migración: catálogo fijo, sin usuarios/zonas demo.
INSERT INTO private.roles(code,label) VALUES ('admin','Administrador'),('supervisor','Supervisor'),('field','Personal de campo');
GRANT mapeo_authz, mapeo_bootstrap, mapeo_audit_writer TO postgres WITH INHERIT FALSE, SET FALSE;
-- Sin backfill de identidades previas ni RPC de administración en M01.
-- Mantener acceso denegado; bootstrap del primer admin y último admin: M04 revisado.
COMMIT;
