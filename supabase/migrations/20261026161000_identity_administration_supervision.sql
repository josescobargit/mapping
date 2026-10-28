-- M01: ampliación explícita autorizada de supervisión y administración de identidades.
-- Sin establecimientos, Auth Admin API, catálogos comerciales o módulos posteriores.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
-- Heredar temporalmente al propietario del trigger existente sólo durante DDL.
GRANT mapeo_audit_writer TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE TABLE private.supervisor_workers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supervisor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  worker_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  assigned_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  revoked_at timestamptz,
  CHECK (supervisor_id <> worker_id),
  CHECK (revoked_at IS NULL OR revoked_at >= assigned_at)
);
CREATE UNIQUE INDEX supervisor_workers_primary_idx ON private.supervisor_workers(worker_id) WHERE revoked_at IS NULL;
CREATE INDEX supervisor_workers_supervisor_idx ON private.supervisor_workers(supervisor_id,worker_id) WHERE revoked_at IS NULL;
CREATE INDEX supervisor_workers_supervisor_history_idx ON private.supervisor_workers(supervisor_id,assigned_at DESC);
CREATE INDEX supervisor_workers_worker_history_idx ON private.supervisor_workers(worker_id,assigned_at DESC);
ALTER TABLE private.supervisor_workers ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.supervisor_workers FORCE ROW LEVEL SECURITY;
REVOKE ALL ON private.supervisor_workers FROM PUBLIC, anon, authenticated, service_role;
-- Extender el dominio de auditoría sin perder filas previas.
ALTER TABLE private.audit_events DROP CONSTRAINT audit_events_entity_name_check;
ALTER TABLE private.audit_events ADD CONSTRAINT audit_events_entity_name_check
  CHECK (entity_name IN ('profiles','roles','user_access','cities','zones','user_zones','supervisor_workers'));
CREATE TRIGGER supervision_audit AFTER INSERT OR UPDATE OR DELETE ON private.supervisor_workers
 FOR EACH ROW EXECUTE FUNCTION private.capture_m01_audit();

GRANT SELECT ON private.supervisor_workers, public.zones, public.cities TO mapeo_authz;
CREATE POLICY supervision_helper_read ON private.supervisor_workers FOR SELECT TO mapeo_authz USING (true);
CREATE POLICY zones_helper_read ON public.zones FOR SELECT TO mapeo_authz USING (true);
CREATE POLICY cities_helper_read ON public.cities FOR SELECT TO mapeo_authz USING (true);
GRANT mapeo_authz TO postgres WITH INHERIT TRUE, SET TRUE;
CREATE OR REPLACE FUNCTION private.zone_allowed(target_zone uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
 SELECT private.active_actor() AND EXISTS (
  SELECT 1 FROM public.zones z JOIN public.cities c ON c.id=z.city_id
  WHERE z.id=target_zone AND z.active AND c.active
   AND (private.global_admin() OR EXISTS (
    SELECT 1 FROM private.user_zones uz WHERE uz.user_id=private.actor_uid() AND uz.zone_id=z.id
   ))
 );
$fn$;
CREATE FUNCTION private.supervises(target_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
 SELECT private.active_actor() AND EXISTS (
  SELECT 1 FROM private.user_access a
  JOIN private.supervisor_workers sw ON sw.supervisor_id=a.user_id
  JOIN private.user_access w ON w.user_id=sw.worker_id AND w.role_code='field'
  JOIN private.user_zones su ON su.user_id=a.user_id
  JOIN private.user_zones wu ON wu.user_id=sw.worker_id AND wu.zone_id=su.zone_id
  JOIN public.zones z ON z.id=su.zone_id AND z.active
  JOIN public.cities c ON c.id=z.city_id AND c.active
  WHERE a.user_id=private.actor_uid() AND a.role_code='supervisor'
   AND sw.worker_id=target_user AND sw.revoked_at IS NULL
 );
$fn$;
CREATE FUNCTION private.can_read_profile(target_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
 SELECT private.active_actor() AND (
  target_user=private.actor_uid() OR private.global_admin() OR private.supervises(target_user)
  OR EXISTS (
   SELECT 1 FROM private.user_access a
   JOIN private.user_zones uz ON uz.user_id=target_user
   WHERE a.user_id=private.actor_uid() AND a.role_code='admin' AND a.scope_mode='zones'
    AND private.zone_allowed(uz.zone_id)
  )
 );
$fn$;
GRANT CREATE ON SCHEMA private TO mapeo_authz;
ALTER FUNCTION private.supervises(uuid) OWNER TO mapeo_authz;
ALTER FUNCTION private.can_read_profile(uuid) OWNER TO mapeo_authz;
REVOKE CREATE ON SCHEMA private FROM mapeo_authz;
REVOKE ALL ON FUNCTION private.supervises(uuid), private.can_read_profile(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.supervises(uuid), private.can_read_profile(uuid) TO authenticated;
ALTER POLICY profiles_read ON public.profiles USING (private.can_read_profile(id));

CREATE ROLE mapeo_identity_admin NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT mapeo_identity_admin TO postgres WITH INHERIT TRUE, SET TRUE;
GRANT USAGE ON SCHEMA private, public TO mapeo_identity_admin;
GRANT EXECUTE ON FUNCTION private.actor_uid(),private.jwt_claims() TO mapeo_identity_admin;
GRANT EXECUTE ON FUNCTION private.global_admin(),private.active_actor() TO mapeo_identity_admin;
GRANT SELECT ON private.user_access,private.user_zones,private.supervisor_workers,public.profiles,public.zones,public.cities TO mapeo_identity_admin;
GRANT UPDATE(role_code,active,scope_mode,tokens_valid_after) ON private.user_access TO mapeo_identity_admin;
GRANT INSERT,DELETE ON private.user_zones TO mapeo_identity_admin;
GRANT INSERT ON private.supervisor_workers TO mapeo_identity_admin;
GRANT UPDATE(revoked_at) ON private.supervisor_workers TO mapeo_identity_admin;
CREATE POLICY access_admin_read ON private.user_access FOR SELECT TO mapeo_identity_admin USING (true);
CREATE POLICY access_admin_update ON private.user_access FOR UPDATE TO mapeo_identity_admin USING (true) WITH CHECK (true);
CREATE POLICY user_zones_admin ON private.user_zones FOR ALL TO mapeo_identity_admin USING (true) WITH CHECK (true);
CREATE POLICY supervision_admin_read ON private.supervisor_workers FOR SELECT TO mapeo_identity_admin USING (true);
CREATE POLICY supervision_admin_insert ON private.supervisor_workers FOR INSERT TO mapeo_identity_admin WITH CHECK (true);
CREATE POLICY supervision_admin_update ON private.supervisor_workers FOR UPDATE TO mapeo_identity_admin USING (true) WITH CHECK (true);
CREATE POLICY profiles_admin_read ON public.profiles FOR SELECT TO mapeo_identity_admin USING (true);
CREATE POLICY zones_admin_read ON public.zones FOR SELECT TO mapeo_identity_admin USING (true);
CREATE POLICY cities_admin_read ON public.cities FOR SELECT TO mapeo_identity_admin USING (true);

CREATE FUNCTION private.require_global_admin(reason text) RETURNS void
LANGUAGE plpgsql SET search_path = '' AS $fn$
BEGIN
 IF NOT private.global_admin() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operación no autorizada'; END IF;
 PERFORM pg_advisory_xact_lock(741923,1);
 -- Revalidar tras adquirir el bloqueo compartido por todas las mutaciones de acceso.
 IF NOT private.global_admin() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operación no autorizada'; END IF;
 IF reason IS NULL OR length(btrim(reason)) NOT BETWEEN 1 AND 500 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Motivo obligatorio (1–500 caracteres)';
 END IF;
 PERFORM set_config('app.audit_reason',btrim(reason),true);
END;
$fn$;

CREATE FUNCTION private.validate_supervision() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF (NEW.id,NEW.supervisor_id,NEW.worker_id,NEW.assigned_at) IS DISTINCT FROM (OLD.id,OLD.supervisor_id,OLD.worker_id,OLD.assigned_at)
   OR (OLD.revoked_at IS NOT NULL AND NEW.revoked_at IS DISTINCT FROM OLD.revoked_at) THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Vínculo histórico inmutable';
  END IF;
 END IF;
 IF NEW.revoked_at IS NULL AND NOT EXISTS (
  SELECT 1 FROM private.user_access s JOIN private.user_access w ON w.user_id=NEW.worker_id
  JOIN private.user_zones sz ON sz.user_id=s.user_id
  JOIN private.user_zones wz ON wz.user_id=w.user_id AND wz.zone_id=sz.zone_id
  JOIN public.zones z ON z.id=sz.zone_id AND z.active
  JOIN public.cities c ON c.id=z.city_id AND c.active
  WHERE s.user_id=NEW.supervisor_id AND s.role_code='supervisor' AND w.role_code='field'
   AND s.active AND w.active
 ) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Roles o territorio de supervisión incompatibles';
 END IF;
 RETURN NEW;
END;
$fn$;
CREATE TRIGGER supervision_guard BEFORE INSERT OR UPDATE ON private.supervisor_workers
 FOR EACH ROW EXECUTE FUNCTION private.validate_supervision();

CREATE FUNCTION public.admin_set_user_access(target_user uuid, new_role text, new_scope text, enabled boolean, zone_ids uuid[], reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
BEGIN
 PERFORM private.require_global_admin(reason);
 IF new_role IS NULL OR new_role NOT IN ('admin','supervisor','field') OR new_scope IS NULL OR new_scope NOT IN ('global','zones')
  OR enabled IS NULL OR zone_ids IS NULL OR (new_scope='global' AND new_role<>'admin')
  OR (new_scope='global' AND cardinality(zone_ids)<>0)
  OR (enabled AND new_scope='zones' AND cardinality(zone_ids)=0)
  OR cardinality(zone_ids)<>(SELECT count(DISTINCT z) FROM unnest(zone_ids) AS z) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Configuración de acceso inválida';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM private.user_access WHERE user_id=target_user) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Identidad no aprovisionada';
 END IF;
 IF EXISTS (SELECT 1 FROM unnest(zone_ids) AS given(id) WHERE NOT EXISTS (
   SELECT 1 FROM public.zones z JOIN public.cities c ON c.id=z.city_id WHERE z.id=given.id AND z.active AND c.active
 )) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Zona no disponible'; END IF;
 IF EXISTS (SELECT 1 FROM private.user_access WHERE user_id=target_user AND active AND role_code='admin' AND scope_mode='global')
  AND NOT (enabled AND new_role='admin' AND new_scope='global')
  AND NOT EXISTS (SELECT 1 FROM private.user_access WHERE user_id<>target_user AND active AND role_code='admin' AND scope_mode='global') THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Debe permanecer un administrador global activo';
 END IF;
 UPDATE private.user_access SET role_code=new_role,scope_mode=new_scope,active=enabled WHERE user_id=target_user;
 DELETE FROM private.user_zones WHERE user_id=target_user AND NOT (zone_id=ANY(zone_ids));
 INSERT INTO private.user_zones(user_id,zone_id) SELECT target_user,z FROM unnest(zone_ids) AS z
  ON CONFLICT(user_id,zone_id) DO NOTHING;
 -- Cerrar relaciones que dejan de ser coherentes. Desactivar al autor conserva historial.
 UPDATE private.supervisor_workers sw SET revoked_at=statement_timestamp()
 WHERE sw.revoked_at IS NULL AND target_user IN (sw.supervisor_id,sw.worker_id)
  AND NOT EXISTS (
   SELECT 1 FROM private.user_access s JOIN private.user_access w ON w.user_id=sw.worker_id
   JOIN private.user_zones sz ON sz.user_id=s.user_id JOIN private.user_zones wz ON wz.user_id=w.user_id AND wz.zone_id=sz.zone_id
   JOIN public.zones z ON z.id=sz.zone_id AND z.active JOIN public.cities c ON c.id=z.city_id AND c.active
   WHERE s.user_id=sw.supervisor_id AND s.role_code='supervisor' AND w.role_code='field'
  );
END;
$fn$;
CREATE FUNCTION public.admin_assign_supervisor(supervisor uuid,worker uuid,reason text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE link_id uuid;
BEGIN
 PERFORM private.require_global_admin(reason);
 -- Sin reasignación silenciosa: revocar explícitamente el vínculo anterior primero.
 INSERT INTO private.supervisor_workers(supervisor_id,worker_id) VALUES(supervisor,worker) RETURNING id INTO link_id;
 RETURN link_id;
END;
$fn$;
CREATE FUNCTION public.admin_revoke_supervision(link_id uuid,reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
BEGIN
 PERFORM private.require_global_admin(reason);
 UPDATE private.supervisor_workers SET revoked_at=statement_timestamp() WHERE id=link_id AND revoked_at IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Vínculo no vigente'; END IF;
END;
$fn$;
GRANT CREATE ON SCHEMA private,public TO mapeo_identity_admin;
ALTER FUNCTION private.require_global_admin(text) OWNER TO mapeo_identity_admin;
ALTER FUNCTION private.validate_supervision() OWNER TO mapeo_identity_admin;
ALTER FUNCTION public.admin_set_user_access(uuid,text,text,boolean,uuid[],text) OWNER TO mapeo_identity_admin;
ALTER FUNCTION public.admin_assign_supervisor(uuid,uuid,text) OWNER TO mapeo_identity_admin;
ALTER FUNCTION public.admin_revoke_supervision(uuid,text) OWNER TO mapeo_identity_admin;
REVOKE CREATE ON SCHEMA private,public FROM mapeo_identity_admin;
REVOKE ALL ON FUNCTION private.require_global_admin(text),private.validate_supervision(),
 public.admin_set_user_access(uuid,text,text,boolean,uuid[],text),public.admin_assign_supervisor(uuid,uuid,text),public.admin_revoke_supervision(uuid,text)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.admin_set_user_access(uuid,text,text,boolean,uuid[],text),public.admin_assign_supervisor(uuid,uuid,text),public.admin_revoke_supervision(uuid,text) TO authenticated;
GRANT mapeo_identity_admin,mapeo_authz,mapeo_audit_writer TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
