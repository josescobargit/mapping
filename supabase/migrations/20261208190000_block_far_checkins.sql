-- No se puede marcar entrada/salida lejos del local.
-- Si el local tiene coordenadas: se exige GPS y estar dentro de su radio (distancia <= radio).
-- La precisión del GPS no bloquea: un caso dudoso (distancia + precisión > radio) sigue
-- quedando como excepción para revisión, igual que una salida fuera de la ventana horaria.
-- Locales sin coordenadas: no se puede medir, se mantiene la excepción con motivo.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='60s';
CREATE OR REPLACE FUNCTION private.m04_gps(visit uuid, kind text, data jsonb, reason text, late boolean)
 RETURNS uuid LANGUAGE plpgsql SET search_path TO '' AS $function$
DECLARE snap jsonb;lat double precision;lon double precision;acc double precision;distance double precision;valid boolean;id uuid;avail text;has_store boolean;radius integer;BEGIN
 SELECT plan_snapshot INTO snap FROM public.visits WHERE visits.id=visit;
 IF jsonb_typeof(data) IS DISTINCT FROM 'object' OR data-ARRAY['latitude','longitude','accuracy','availability']<>'{}'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Datos GPS inválidos';END IF;
 avail:=data->>'availability';IF avail IS NULL OR avail NOT IN('ok','denied','unavailable','timeout') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Estado GPS inválido';END IF;
 IF avail='ok' THEN
 IF jsonb_typeof(data->'latitude') IS DISTINCT FROM 'number' OR jsonb_typeof(data->'longitude') IS DISTINCT FROM 'number' OR jsonb_typeof(data->'accuracy') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Coordenadas/precisión requeridas';END IF;
 lat:=(data->>'latitude')::double precision;lon:=(data->>'longitude')::double precision;acc:=(data->>'accuracy')::double precision;
 IF NOT(lat BETWEEN -90 AND 90 AND lon BETWEEN -180 AND 180 AND acc BETWEEN 0 AND 1000000) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Coordenadas/precisión fuera de rango';END IF;
 ELSE IF data->>'latitude' IS NOT NULL OR data->>'longitude' IS NOT NULL OR data->>'accuracy' IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='GPS no disponible sin coordenadas inventadas';END IF;END IF;
 has_store:=snap->>'latitude' IS NOT NULL AND snap->>'longitude' IS NOT NULL;
 radius:=(snap->>'radius')::integer;
 IF has_store AND avail<>'ok' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Para marcar necesitas el GPS activo. Activa la ubicación del teléfono y vuelve a intentar.';
 END IF;
 IF lat IS NOT NULL AND has_store THEN distance:=6371000*2*asin(sqrt(least(1.0,power(sin(radians(lat-(snap->>'latitude')::double precision)/2),2)+cos(radians(lat))*cos(radians((snap->>'latitude')::double precision))*power(sin(radians(lon-(snap->>'longitude')::double precision)/2),2))));END IF;
 IF distance IS NOT NULL AND distance>radius THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE=format('Estás a %s m del local. Para marcar debes estar a menos de %s m.',round(distance)::bigint,radius);
 END IF;
 valid:=coalesce(distance+acc<=radius,false) AND NOT late AND current_setting('app.m07_offline',true) IS DISTINCT FROM 'true';
 IF NOT valid AND(reason IS NULL OR length(btrim(reason)) NOT BETWEEN 1 AND 500) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Ubicación no verificable (precisión, coordenadas o ventana): indica motivo de excepción';END IF;
 INSERT INTO public.gps_events(visit_id,kind,latitude,longitude,accuracy_m,availability,distance_m,verified) VALUES(visit,kind,lat,lon,acc,avail,distance,valid) RETURNING gps_events.id INTO id;
 IF NOT valid THEN INSERT INTO public.gps_exceptions(gps_event_id,reason) VALUES(id,btrim(reason));END IF;RETURN id;
END;$function$;
COMMIT;
