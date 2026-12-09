-- Cada «Marcar punto» es una visita. Si ya hay un punto a < 25 m, la visita se suma a ese
-- lugar (no se crea otro) y el mapa señala los lugares con más de una visita.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='60s';

CREATE TABLE private.point_visits(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 store_id uuid NOT NULL REFERENCES public.stores(id),
 user_id uuid NOT NULL REFERENCES auth.users(id),
 latitude double precision NOT NULL CHECK(latitude BETWEEN -90 AND 90),
 longitude double precision NOT NULL CHECK(longitude BETWEEN -180 AND 180),
 accuracy_m double precision CHECK(accuracy_m >= 0),
 visited_at timestamptz NOT NULL DEFAULT statement_timestamp(),
 operation_key uuid NOT NULL,
 UNIQUE(user_id,operation_key)
);
CREATE INDEX point_visits_store ON private.point_visits(store_id,visited_at DESC);
REVOKE ALL ON private.point_visits FROM PUBLIC,anon,authenticated,service_role;

-- Los puntos ya marcados en campo cuentan como su primera visita.
INSERT INTO private.point_visits(store_id,user_id,latitude,longitude,visited_at,operation_key)
SELECT s.id,s.created_by,s.latitude,s.longitude,s.created_at,s.creation_key
FROM public.stores s JOIN private.user_access a ON a.user_id=s.created_by AND a.role_code='field'
WHERE s.latitude IS NOT NULL;

DROP FUNCTION public.field_mark_point(text,double precision,double precision,double precision,uuid,uuid);
CREATE FUNCTION public.field_mark_point(name text,latitude double precision,longitude double precision,accuracy double precision,zone uuid,operation_key uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE actor uuid:=private.actor_uid(); target_zone uuid:=zone; target uuid; near record; is_repeat boolean:=false;
BEGIN
 IF NOT private.active_actor() OR NOT EXISTS(SELECT 1 FROM private.user_access WHERE user_id=actor AND role_code='field') THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo personal de campo activo puede marcar puntos';
 END IF;
 IF operation_key IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Falta identificador de operación'; END IF;
 SELECT v.store_id INTO target FROM private.point_visits v WHERE v.user_id=actor AND v.operation_key=field_mark_point.operation_key;
 IF FOUND THEN -- reintento del mismo envío
  RETURN (SELECT jsonb_build_object('id',s.id,'name',s.name,'visits',(SELECT count(*) FROM private.point_visits WHERE store_id=s.id),'repeat',(SELECT count(*) FROM private.point_visits WHERE store_id=s.id)>1) FROM public.stores s WHERE s.id=target);
 END IF;
 IF name IS NULL OR length(btrim(name)) NOT BETWEEN 1 AND 160 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Escribe el nombre del local'; END IF;
 IF latitude IS NULL OR longitude IS NULL OR latitude NOT BETWEEN -90 AND 90 OR longitude NOT BETWEEN -180 AND 180 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Para marcar un punto necesitas el GPS activo';
 END IF;
 IF accuracy IS NULL OR accuracy < 0 OR accuracy > 100 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE=format('El GPS está poco preciso (±%s m). Espera unos segundos, de preferencia al aire libre, y vuelve a tomar la ubicación.',coalesce(round(accuracy)::text,'?'));
 END IF;
 IF target_zone IS NULL THEN
  SELECT CASE WHEN count(*)=1 THEN min(u.zone_id::text)::uuid END INTO target_zone
  FROM private.user_zones u JOIN public.zones z ON z.id=u.zone_id AND z.active JOIN public.cities c ON c.id=z.city_id AND c.active WHERE u.user_id=actor;
  IF target_zone IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Elige la zona del punto'; END IF;
 ELSIF NOT EXISTS(SELECT 1 FROM private.user_zones u JOIN public.zones z ON z.id=u.zone_id AND z.active JOIN public.cities c ON c.id=z.city_id AND c.active WHERE u.user_id=actor AND u.zone_id=target_zone) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Esa zona no está asignada a ti';
 END IF;
 PERFORM pg_advisory_xact_lock(741923,2);
 SELECT s.id,round(6371000*2*asin(sqrt(least(1.0,power(sin(radians(field_mark_point.latitude-s.latitude)/2),2)+cos(radians(field_mark_point.latitude))*cos(radians(s.latitude))*power(sin(radians(field_mark_point.longitude-s.longitude)/2),2))))) AS meters
 INTO near FROM public.stores s
 WHERE s.active AND s.latitude IS NOT NULL AND s.latitude BETWEEN field_mark_point.latitude-0.001 AND field_mark_point.latitude+0.001 AND s.longitude BETWEEN field_mark_point.longitude-0.001 AND field_mark_point.longitude+0.001
 ORDER BY 2 LIMIT 1;
 PERFORM set_config('app.audit_reason','Punto marcado en campo por GPS',true);
 IF FOUND AND near.meters < 25 THEN
  target:=near.id; is_repeat:=true;
 ELSE
  INSERT INTO public.stores(zone_id,name,address,latitude,longitude,active,created_by,creation_key)
  VALUES(target_zone,btrim(name),format('Marcado en campo (GPS ±%s m)',round(accuracy)),field_mark_point.latitude,field_mark_point.longitude,true,actor,field_mark_point.operation_key) RETURNING id INTO target;
 END IF;
 INSERT INTO private.store_access_grants(user_id,store_id,granted_by,reason) VALUES(actor,target,actor,'Punto marcado por la impulsadora')
 ON CONFLICT(user_id,store_id) WHERE revoked_at IS NULL DO NOTHING;
 INSERT INTO private.point_visits(store_id,user_id,latitude,longitude,accuracy_m,operation_key)
 VALUES(target,actor,field_mark_point.latitude,field_mark_point.longitude,accuracy,field_mark_point.operation_key);
 RETURN (SELECT jsonb_build_object('id',s.id,'name',s.name,'visits',(SELECT count(*) FROM private.point_visits WHERE store_id=s.id),'repeat',is_repeat) FROM public.stores s WHERE s.id=target);
END;$f$;

-- Puntos del ámbito con sus visitas (las 5 últimas: quién y cuándo).
CREATE OR REPLACE FUNCTION public.team_points() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE actor uuid:=private.actor_uid(); is_global boolean;
BEGIN
 IF NOT private.active_actor() OR NOT EXISTS(SELECT 1 FROM private.user_access WHERE user_id=actor AND role_code IN('admin','supervisor')) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo supervisión o administración';
 END IF;
 is_global:=private.global_admin();
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object(
   'id',s.id,'name',s.name,'latitude',s.latitude,'longitude',s.longitude,'created_at',s.created_at,
   'zone',z.name,'marked_by',coalesce(nullif(p.full_name,''),'Sin nombre'),'marked_in_field',a.role_code='field',
   'visits',(SELECT count(*) FROM private.point_visits v WHERE v.store_id=s.id),
   'last_visits',(SELECT coalesce(jsonb_agg(jsonb_build_object('by',coalesce(nullif(vp.full_name,''),'Sin nombre'),'at',lv.visited_at) ORDER BY lv.visited_at DESC),'[]')
     FROM (SELECT * FROM private.point_visits v WHERE v.store_id=s.id ORDER BY v.visited_at DESC LIMIT 5) lv LEFT JOIN public.profiles vp ON vp.id=lv.user_id)
  ) ORDER BY s.created_at DESC),'[]')
  FROM public.stores s JOIN public.zones z ON z.id=s.zone_id
  LEFT JOIN public.profiles p ON p.id=s.created_by LEFT JOIN private.user_access a ON a.user_id=s.created_by
  WHERE s.active AND s.latitude IS NOT NULL
   AND (is_global OR EXISTS(SELECT 1 FROM private.user_zones u WHERE u.user_id=actor AND u.zone_id=s.zone_id)));
END;$f$;

REVOKE ALL ON FUNCTION public.field_mark_point(text,double precision,double precision,double precision,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.field_mark_point(text,double precision,double precision,double precision,uuid,uuid) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
