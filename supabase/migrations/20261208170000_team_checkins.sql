-- Marcaciones GPS (entrada/salida de visitas) para el mapa único de supervisión.
-- Reutiliza el permiso de lectura de visitas M04: cada quien ve solo lo que ya podía ver.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='60s';
CREATE FUNCTION public.team_checkins(from_date date,to_date date) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE actor uuid:=private.actor_uid();
BEGIN
 IF NOT private.active_actor() OR NOT EXISTS(SELECT 1 FROM private.user_access WHERE user_id=actor AND role_code IN('admin','supervisor')) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo supervisión o administración';
 END IF;
 IF from_date IS NULL OR to_date IS NULL OR to_date<from_date OR to_date-from_date>93 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Período inválido (máximo 93 días)';
 END IF;
 RETURN (SELECT coalesce(jsonb_agg(row ORDER BY row->>'recorded_at' DESC),'[]') FROM (
  SELECT jsonb_build_object(
   'id',g.id,'kind',g.kind,'latitude',g.latitude,'longitude',g.longitude,'accuracy_m',g.accuracy_m,
   'distance_m',g.distance_m,'verified',g.verified,'recorded_at',g.recorded_at,
   'worker_name',coalesce(nullif(p.full_name,''),'Sin nombre'),'store_name',v.plan_snapshot->>'name',
   'store_latitude',(v.plan_snapshot->>'latitude')::double precision,'store_longitude',(v.plan_snapshot->>'longitude')::double precision,
   'radius_m',(v.plan_snapshot->>'radius')::integer,'assignment_id',v.assignment_id
  ) AS row
  FROM public.gps_events g JOIN public.visits v ON v.id=g.visit_id JOIN public.profiles p ON p.id=v.worker_id
  WHERE g.latitude IS NOT NULL AND g.longitude IS NOT NULL
   AND (g.recorded_at AT TIME ZONE 'America/Guayaquil')::date BETWEEN from_date AND to_date
   AND private.m04_read(v.id)
  ORDER BY g.recorded_at DESC LIMIT 1000
 ) t);
END;$f$;
REVOKE ALL ON FUNCTION public.team_checkins(date,date) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.team_checkins(date,date) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
