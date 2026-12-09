-- La impulsadora marca un punto (local) donde está parada. Aparece de inmediato.
-- * Solo personal de campo activo; la ubicación viene del GPS del teléfono.
-- * Zona: la única asignada, o la elegida entre las suyas.
-- * Rechaza GPS poco preciso (> 100 m) y puntos duplicados (otro local activo a < 25 m).
-- * La impulsadora queda con acceso al local que marcó.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='60s';
CREATE FUNCTION public.field_mark_point(name text,latitude double precision,longitude double precision,accuracy double precision,zone uuid,operation_key uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE actor uuid:=private.actor_uid(); target_zone uuid:=zone; result uuid; near record;
BEGIN
 IF NOT private.active_actor() OR NOT EXISTS(SELECT 1 FROM private.user_access WHERE user_id=actor AND role_code='field') THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo personal de campo activo puede marcar puntos';
 END IF;
 IF operation_key IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Falta identificador de operación'; END IF;
 SELECT id INTO result FROM public.stores WHERE created_by=actor AND creation_key=operation_key;
 IF FOUND THEN RETURN result; END IF; -- reintento del mismo envío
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
 SELECT s.name,round(6371000*2*asin(sqrt(least(1.0,power(sin(radians(field_mark_point.latitude-s.latitude)/2),2)+cos(radians(field_mark_point.latitude))*cos(radians(s.latitude))*power(sin(radians(field_mark_point.longitude-s.longitude)/2),2))))) AS meters
 INTO near FROM public.stores s
 WHERE s.active AND s.latitude IS NOT NULL AND s.latitude BETWEEN field_mark_point.latitude-0.001 AND field_mark_point.latitude+0.001 AND s.longitude BETWEEN field_mark_point.longitude-0.001 AND field_mark_point.longitude+0.001
 ORDER BY 2 LIMIT 1;
 IF FOUND AND near.meters < 25 THEN
  RAISE EXCEPTION USING ERRCODE='23505',MESSAGE=format('Ya hay un punto a %s m: «%s». No se marcó otro.',near.meters,near.name);
 END IF;
 PERFORM set_config('app.audit_reason','Punto marcado en campo por GPS',true);
 INSERT INTO public.stores(zone_id,name,address,latitude,longitude,active,created_by,creation_key)
 VALUES(target_zone,btrim(name),format('Marcado en campo (GPS ±%s m)',round(accuracy)),field_mark_point.latitude,field_mark_point.longitude,true,actor,operation_key) RETURNING id INTO result;
 INSERT INTO private.store_access_grants(user_id,store_id,granted_by,reason) VALUES(actor,result,actor,'Punto marcado por la impulsadora');
 RETURN result;
END;$f$;

-- Todos los puntos del ámbito para el mapa de operaciones, con quién y cuándo se marcaron.
CREATE FUNCTION public.team_points() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE actor uuid:=private.actor_uid(); is_global boolean;
BEGIN
 IF NOT private.active_actor() OR NOT EXISTS(SELECT 1 FROM private.user_access WHERE user_id=actor AND role_code IN('admin','supervisor')) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo supervisión o administración';
 END IF;
 is_global:=private.global_admin();
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object(
   'id',s.id,'name',s.name,'latitude',s.latitude,'longitude',s.longitude,'created_at',s.created_at,
   'zone',z.name,'marked_by',coalesce(nullif(p.full_name,''),'Sin nombre'),'marked_in_field',a.role_code='field'
  ) ORDER BY s.created_at DESC),'[]')
  FROM public.stores s JOIN public.zones z ON z.id=s.zone_id
  LEFT JOIN public.profiles p ON p.id=s.created_by LEFT JOIN private.user_access a ON a.user_id=s.created_by
  WHERE s.active AND s.latitude IS NOT NULL
   AND (is_global OR EXISTS(SELECT 1 FROM private.user_zones u WHERE u.user_id=actor AND u.zone_id=s.zone_id)));
END;$f$;

REVOKE ALL ON FUNCTION public.field_mark_point(text,double precision,double precision,double precision,uuid,uuid),public.team_points() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.field_mark_point(text,double precision,double precision,double precision,uuid,uuid),public.team_points() TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
