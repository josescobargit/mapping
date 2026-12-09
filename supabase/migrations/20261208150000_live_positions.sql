-- Ubicación en tiempo real del personal de campo (impulsadoras).
-- Se guarda solo la última posición de cada persona (sin historial de recorridos).
-- La envía la app de campo mientras la sesión está abierta; la ven supervisores y
-- administradores dentro de sus zonas (global: todos).
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='60s';
CREATE TABLE private.worker_positions(
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 latitude double precision NOT NULL CHECK(latitude BETWEEN -90 AND 90),
 longitude double precision NOT NULL CHECK(longitude BETWEEN -180 AND 180),
 accuracy_m double precision CHECK(accuracy_m IS NULL OR accuracy_m >= 0),
 received_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
ALTER TABLE private.worker_positions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.worker_positions FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.report_position(latitude double precision,longitude double precision,accuracy double precision) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE actor uuid:=private.actor_uid();
BEGIN
 IF NOT private.active_actor() OR NOT EXISTS(SELECT 1 FROM private.user_access WHERE user_id=actor AND role_code='field') THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo personal de campo activo';
 END IF;
 IF latitude IS NULL OR longitude IS NULL OR latitude NOT BETWEEN -90 AND 90 OR longitude NOT BETWEEN -180 AND 180 OR (accuracy IS NOT NULL AND (accuracy < 0 OR accuracy > 100000)) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Ubicación inválida';
 END IF;
 INSERT INTO private.worker_positions(user_id,latitude,longitude,accuracy_m,received_at)
 VALUES(actor,report_position.latitude,report_position.longitude,accuracy,statement_timestamp())
 ON CONFLICT(user_id) DO UPDATE SET latitude=EXCLUDED.latitude,longitude=EXCLUDED.longitude,accuracy_m=EXCLUDED.accuracy_m,received_at=EXCLUDED.received_at;
END;$f$;

CREATE FUNCTION public.team_positions() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE actor uuid:=private.actor_uid(); is_global boolean;
BEGIN
 IF NOT private.active_actor() OR NOT EXISTS(SELECT 1 FROM private.user_access WHERE user_id=actor AND role_code IN('admin','supervisor')) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo supervisión o administración';
 END IF;
 is_global:=private.global_admin();
 RETURN jsonb_build_object('as_of',statement_timestamp(),'workers',(SELECT coalesce(jsonb_agg(row ORDER BY row->>'full_name'),'[]') FROM (
  SELECT jsonb_build_object(
   'id',a.user_id,'full_name',coalesce(nullif(p.full_name,''),'Sin nombre'),
   'zones',(SELECT coalesce(jsonb_agg(z.name ORDER BY z.name),'[]') FROM private.user_zones uz JOIN public.zones z ON z.id=uz.zone_id WHERE uz.user_id=a.user_id),
   'latitude',w.latitude,'longitude',w.longitude,'accuracy_m',w.accuracy_m,'received_at',w.received_at,
   'visit_store',(SELECT v.plan_snapshot->>'name' FROM public.visits v WHERE v.worker_id=a.user_id AND v.state='checked_in' ORDER BY v.checkin_at DESC LIMIT 1)
  ) AS row
  FROM private.user_access a JOIN public.profiles p ON p.id=a.user_id
  LEFT JOIN private.worker_positions w ON w.user_id=a.user_id
  WHERE a.active AND a.role_code='field'
   AND (is_global OR EXISTS(SELECT 1 FROM private.user_zones mine JOIN private.user_zones theirs ON theirs.zone_id=mine.zone_id WHERE mine.user_id=actor AND theirs.user_id=a.user_id))
 ) t));
END;$f$;

REVOKE ALL ON FUNCTION public.report_position(double precision,double precision,double precision),public.team_positions() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.report_position(double precision,double precision,double precision),public.team_positions() TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
