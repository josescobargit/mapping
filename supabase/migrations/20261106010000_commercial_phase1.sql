-- APP MAPEO 2.0 / Fase 1. Aditiva; no cambia tablas, políticas ni datos históricos.
-- Propuesta: aplicar únicamente al laboratorio Supabase aislado mediante el migrador del proyecto.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
CREATE ROLE mapeo_commercial NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT mapeo_commercial TO postgres WITH INHERIT TRUE, SET TRUE;
GRANT USAGE ON SCHEMA public,private TO mapeo_commercial;
GRANT EXECUTE ON FUNCTION private.active_actor(),private.actor_uid(),private.jwt_claims(),private.m02_role() TO mapeo_commercial;

CREATE TABLE public.commercial_chains (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL CHECK(length(btrim(name)) BETWEEN 2 AND 160), active boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX commercial_chain_name ON public.commercial_chains(lower(btrim(name)));
CREATE TABLE public.commercial_products (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL CHECK(length(btrim(name)) BETWEEN 2 AND 160),
 variant text NOT NULL DEFAULT '' CHECK(length(variant)<=160), presentation text NOT NULL DEFAULT '' CHECK(length(presentation)<=160),
 active boolean NOT NULL DEFAULT true, UNIQUE(name,variant,presentation)
);
CREATE TABLE public.commercial_activities (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL CHECK(length(btrim(name)) BETWEEN 2 AND 160), active boolean NOT NULL DEFAULT true
);
CREATE TABLE public.commercial_observation_categories (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL CHECK(length(btrim(name)) BETWEEN 2 AND 160), active boolean NOT NULL DEFAULT true
);
CREATE TABLE public.commercial_pharmacies (
 id uuid PRIMARY KEY, name text NOT NULL CHECK(length(btrim(name)) BETWEEN 2 AND 160),
 province text NOT NULL CHECK(length(btrim(province)) BETWEEN 2 AND 120), city text NOT NULL CHECK(length(btrim(city)) BETWEEN 2 AND 120),
 address text NOT NULL DEFAULT '' CHECK(length(address)<=500),
 chain_kind text NOT NULL CHECK(chain_kind IN('independent','catalogue','other')),
 chain_id uuid REFERENCES public.commercial_chains(id) ON DELETE RESTRICT,
 chain_proposal text NOT NULL DEFAULT '' CHECK(length(chain_proposal)<=160),
 latitude double precision, longitude double precision, initial_accuracy double precision, initial_captured_at timestamptz,
 created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT, created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
 creation_payload jsonb NOT NULL,
 CHECK((latitude IS NULL)=(longitude IS NULL)), CHECK(latitude IS NULL OR latitude BETWEEN -90 AND 90), CHECK(longitude IS NULL OR longitude BETWEEN -180 AND 180),
 CHECK(initial_accuracy IS NULL OR initial_accuracy>=0 AND initial_accuracy<100000),
 CHECK((chain_kind='catalogue' AND chain_id IS NOT NULL AND chain_proposal='') OR (chain_kind='independent' AND chain_id IS NULL AND chain_proposal='') OR (chain_kind='other' AND chain_id IS NULL AND length(btrim(chain_proposal))>=2))
);
CREATE INDEX commercial_pharmacy_name ON public.commercial_pharmacies(lower(name),id);
CREATE TABLE public.commercial_visits (
 id uuid PRIMARY KEY, pharmacy_id uuid NOT NULL REFERENCES public.commercial_pharmacies(id) ON DELETE RESTRICT,
 field_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
 latitude double precision NOT NULL CHECK(latitude BETWEEN -90 AND 90), longitude double precision NOT NULL CHECK(longitude BETWEEN -180 AND 180),
 accuracy double precision NOT NULL CHECK(accuracy>=0 AND accuracy<100000),
 captured_at timestamptz NOT NULL, confirmed_at timestamptz NOT NULL,
 recorded_at timestamptz NOT NULL, received_at timestamptz NOT NULL DEFAULT statement_timestamp(),
 client_clock_suspect boolean NOT NULL,
 observation_category_id uuid REFERENCES public.commercial_observation_categories(id) ON DELETE RESTRICT,
 observation_category_label text, observation_comment text NOT NULL DEFAULT '' CHECK(length(observation_comment)<=2000),
 CHECK(observation_comment='' OR observation_category_id IS NOT NULL)
);
CREATE INDEX commercial_visits_worker ON public.commercial_visits(field_user_id,received_at DESC,id);
CREATE INDEX commercial_visits_pharmacy ON public.commercial_visits(pharmacy_id,recorded_at DESC,received_at DESC,id);
CREATE TABLE public.commercial_reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), visit_id uuid NOT NULL REFERENCES public.commercial_visits(id) ON DELETE RESTRICT,
 product_id uuid REFERENCES public.commercial_products(id) ON DELETE RESTRICT,
 proposal jsonb, product_label text NOT NULL,
 availability text NOT NULL CHECK(availability IN('disponible','agotado','no_comercializa')),
 CHECK((product_id IS NOT NULL AND proposal IS NULL) OR (product_id IS NULL AND jsonb_typeof(proposal)='object')), UNIQUE(visit_id,product_id)
);
CREATE INDEX commercial_reviews_visit ON public.commercial_reviews(visit_id);
CREATE INDEX commercial_reviews_product ON public.commercial_reviews(product_id,visit_id);
CREATE TABLE public.commercial_visit_activities (
 visit_id uuid NOT NULL REFERENCES public.commercial_visits(id) ON DELETE RESTRICT,
 activity_id uuid NOT NULL REFERENCES public.commercial_activities(id) ON DELETE RESTRICT,
 activity_label text NOT NULL, PRIMARY KEY(visit_id,activity_id)
);
CREATE TABLE public.commercial_photos (
 id uuid PRIMARY KEY, visit_id uuid NOT NULL REFERENCES public.commercial_visits(id) ON DELETE RESTRICT,
 object_path text NOT NULL UNIQUE, mime text NOT NULL CHECK(mime IN('image/jpeg','image/png','image/webp')),
 bytes bigint NOT NULL CHECK(bytes BETWEEN 1 AND 5242880), sha256 text NOT NULL CHECK(sha256~'^[a-f0-9]{64}$'),
 state text NOT NULL DEFAULT 'pending' CHECK(state IN('pending','ready')), received_at timestamptz
);
CREATE INDEX commercial_photos_visit ON public.commercial_photos(visit_id);
CREATE TABLE private.commercial_receipts (
 visit_id uuid PRIMARY KEY REFERENCES public.commercial_visits(id) ON DELETE RESTRICT,
 actor_id uuid NOT NULL REFERENCES public.profiles(id), payload_hash text NOT NULL, received_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE TABLE private.commercial_audit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid REFERENCES public.profiles(id), entity text NOT NULL,
 entity_id uuid NOT NULL, action text NOT NULL, before_row jsonb, after_row jsonb, occurred_at timestamptz NOT NULL DEFAULT statement_timestamp()
);

CREATE FUNCTION private.c20_office() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT private.active_actor() AND private.m02_role() IN('supervisor','admin');
$$;
CREATE FUNCTION private.c20_can_visit(target uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT private.active_actor() AND EXISTS(SELECT 1 FROM public.commercial_visits v WHERE v.id=target AND
  (private.c20_office() OR (private.m02_role()='field' AND v.field_user_id=private.actor_uid())));
$$;
CREATE FUNCTION private.c20_audit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
 BEGIN
 INSERT INTO private.commercial_audit(actor_id,entity,entity_id,action,before_row,after_row)
 VALUES(private.actor_uid(),TG_TABLE_NAME,coalesce((to_jsonb(NEW)->>'id')::uuid,(to_jsonb(OLD)->>'id')::uuid),TG_OP,
  CASE WHEN TG_OP<>'INSERT' THEN to_jsonb(OLD) END,CASE WHEN TG_OP<>'DELETE' THEN to_jsonb(NEW) END);
 RETURN coalesce(NEW,OLD);
 END;
$$;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['commercial_chains','commercial_products','commercial_activities','commercial_observation_categories','commercial_pharmacies','commercial_visits','commercial_reviews','commercial_visit_activities','commercial_photos'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated,service_role',t);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE ON public.%I TO mapeo_commercial',t);
  EXECUTE format('GRANT SELECT ON public.%I TO authenticated',t);
  EXECUTE format('CREATE POLICY c20_internal ON public.%I FOR ALL TO mapeo_commercial USING(true) WITH CHECK(true)',t);
  -- Junction table lacks its own ID; audit its parent visit and immutable payload receipt instead.
  IF t<>'commercial_visit_activities' THEN EXECUTE format('CREATE TRIGGER c20_audit AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.c20_audit()',t); END IF;
 END LOOP;
 FOREACH t IN ARRAY ARRAY['commercial_receipts','commercial_audit'] LOOP
  EXECUTE format('ALTER TABLE private.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('ALTER TABLE private.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON private.%I FROM PUBLIC,anon,authenticated,service_role',t);
  EXECUTE format('GRANT SELECT,INSERT ON private.%I TO mapeo_commercial',t);
  EXECUTE format('CREATE POLICY c20_internal ON private.%I FOR ALL TO mapeo_commercial USING(true) WITH CHECK(true)',t);
 END LOOP;
END $$;
CREATE POLICY c20_read ON public.commercial_pharmacies FOR SELECT TO authenticated USING(private.c20_office());
CREATE POLICY c20_read ON public.commercial_visits FOR SELECT TO authenticated USING(private.active_actor() AND
 (private.c20_office() OR (private.m02_role()='field' AND field_user_id=private.actor_uid())));
CREATE POLICY c20_read ON public.commercial_reviews FOR SELECT TO authenticated USING(private.c20_can_visit(visit_id));
CREATE POLICY c20_read ON public.commercial_visit_activities FOR SELECT TO authenticated USING(private.c20_can_visit(visit_id));
CREATE POLICY c20_read ON public.commercial_photos FOR SELECT TO authenticated USING(private.c20_can_visit(visit_id));
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['commercial_chains','commercial_products','commercial_activities','commercial_observation_categories'] LOOP
  EXECUTE format('CREATE POLICY c20_read ON public.%I FOR SELECT TO authenticated USING(private.active_actor() AND (active OR private.c20_office()))',t);
 END LOOP;
END $$;

CREATE FUNCTION public.commercial_catalogue() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE WHEN private.active_actor() THEN jsonb_build_object(
 'chains',coalesce((SELECT jsonb_agg(x ORDER BY x.name,x.id) FROM (SELECT id,name,active FROM public.commercial_chains WHERE active) x),'[]'::jsonb),
 'products',coalesce((SELECT jsonb_agg(x ORDER BY x.name,x.variant,x.id) FROM (SELECT id,name,variant,presentation,active FROM public.commercial_products WHERE active) x),'[]'::jsonb),
 'activities',coalesce((SELECT jsonb_agg(x ORDER BY x.name,x.id) FROM (SELECT id,name,active FROM public.commercial_activities WHERE active) x),'[]'::jsonb),
 'categories',coalesce((SELECT jsonb_agg(x ORDER BY x.name,x.id) FROM (SELECT id,name,active FROM public.commercial_observation_categories WHERE active) x),'[]'::jsonb)) END;
$$;
CREATE FUNCTION public.commercial_search_pharmacies(search_name text,page_offset integer DEFAULT 0) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 DECLARE result jsonb; BEGIN
 IF NOT private.active_actor() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acceso denegado'; END IF;
 IF search_name IS NULL OR length(btrim(search_name)) NOT BETWEEN 2 AND 160 OR page_offset<0 OR page_offset>10000000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Búsqueda inválida'; END IF;
 SELECT coalesce(jsonb_agg(x ORDER BY x.name,x.city,x.id),'[]'::jsonb) INTO result FROM (
  SELECT p.id,p.name,p.city,p.province,p.address,
   CASE p.chain_kind WHEN 'independent' THEN 'Independiente' WHEN 'other' THEN p.chain_proposal ELSE c.name END AS chain_label
  FROM public.commercial_pharmacies p LEFT JOIN public.commercial_chains c ON c.id=p.chain_id
  WHERE position(lower(btrim(search_name)) IN lower(p.name))>0 ORDER BY p.name,p.city,p.id LIMIT 25 OFFSET page_offset
 ) x;
 RETURN result; END;
$$;

CREATE FUNCTION private.c20_check_gps(g jsonb) RETURNS void LANGUAGE plpgsql SET search_path='' AS $$
 BEGIN
 IF jsonb_typeof(g) IS DISTINCT FROM 'object' OR (g->>'latitude') IS NULL OR (g->>'longitude') IS NULL OR (g->>'accuracy') IS NULL
 OR NOT ((g->>'latitude')::double precision BETWEEN -90 AND 90) OR NOT ((g->>'longitude')::double precision BETWEEN -180 AND 180)
 OR NOT ((g->>'accuracy')::double precision>=0 AND (g->>'accuracy')::double precision<100000)
 OR (g->>'captured_at') IS NULL OR (g->>'confirmed_at') IS NULL
 OR NOT isfinite((g->>'captured_at')::timestamptz) OR NOT isfinite((g->>'confirmed_at')::timestamptz) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='GPS válido y confirmación expresa obligatorios';
 END IF; END;
$$;
CREATE FUNCTION private.c20_create_pharmacy(p jsonb) RETURNS uuid LANGUAGE plpgsql SET search_path='' AS $$
 DECLARE target uuid:=(p->>'id')::uuid; previous public.commercial_pharmacies; g jsonb:=p->'initial_location'; BEGIN
 IF jsonb_typeof(p) IS DISTINCT FROM 'object' OR target IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Farmacia inválida'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('c20-pharmacy:'||target::text,0));
 SELECT * INTO previous FROM public.commercial_pharmacies WHERE id=target;
 IF FOUND THEN
  IF previous.created_by<>private.actor_uid() OR previous.creation_payload<>p THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Identificador con otro contenido'; END IF;
  RETURN target;
 END IF;
 IF g IS NOT NULL AND g<>'null'::jsonb THEN PERFORM private.c20_check_gps(g); END IF;
 IF p->>'chain_kind'='catalogue' AND NOT EXISTS(SELECT 1 FROM public.commercial_chains WHERE id=(p->>'chain_id')::uuid AND active) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Cadena no disponible'; END IF;
 INSERT INTO public.commercial_pharmacies(id,name,province,city,address,chain_kind,chain_id,chain_proposal,latitude,longitude,initial_accuracy,initial_captured_at,created_by,creation_payload)
 VALUES(target,btrim(p->>'name'),btrim(p->>'province'),btrim(p->>'city'),coalesce(btrim(p->>'address'),''),p->>'chain_kind',(p->>'chain_id')::uuid,coalesce(btrim(p->>'chain_proposal'),''),
 (g->>'latitude')::double precision,(g->>'longitude')::double precision,(g->>'accuracy')::double precision,(g->>'captured_at')::timestamptz,private.actor_uid(),p);
 RETURN target; END;
$$;
CREATE FUNCTION public.commercial_create_pharmacy(pharmacy jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
 BEGIN
 IF NOT private.active_actor() OR private.m02_role()<>'field' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acceso denegado'; END IF;
 RETURN private.c20_create_pharmacy(pharmacy); END;
$$;

CREATE FUNCTION public.commercial_submit_visit(submission jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
 DECLARE v uuid:=(submission->>'visit_id')::uuid; p uuid:=(submission->>'pharmacy_id')::uuid; actor uuid:=private.actor_uid();
 payload_hash text:=encode(sha256(convert_to(submission::text,'UTF8')),'hex'); old private.commercial_receipts;
 g jsonb:=submission->'gps'; reviews jsonb:=submission->'reviews'; activities jsonb:=submission->'activity_ids'; photos jsonb:=submission->'photos';
 item jsonb; product public.commercial_products; activity_id uuid; label text; category_id uuid:=(submission->'observation'->>'category_id')::uuid; category_label text; recorded timestamptz;
 BEGIN
 IF NOT private.active_actor() OR private.m02_role()<>'field' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo campo activo registra visitas'; END IF;
 IF jsonb_typeof(submission) IS DISTINCT FROM 'object' OR v IS NULL OR p IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Identificador inválido'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('c20-visit:'||v::text,0));
 SELECT * INTO old FROM private.commercial_receipts WHERE visit_id=v;
 IF FOUND THEN
  IF old.actor_id<>actor THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operación de otra identidad'; END IF;
  IF old.payload_hash<>payload_hash THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='La operación tiene otro contenido'; END IF;
  RETURN v;
 END IF;
 PERFORM private.c20_check_gps(g);
 IF jsonb_typeof(reviews) IS DISTINCT FROM 'array' OR jsonb_typeof(activities) IS DISTINCT FROM 'array' OR jsonb_typeof(photos) IS DISTINCT FROM 'array' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Listas inválidas'; END IF;
 IF jsonb_array_length(reviews)>100 OR jsonb_array_length(activities)>50 OR jsonb_array_length(photos)>5 OR jsonb_array_length(reviews)+jsonb_array_length(activities)=0 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Revisa un producto o registra una actividad'; END IF;
 recorded:=(submission->>'recorded_at')::timestamptz;
 IF recorded IS NULL OR NOT isfinite(recorded) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Fecha inválida'; END IF;
 IF submission->'new_pharmacy' IS NOT NULL AND submission->'new_pharmacy'<>'null'::jsonb THEN
  IF private.c20_create_pharmacy(submission->'new_pharmacy')<>p THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Farmacia no coincide'; END IF;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.commercial_pharmacies WHERE id=p) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Farmacia no disponible'; END IF;
 IF category_id IS NOT NULL THEN
  SELECT name INTO category_label FROM public.commercial_observation_categories WHERE id=category_id AND active;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Categoría no disponible'; END IF;
 END IF;
 INSERT INTO public.commercial_visits(id,pharmacy_id,field_user_id,latitude,longitude,accuracy,captured_at,confirmed_at,recorded_at,client_clock_suspect,observation_category_id,observation_category_label,observation_comment)
 VALUES(v,p,actor,(g->>'latitude')::double precision,(g->>'longitude')::double precision,(g->>'accuracy')::double precision,
 (g->>'captured_at')::timestamptz,(g->>'confirmed_at')::timestamptz,recorded,
 recorded>statement_timestamp()+interval '5 minutes' OR (g->>'captured_at')::timestamptz>statement_timestamp()+interval '5 minutes',
 category_id,category_label,coalesce(btrim(submission->'observation'->>'comment'),''));
 FOR item IN SELECT value FROM jsonb_array_elements(reviews) LOOP
  IF item->>'product_id' IS NOT NULL THEN
   IF item->'proposal' IS NOT NULL AND item->'proposal'<>'null'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Producto y propuesta excluyentes'; END IF;
   SELECT * INTO product FROM public.commercial_products WHERE id=(item->>'product_id')::uuid AND active;
   IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Producto no disponible'; END IF;
   label:=concat_ws(' · ',product.name,nullif(product.variant,''),nullif(product.presentation,''));
  ELSE
   IF jsonb_typeof(item->'proposal') IS DISTINCT FROM 'object' OR coalesce(length(btrim(item->'proposal'->>'name')),0) NOT BETWEEN 2 AND 160
    OR coalesce(length(item->'proposal'->>'variant'),0)>160 OR coalesce(length(item->'proposal'->>'presentation'),0)>160 THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Propuesta inválida'; END IF;
   label:=concat_ws(' · ',btrim(item->'proposal'->>'name'),nullif(item->'proposal'->>'variant',''),nullif(item->'proposal'->>'presentation',''));
  END IF;
  INSERT INTO public.commercial_reviews(visit_id,product_id,proposal,product_label,availability)
  VALUES(v,(item->>'product_id')::uuid,nullif(item->'proposal','null'::jsonb),label,item->>'availability');
 END LOOP;
 FOR item IN SELECT value FROM jsonb_array_elements(activities) LOOP
  activity_id:=(item#>>'{}')::uuid;
  SELECT name INTO label FROM public.commercial_activities WHERE id=activity_id AND active;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Actividad no disponible'; END IF;
  INSERT INTO public.commercial_visit_activities VALUES(v,activity_id,label);
 END LOOP;
 FOR item IN SELECT value FROM jsonb_array_elements(photos) LOOP
  INSERT INTO public.commercial_photos(id,visit_id,object_path,mime,bytes,sha256)
  VALUES((item->>'id')::uuid,v,actor::text||'/'||v::text||'/'||(item->>'id')||CASE item->>'mime' WHEN 'image/jpeg' THEN '.jpg' WHEN 'image/png' THEN '.png' WHEN 'image/webp' THEN '.webp' ELSE '' END,
   item->>'mime',(item->>'bytes')::bigint,item->>'sha256');
 END LOOP;
 INSERT INTO private.commercial_receipts(visit_id,actor_id,payload_hash) VALUES(v,actor,payload_hash);
 RETURN v; END;
$$;

CREATE FUNCTION public.commercial_own_history(page_offset integer DEFAULT 0) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 DECLARE result jsonb; BEGIN
 IF NOT private.active_actor() OR private.m02_role()<>'field' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acceso denegado'; END IF;
 IF page_offset<0 OR page_offset>10000000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Página inválida'; END IF;
 SELECT coalesce(jsonb_agg(x ORDER BY x.received_at DESC,x.id),'[]'::jsonb) INTO result FROM (
  SELECT v.*,p.name AS pharmacy_name,
   coalesce((SELECT jsonb_agg(jsonb_build_object('product_id',r.product_id,'proposal',r.proposal,'availability',r.availability,'product_label',r.product_label) ORDER BY r.id) FROM public.commercial_reviews r WHERE r.visit_id=v.id),'[]'::jsonb) AS commercial_reviews,
   coalesce((SELECT jsonb_agg(jsonb_build_object('activity_id',a.activity_id,'activity_label',a.activity_label) ORDER BY a.activity_id) FROM public.commercial_visit_activities a WHERE a.visit_id=v.id),'[]'::jsonb) AS commercial_visit_activities,
   coalesce((SELECT jsonb_agg(jsonb_build_object('id',e.id,'state',e.state) ORDER BY e.id) FROM public.commercial_photos e WHERE e.visit_id=v.id),'[]'::jsonb) AS commercial_photos
  FROM public.commercial_visits v JOIN public.commercial_pharmacies p ON p.id=v.pharmacy_id WHERE v.field_user_id=private.actor_uid() ORDER BY v.received_at DESC,v.id LIMIT 25 OFFSET page_offset
 ) x;
 RETURN result; END;
$$;
CREATE FUNCTION public.commercial_visit_acknowledged(visit_id uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 BEGIN
 IF NOT private.c20_can_visit(visit_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acceso denegado'; END IF;
 RETURN NOT EXISTS(SELECT 1 FROM public.commercial_photos p WHERE p.visit_id=commercial_visit_acknowledged.visit_id AND p.state<>'ready'); END;
$$;
CREATE FUNCTION public.commercial_photo_path(photo_id uuid) RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 DECLARE result text; BEGIN
 SELECT p.object_path INTO result FROM public.commercial_photos p WHERE p.id=photo_id AND p.state='ready' AND private.c20_can_visit(p.visit_id);
 IF result IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Fotografía no disponible'; END IF;
 RETURN result; END;
$$;

-- Catálogos vacíos: solo administración configura valores aprobados; ningún fixture de producción.
CREATE FUNCTION public.commercial_save_catalogue(kind text,item_id uuid,item jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
 DECLARE target_table text; result uuid:=coalesce(item_id,gen_random_uuid()); BEGIN
 IF NOT private.active_actor() OR private.m02_role()<>'admin' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo administración configura catálogos'; END IF;
 target_table:=CASE kind WHEN 'chains' THEN 'commercial_chains' WHEN 'products' THEN 'commercial_products' WHEN 'activities' THEN 'commercial_activities' WHEN 'categories' THEN 'commercial_observation_categories' END;
 IF target_table IS NULL OR jsonb_typeof(item) IS DISTINCT FROM 'object' OR (item->>'active') IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Catálogo inválido'; END IF;
 IF kind='products' THEN
  INSERT INTO public.commercial_products(id,name,variant,presentation,active) VALUES(result,btrim(item->>'name'),coalesce(btrim(item->>'variant'),''),coalesce(btrim(item->>'presentation'),''),(item->>'active')::boolean)
  ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,variant=EXCLUDED.variant,presentation=EXCLUDED.presentation,active=EXCLUDED.active;
 ELSE
  EXECUTE format('INSERT INTO public.%I(id,name,active) VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,active=EXCLUDED.active',target_table) USING result,btrim(item->>'name'),(item->>'active')::boolean;
 END IF;
 RETURN result; END;
$$;

CREATE FUNCTION private.c20_object_allowed(object_name text,writing boolean) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT private.active_actor() AND EXISTS(
 SELECT 1 FROM public.commercial_photos p JOIN public.commercial_visits v ON v.id=p.visit_id
 WHERE p.object_path=object_name AND
 CASE WHEN writing THEN private.m02_role()='field' AND v.field_user_id=private.actor_uid() AND p.state='pending'
 ELSE private.c20_can_visit(v.id) END);
$$;

CREATE FUNCTION public.commercial_finish_photo(photo_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
 DECLARE photo public.commercial_photos; meta jsonb; BEGIN
 SELECT p.* INTO photo FROM public.commercial_photos p JOIN public.commercial_visits v ON v.id=p.visit_id
 WHERE p.id=photo_id AND private.active_actor() AND private.m02_role()='field' AND v.field_user_id=private.actor_uid() FOR UPDATE OF p;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acceso denegado'; END IF;
 SELECT metadata INTO meta FROM storage.objects WHERE bucket_id='mapeo-commercial' AND name=photo.object_path;
 IF meta IS NULL OR (meta->>'size')::bigint IS DISTINCT FROM photo.bytes OR (meta->>'mimetype') IS DISTINCT FROM photo.mime THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Fotografía privada no confirmada'; END IF;
 IF photo.state<>'ready' THEN UPDATE public.commercial_photos SET state='ready',received_at=statement_timestamp() WHERE id=photo_id; END IF;
 END;
$$;

-- API functions use one non-login, non-bypass role limited to these additive tables.
GRANT CREATE ON SCHEMA public,private TO mapeo_commercial;
DO $$ DECLARE f record; BEGIN
 FOR f IN SELECT n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) AS args FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE (n.nspname='private' AND p.proname LIKE 'c20\_%' ESCAPE '\') OR (n.nspname='public' AND p.proname LIKE 'commercial\_%' ESCAPE '\') LOOP
  EXECUTE format('ALTER FUNCTION %I.%I(%s) OWNER TO mapeo_commercial',f.nspname,f.proname,f.args);
  EXECUTE format('REVOKE ALL ON FUNCTION %I.%I(%s) FROM PUBLIC,anon,authenticated,service_role',f.nspname,f.proname,f.args);
  IF f.nspname='public' OR f.proname IN('c20_office','c20_can_visit','c20_object_allowed') THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %I.%I(%s) TO authenticated',f.nspname,f.proname,f.args); END IF;
  IF f.proname='c20_object_allowed' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %I.%I(%s) TO supabase_storage_admin',f.nspname,f.proname,f.args); END IF;
 END LOOP;
END $$;
REVOKE CREATE ON SCHEMA public,private FROM mapeo_commercial;
COMMIT;
