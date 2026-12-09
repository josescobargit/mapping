-- Detalle de cada visita marcada por la impulsadora (como en la versión 2.0):
-- farmacia independiente / de cadena / otra cadena, nombre, dirección, productos con disponibilidad,
-- actividades realizadas, observación (categoría + nota) y hasta 5 fotos privadas.
-- Los catálogos (productos, actividades, categorías) los administra el admin global; las cadenas
-- reutilizan public.chains.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='60s';

CREATE TABLE private.point_catalog(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kind text NOT NULL CHECK(kind IN('product','activity','category')),
 name text NOT NULL CHECK(length(btrim(name)) BETWEEN 1 AND 160),
 variant text NOT NULL DEFAULT '' CHECK(length(variant)<=160),
 presentation text NOT NULL DEFAULT '' CHECK(length(presentation)<=160),
 active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE UNIQUE INDEX point_catalog_unique ON private.point_catalog(kind,lower(btrim(name)),lower(btrim(variant)),lower(btrim(presentation)));

ALTER TABLE public.stores ADD COLUMN chain_proposal text CHECK(chain_proposal IS NULL OR length(btrim(chain_proposal)) BETWEEN 2 AND 160);

ALTER TABLE private.point_visits
 ADD COLUMN category_id uuid REFERENCES private.point_catalog(id),
 ADD COLUMN note text NOT NULL DEFAULT '' CHECK(length(note)<=2000);

CREATE TABLE private.point_visit_products(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 visit_id uuid NOT NULL REFERENCES private.point_visits(id) ON DELETE CASCADE,
 product_id uuid REFERENCES private.point_catalog(id),
 proposal_name text CHECK(proposal_name IS NULL OR length(btrim(proposal_name)) BETWEEN 2 AND 160),
 proposal_variant text NOT NULL DEFAULT '' CHECK(length(proposal_variant)<=160),
 proposal_presentation text NOT NULL DEFAULT '' CHECK(length(proposal_presentation)<=160),
 availability text NOT NULL CHECK(availability IN('disponible','agotado','no_comercializa')),
 CHECK((product_id IS NULL)<>(proposal_name IS NULL))
);
CREATE UNIQUE INDEX point_visit_products_once ON private.point_visit_products(visit_id,product_id) WHERE product_id IS NOT NULL;
CREATE TABLE private.point_visit_activities(
 visit_id uuid NOT NULL REFERENCES private.point_visits(id) ON DELETE CASCADE,
 activity_id uuid NOT NULL REFERENCES private.point_catalog(id),
 PRIMARY KEY(visit_id,activity_id)
);
CREATE TABLE private.point_photos(
 path text PRIMARY KEY,
 visit_id uuid NOT NULL REFERENCES private.point_visits(id) ON DELETE CASCADE,
 uploaded_by uuid NOT NULL REFERENCES auth.users(id),
 position smallint NOT NULL CHECK(position BETWEEN 1 AND 5)
);
REVOKE ALL ON private.point_catalog,private.point_visit_products,private.point_visit_activities,private.point_photos FROM PUBLIC,anon,authenticated,service_role;

-- ---------- Catálogo ----------
CREATE FUNCTION public.point_catalog(include_inactive boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE all_items boolean;
BEGIN
 IF NOT private.active_actor() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sesión no autorizada'; END IF;
 all_items:=coalesce(include_inactive,false) AND private.global_admin();
 RETURN jsonb_build_object(
  'products',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'variant',variant,'presentation',presentation,'active',active) ORDER BY lower(name),lower(variant),lower(presentation)),'[]') FROM private.point_catalog WHERE kind='product' AND (active OR all_items)),
  'activities',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'active',active) ORDER BY lower(name)),'[]') FROM private.point_catalog WHERE kind='activity' AND (active OR all_items)),
  'categories',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'active',active) ORDER BY lower(name)),'[]') FROM private.point_catalog WHERE kind='category' AND (active OR all_items)),
  'chains',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'active',active) ORDER BY lower(name)),'[]') FROM public.chains WHERE active OR all_items));
END;$f$;

CREATE FUNCTION public.point_catalog_save(target uuid,kind text,name text,variant text,presentation text,enabled boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE result uuid;
BEGIN
 IF NOT private.active_actor() OR NOT private.global_admin() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo el administrador global edita el catálogo'; END IF;
 IF kind NOT IN('product','activity','category') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Tipo de catálogo inválido'; END IF;
 IF name IS NULL OR length(btrim(name)) NOT BETWEEN 1 AND 160 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Escribe el nombre'; END IF;
 BEGIN
  IF target IS NULL THEN
   INSERT INTO private.point_catalog(kind,name,variant,presentation,active) VALUES(kind,btrim(name),btrim(coalesce(variant,'')),btrim(coalesce(presentation,'')),coalesce(enabled,true)) RETURNING id INTO result;
  ELSE
   UPDATE private.point_catalog c SET name=btrim(point_catalog_save.name),variant=btrim(coalesce(point_catalog_save.variant,'')),presentation=btrim(coalesce(point_catalog_save.presentation,'')),active=coalesce(enabled,c.active)
   WHERE c.id=target AND c.kind=point_catalog_save.kind RETURNING c.id INTO result;
   IF result IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Elemento no encontrado'; END IF;
  END IF;
 EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Ya existe un elemento con ese nombre';
 END;
 RETURN result;
END;$f$;

-- ---------- Campo ----------
-- Punto existente a menos de 25 m (para avisar antes de guardar que el lugar ya está registrado).
CREATE FUNCTION private.point_near(lat double precision,lon double precision) RETURNS TABLE(id uuid,meters integer)
LANGUAGE sql STABLE SET search_path='' AS $f$
 SELECT s.id,round(6371000*2*asin(sqrt(least(1.0,power(sin(radians(lat-s.latitude)/2),2)+cos(radians(lat))*cos(radians(s.latitude))*power(sin(radians(lon-s.longitude)/2),2)))))::integer
 FROM public.stores s
 WHERE s.active AND s.latitude IS NOT NULL AND s.latitude BETWEEN lat-0.001 AND lat+0.001 AND s.longitude BETWEEN lon-0.001 AND lon+0.001
 ORDER BY 2 LIMIT 1;
$f$;

CREATE FUNCTION public.field_point_near(latitude double precision,longitude double precision) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE near record;
BEGIN
 IF NOT private.active_actor() OR NOT EXISTS(SELECT 1 FROM private.user_access WHERE user_id=private.actor_uid() AND role_code='field') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo personal de campo'; END IF;
 SELECT * INTO near FROM private.point_near(latitude,longitude);
 IF NOT FOUND OR near.meters>=25 THEN RETURN NULL; END IF;
 RETURN (SELECT jsonb_build_object('id',s.id,'name',s.name,'meters',near.meters,'chain',coalesce(c.name,s.chain_proposal,'Independiente'),'address',s.address,
  'visits',(SELECT count(*) FROM private.point_visits v WHERE v.store_id=s.id)) FROM public.stores s LEFT JOIN public.chains c ON c.id=s.chain_id WHERE s.id=near.id);
END;$f$;

DROP FUNCTION public.field_mark_point(text,double precision,double precision,double precision,uuid,uuid);

CREATE FUNCTION public.field_save_visit(data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE actor uuid:=private.actor_uid(); key uuid; lat double precision; lon double precision; acc double precision;
 target_zone uuid; target uuid; visit uuid; near record; is_repeat boolean:=false; item jsonb; n integer:=0;
 chain_kind text; chain uuid; proposal text; category uuid; photo text;
BEGIN
 IF NOT private.active_actor() OR NOT EXISTS(SELECT 1 FROM private.user_access WHERE user_id=actor AND role_code='field') THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo personal de campo activo puede registrar visitas';
 END IF;
 IF jsonb_typeof(data)<>'object' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Datos inválidos'; END IF;
 BEGIN key:=(data->>'operation_key')::uuid; lat:=(data->>'latitude')::double precision; lon:=(data->>'longitude')::double precision; acc:=(data->>'accuracy')::double precision;
 EXCEPTION WHEN others THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Datos inválidos'; END;
 IF key IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Falta identificador de operación'; END IF;
 SELECT v.store_id INTO target FROM private.point_visits v WHERE v.user_id=actor AND v.operation_key=key;
 IF FOUND THEN -- reintento del mismo envío
  RETURN (SELECT jsonb_build_object('id',s.id,'name',s.name,'visits',(SELECT count(*) FROM private.point_visits WHERE store_id=s.id),'repeat',(SELECT count(*) FROM private.point_visits WHERE store_id=s.id)>1) FROM public.stores s WHERE s.id=target);
 END IF;
 IF lat IS NULL OR lon IS NULL OR lat NOT BETWEEN -90 AND 90 OR lon NOT BETWEEN -180 AND 180 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Para registrar la visita necesitas el GPS activo'; END IF;
 IF acc IS NULL OR acc<0 OR acc>100 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE=format('El GPS está poco preciso (±%s m). Espera unos segundos, de preferencia al aire libre, y vuelve a intentar.',coalesce(round(acc)::text,'?'));
 END IF;
 -- Zona: la única asignada o la elegida entre las suyas.
 target_zone:=nullif(data->>'zone','')::uuid;
 IF target_zone IS NULL THEN
  SELECT CASE WHEN count(*)=1 THEN min(u.zone_id::text)::uuid END INTO target_zone
  FROM private.user_zones u JOIN public.zones z ON z.id=u.zone_id AND z.active JOIN public.cities c ON c.id=z.city_id AND c.active WHERE u.user_id=actor;
  IF target_zone IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Elige la zona'; END IF;
 ELSIF NOT EXISTS(SELECT 1 FROM private.user_zones u JOIN public.zones z ON z.id=u.zone_id AND z.active WHERE u.user_id=actor AND u.zone_id=target_zone) THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Esa zona no está asignada a ti';
 END IF;
 -- Observación.
 category:=nullif(data->>'category_id','')::uuid;
 IF category IS NOT NULL AND NOT EXISTS(SELECT 1 FROM private.point_catalog WHERE id=category AND kind='category' AND active) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Categoría de observación inválida'; END IF;
 IF length(coalesce(data->>'note',''))>2000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='La nota admite hasta 2000 caracteres'; END IF;
 IF jsonb_array_length(coalesce(data->'photos','[]'))>5 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Máximo 5 fotos por visita'; END IF;

 PERFORM pg_advisory_xact_lock(741923,2);
 PERFORM set_config('app.audit_reason','Visita registrada en campo por GPS',true);
 SELECT * INTO near FROM private.point_near(lat,lon);
 IF FOUND AND near.meters<25 THEN
  target:=near.id; is_repeat:=true;
 ELSE
  IF length(btrim(coalesce(data->>'name',''))) NOT BETWEEN 1 AND 160 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Escribe el nombre de la farmacia'; END IF;
  chain_kind:=coalesce(data->>'chain_kind','independent');
  IF chain_kind='chain' THEN
   chain:=nullif(data->>'chain_id','')::uuid;
   IF chain IS NULL OR NOT EXISTS(SELECT 1 FROM public.chains WHERE id=chain AND active) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Elige la cadena'; END IF;
  ELSIF chain_kind='other' THEN
   proposal:=btrim(coalesce(data->>'chain_proposal',''));
   IF length(proposal) NOT BETWEEN 2 AND 160 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Escribe el nombre de la cadena'; END IF;
  ELSIF chain_kind<>'independent' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Indica si es independiente o de una cadena';
  END IF;
  IF length(coalesce(data->>'address',''))>500 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='La dirección admite hasta 500 caracteres'; END IF;
  INSERT INTO public.stores(zone_id,chain_id,chain_proposal,name,address,latitude,longitude,active,created_by,creation_key)
  VALUES(target_zone,chain,proposal,btrim(data->>'name'),coalesce(nullif(btrim(coalesce(data->>'address','')),''),format('Marcado en campo (GPS ±%s m)',round(acc))),lat,lon,true,actor,key) RETURNING id INTO target;
 END IF;
 INSERT INTO private.store_access_grants(user_id,store_id,granted_by,reason) VALUES(actor,target,actor,'Punto marcado por la impulsadora')
 ON CONFLICT(user_id,store_id) WHERE revoked_at IS NULL DO NOTHING;
 INSERT INTO private.point_visits(store_id,user_id,latitude,longitude,accuracy_m,operation_key,category_id,note)
 VALUES(target,actor,lat,lon,acc,key,category,btrim(coalesce(data->>'note',''))) RETURNING id INTO visit;
 -- Productos revisados.
 FOR item IN SELECT * FROM jsonb_array_elements(coalesce(data->'products','[]')) LOOP
  IF coalesce(item->>'availability','') NOT IN('disponible','agotado','no_comercializa') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Elige la disponibilidad de cada producto marcado'; END IF;
  IF nullif(item->>'product_id','') IS NOT NULL THEN
   IF NOT EXISTS(SELECT 1 FROM private.point_catalog WHERE id=(item->>'product_id')::uuid AND kind='product' AND active) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Producto inválido'; END IF;
   INSERT INTO private.point_visit_products(visit_id,product_id,availability) VALUES(visit,(item->>'product_id')::uuid,item->>'availability') ON CONFLICT DO NOTHING;
  ELSE
   IF length(btrim(coalesce(item->>'name',''))) NOT BETWEEN 2 AND 160 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Escribe el nombre del producto propuesto'; END IF;
   INSERT INTO private.point_visit_products(visit_id,proposal_name,proposal_variant,proposal_presentation,availability)
   VALUES(visit,btrim(item->>'name'),left(btrim(coalesce(item->>'variant','')),160),left(btrim(coalesce(item->>'presentation','')),160),item->>'availability');
  END IF;
 END LOOP;
 -- Actividades.
 FOR item IN SELECT * FROM jsonb_array_elements(coalesce(data->'activity_ids','[]')) LOOP
  IF NOT EXISTS(SELECT 1 FROM private.point_catalog WHERE id=(item#>>'{}')::uuid AND kind='activity' AND active) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Actividad inválida'; END IF;
  INSERT INTO private.point_visit_activities(visit_id,activity_id) VALUES(visit,(item#>>'{}')::uuid) ON CONFLICT DO NOTHING;
 END LOOP;
 -- Fotos ya subidas a puntos/<usuario>/<operación>/<n>.<ext>.
 FOR photo IN SELECT jsonb_array_elements_text(coalesce(data->'photos','[]')) LOOP
  n:=n+1;
  IF photo !~ ('^puntos/'||actor::text||'/'||key::text||'/[1-5]\.(jpg|png|webp)$') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Foto inválida'; END IF;
  INSERT INTO private.point_photos(path,visit_id,uploaded_by,position) VALUES(photo,visit,actor,n);
 END LOOP;
 RETURN (SELECT jsonb_build_object('id',s.id,'name',s.name,'visits',(SELECT count(*) FROM private.point_visits WHERE store_id=s.id),'repeat',is_repeat) FROM public.stores s WHERE s.id=target);
END;$f$;

-- Acceso a fotos en Storage: la impulsadora sube a su carpeta; leen ella, el admin global y
-- admin/supervisor de la zona del punto.
CREATE FUNCTION private.point_photo_access(path text,writing boolean) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT CASE WHEN writing THEN
   private.active_actor() AND EXISTS(SELECT 1 FROM private.user_access WHERE user_id=private.actor_uid() AND role_code='field')
   AND path ~ ('^puntos/'||private.actor_uid()::text||'/[0-9a-f-]{36}/[1-5]\.(jpg|png|webp)$')
 ELSE
   private.active_actor() AND EXISTS(SELECT 1 FROM private.point_photos p JOIN private.point_visits v ON v.id=p.visit_id JOIN public.stores s ON s.id=v.store_id
    WHERE p.path=point_photo_access.path AND (p.uploaded_by=private.actor_uid() OR private.global_admin()
     OR (EXISTS(SELECT 1 FROM private.user_access a WHERE a.user_id=private.actor_uid() AND a.role_code IN('admin','supervisor'))
         AND EXISTS(SELECT 1 FROM private.user_zones u WHERE u.user_id=private.actor_uid() AND u.zone_id=s.zone_id))))
 END
$f$;

-- ---------- Mapa ----------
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
   'zone',z.name,'address',s.address,'chain',coalesce(ch.name,s.chain_proposal,'Independiente'),
   'marked_by',coalesce(nullif(p.full_name,''),'Sin nombre'),'marked_in_field',a.role_code='field',
   'visits',(SELECT count(*) FROM private.point_visits v WHERE v.store_id=s.id),
   'last_visits',(SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id',lv.id,'by',coalesce(nullif(vp.full_name,''),'Sin nombre'),'at',lv.visited_at,'note',lv.note,
      'category',(SELECT name FROM private.point_catalog WHERE id=lv.category_id),
      'products',(SELECT coalesce(jsonb_agg(jsonb_build_object('name',coalesce(nullif(concat_ws(' · ',c.name,nullif(c.variant,''),nullif(c.presentation,'')),''),concat_ws(' · ',vpp.proposal_name,nullif(vpp.proposal_variant,''),nullif(vpp.proposal_presentation,''))),'proposed',vpp.product_id IS NULL,'availability',vpp.availability)),'[]')
        FROM private.point_visit_products vpp LEFT JOIN private.point_catalog c ON c.id=vpp.product_id WHERE vpp.visit_id=lv.id),
      'activities',(SELECT coalesce(jsonb_agg(c.name ORDER BY c.name),'[]') FROM private.point_visit_activities va JOIN private.point_catalog c ON c.id=va.activity_id WHERE va.visit_id=lv.id),
      'photos',(SELECT coalesce(jsonb_agg(ph.path ORDER BY ph.position),'[]') FROM private.point_photos ph WHERE ph.visit_id=lv.id)
     ) ORDER BY lv.visited_at DESC),'[]')
     FROM (SELECT * FROM private.point_visits v WHERE v.store_id=s.id ORDER BY v.visited_at DESC LIMIT 5) lv LEFT JOIN public.profiles vp ON vp.id=lv.user_id)
  ) ORDER BY s.created_at DESC),'[]')
  FROM public.stores s JOIN public.zones z ON z.id=s.zone_id LEFT JOIN public.chains ch ON ch.id=s.chain_id
  LEFT JOIN public.profiles p ON p.id=s.created_by LEFT JOIN private.user_access a ON a.user_id=s.created_by
  WHERE s.active AND s.latitude IS NOT NULL
   AND (is_global OR EXISTS(SELECT 1 FROM private.user_zones u WHERE u.user_id=actor AND u.zone_id=s.zone_id)));
END;$f$;

REVOKE ALL ON FUNCTION public.point_catalog(boolean),public.point_catalog_save(uuid,text,text,text,text,boolean),public.field_point_near(double precision,double precision),public.field_save_visit(jsonb),private.point_near(double precision,double precision),private.point_photo_access(text,boolean) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.point_catalog(boolean),public.point_catalog_save(uuid,text,text,text,text,boolean),public.field_point_near(double precision,double precision),public.field_save_visit(jsonb),private.point_photo_access(text,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION private.point_photo_access(text,boolean) TO supabase_storage_admin;
NOTIFY pgrst,'reload schema';
COMMIT;
