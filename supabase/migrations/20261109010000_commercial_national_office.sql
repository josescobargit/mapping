-- Fase 2. Aditiva: lectura nacional comercial; no modifica visitas ni GPS maestro.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';

CREATE INDEX c21_pharmacy_geography ON public.commercial_pharmacies(lower(btrim(province)),lower(btrim(city)),id);
CREATE INDEX c21_pharmacy_location ON public.commercial_pharmacies(latitude,longitude) WHERE latitude IS NOT NULL;
CREATE INDEX c21_pharmacy_author ON public.commercial_pharmacies(created_by,created_at,id);
CREATE INDEX c21_visit_period ON public.commercial_visits(recorded_at DESC,pharmacy_id,field_user_id,id);
CREATE INDEX c21_visit_actor_period ON public.commercial_visits(field_user_id,recorded_at DESC,pharmacy_id);

-- Solo nombres profesionales de personas que constan en el módulo comercial.
-- No se conceden emails, datos Auth, acceso de campo ni permisos de escritura.
GRANT SELECT(id,full_name) ON public.profiles TO mapeo_commercial;
CREATE POLICY c21_commercial_profile_names ON public.profiles FOR SELECT TO mapeo_commercial
 USING(private.c20_office() AND (EXISTS(SELECT 1 FROM public.commercial_visits v WHERE v.field_user_id=profiles.id)
 OR EXISTS(SELECT 1 FROM public.commercial_pharmacies p WHERE p.created_by=profiles.id)));

CREATE FUNCTION private.c21_since(f jsonb) RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce((nullif(f->>'from','')::date::timestamp AT TIME ZONE 'America/Guayaquil'),'-infinity'::timestamptz);
$$;
CREATE FUNCTION private.c21_until(f jsonb) RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(((nullif(f->>'to','')::date+1)::timestamp AT TIME ZONE 'America/Guayaquil'),'infinity'::timestamptz);
$$;
CREATE FUNCTION private.c21_gate(filters jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS $$
 DECLARE k text; f jsonb:='{}'; value text; BEGIN
 IF NOT private.c20_office() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo supervisión y administración consultan información comercial nacional'; END IF;
 IF jsonb_typeof(filters) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Filtros inválidos'; END IF;
 FOR k IN SELECT jsonb_object_keys(filters) LOOP
  IF k NOT IN('province','city','pharmacy','chain','actor','product','variant','availability','from','to')
  OR jsonb_typeof(filters->k) NOT IN('string','null') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Filtro no admitido'; END IF;
  value:=nullif(btrim(filters->>k),'');
  IF length(value)>200 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Filtro demasiado largo'; END IF;
  IF value IS NOT NULL THEN f:=f||jsonb_build_object(k,value); END IF;
 END LOOP;
 IF f ? 'actor' AND (f->>'actor') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Impulsador inválido'; END IF;
 IF f ? 'availability' AND ((f->>'availability') NOT IN('disponible','agotado','no_comercializa','sin_informacion') OR NOT (f ? 'product' OR f ? 'variant')) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Selecciona producto o sabor antes de disponibilidad'; END IF;
 FOREACH k IN ARRAY ARRAY['from','to'] LOOP
  IF f ? k THEN
   IF (f->>k) !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Fecha inválida'; END IF;
   IF NOT isfinite((f->>k)::date) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Fecha inválida'; END IF;
  END IF;
 END LOOP;
 IF private.c21_since(f)>=private.c21_until(f) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='El inicio debe ser anterior o igual al fin'; END IF;
 RETURN f;
 END;
$$;
CREATE FUNCTION private.c21_bounds(b jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
 BEGIN
 IF b IS NULL OR b='null'::jsonb THEN RETURN NULL; END IF;
 IF jsonb_typeof(b) IS DISTINCT FROM 'object' OR NOT b ?& ARRAY['west','east','south','north']
 OR EXISTS(SELECT 1 FROM jsonb_each(b) e WHERE e.key NOT IN('west','east','south','north') OR jsonb_typeof(e.value)<>'number')
 OR NOT ((b->>'west')::float8 BETWEEN -180 AND 180 AND (b->>'east')::float8 BETWEEN -180 AND 180
 AND (b->>'south')::float8 BETWEEN -85.0511 AND 85.0511 AND (b->>'north')::float8 BETWEEN -85.0511 AND 85.0511)
 OR (b->>'west')::float8>=(b->>'east')::float8 OR (b->>'south')::float8>=(b->>'north')::float8 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Área del mapa inválida'; END IF;
 RETURN b; END;
$$;
CREATE FUNCTION private.c21_products(f jsonb) RETURNS SETOF public.commercial_products LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT q.* FROM public.commercial_products q
 WHERE (NOT f ? 'product' OR q.name=f->>'product') AND (NOT f ? 'variant' OR q.variant=f->>'variant');
$$;
CREATE FUNCTION private.c21_base(f jsonb,b jsonb DEFAULT NULL) RETURNS SETOF public.commercial_pharmacies LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT p.* FROM public.commercial_pharmacies p
 WHERE (NOT f ? 'province' OR lower(btrim(p.province))=lower(f->>'province'))
 AND (NOT f ? 'city' OR lower(btrim(p.city))=lower(f->>'city'))
 AND (NOT f ? 'pharmacy' OR position(lower(f->>'pharmacy') IN lower(p.name))>0)
 AND (NOT f ? 'chain' OR CASE p.chain_kind WHEN 'catalogue' THEN 'catalogue:'||p.chain_id::text WHEN 'other' THEN 'other:'||p.chain_proposal ELSE 'independent' END=f->>'chain')
 AND (b IS NULL OR (p.latitude BETWEEN (b->>'south')::float8 AND (b->>'north')::float8 AND p.longitude BETWEEN (b->>'west')::float8 AND (b->>'east')::float8))
 AND (NOT (f ? 'actor' OR f ? 'from' OR f ? 'to')
 OR EXISTS(SELECT 1 FROM public.commercial_visits v WHERE v.pharmacy_id=p.id
  AND (NOT f ? 'actor' OR v.field_user_id=(f->>'actor')::uuid) AND v.recorded_at>=private.c21_since(f) AND v.recorded_at<private.c21_until(f))
 OR ((NOT f ? 'actor' OR p.created_by=(f->>'actor')::uuid) AND p.created_at>=private.c21_since(f) AND p.created_at<private.c21_until(f)));
$$;
CREATE FUNCTION private.c21_latest(f jsonb,b jsonb DEFAULT NULL)
 RETURNS TABLE(pharmacy_id uuid,product_id uuid,availability text,verified_at timestamptz,received_at timestamptz,visit_id uuid,actor_id uuid,product_label text,client_clock_suspect boolean)
 LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT DISTINCT ON(v.pharmacy_id,r.product_id) v.pharmacy_id,r.product_id,r.availability,v.recorded_at,v.received_at,v.id,v.field_user_id,r.product_label,v.client_clock_suspect
 FROM public.commercial_reviews r JOIN public.commercial_visits v ON v.id=r.visit_id
 JOIN private.c21_base(f,b) p ON p.id=v.pharmacy_id JOIN private.c21_products(f) q ON q.id=r.product_id
 WHERE v.recorded_at<private.c21_until(f)
 ORDER BY v.pharmacy_id,r.product_id,v.recorded_at DESC,v.received_at DESC,v.id DESC,r.id DESC;
$$;
CREATE FUNCTION private.c21_rows(f jsonb,b jsonb DEFAULT NULL)
 RETURNS TABLE(id uuid,name text,province text,city text,address text,chain_label text,chain_key text,latitude float8,longitude float8,
 created_at timestamptz,visit_count bigint,last_visit_at timestamptz,status text,verified_at timestamptz,verified_product text,client_clock_suspect boolean)
 LANGUAGE sql STABLE SET search_path='' AS $$
 WITH base AS MATERIALIZED(SELECT * FROM private.c21_base(f,b)), products AS MATERIALIZED(SELECT * FROM private.c21_products(f)),
 latest AS MATERIALIZED(SELECT * FROM private.c21_latest(f,b))
 SELECT p.id,p.name,p.province,p.city,p.address,
 CASE p.chain_kind WHEN 'independent' THEN 'Independiente' WHEN 'other' THEN p.chain_proposal ELSE c.name END,
 CASE p.chain_kind WHEN 'catalogue' THEN 'catalogue:'||p.chain_id::text WHEN 'other' THEN 'other:'||p.chain_proposal ELSE 'independent' END,
 p.latitude,p.longitude,p.created_at,activity.total,activity.last_at,
 CASE WHEN f ? 'product' OR f ? 'variant' THEN coalesce(primary_review.availability,'sin_informacion') ELSE 'general' END,
 primary_review.verified_at,primary_review.label,coalesce(primary_review.client_clock_suspect,false)
 FROM base p LEFT JOIN public.commercial_chains c ON c.id=p.chain_id
 CROSS JOIN LATERAL(SELECT count(*) AS total,max(v.recorded_at) AS last_at FROM public.commercial_visits v WHERE v.pharmacy_id=p.id
  AND (NOT f ? 'actor' OR v.field_user_id=(f->>'actor')::uuid) AND v.recorded_at>=private.c21_since(f) AND v.recorded_at<private.c21_until(f)) activity
 LEFT JOIN LATERAL(SELECT coalesce(l.availability,'sin_informacion') AS availability,l.verified_at,l.client_clock_suspect,
  coalesce(l.product_label,concat_ws(' · ',q.name,nullif(q.variant,''),nullif(q.presentation,''))) AS label
  FROM products q LEFT JOIN latest l ON l.pharmacy_id=p.id AND l.product_id=q.id
  WHERE NOT f ? 'availability' OR coalesce(l.availability,'sin_informacion')=f->>'availability'
  ORDER BY l.verified_at DESC NULLS LAST,l.received_at DESC NULLS LAST,l.visit_id DESC,q.id LIMIT 1) primary_review ON true
 WHERE (NOT (f ? 'product' OR f ? 'variant') OR EXISTS(SELECT 1 FROM products))
 AND (NOT f ? 'availability' OR primary_review.availability=f->>'availability');
$$;

CREATE FUNCTION public.commercial_office_pharmacies(filters jsonb DEFAULT '{}',cursor jsonb DEFAULT NULL,page_size integer DEFAULT 40,bounds jsonb DEFAULT NULL)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 DECLARE f jsonb:=private.c21_gate(filters); b jsonb:=private.c21_bounds(bounds); result jsonb; BEGIN
 IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 100 OR (cursor IS NOT NULL AND
 (jsonb_typeof(cursor) IS DISTINCT FROM 'object' OR NOT cursor ?& ARRAY['name','city','id'] OR length(cursor->>'name')>200 OR length(cursor->>'city')>200 OR (cursor->>'id') IS NULL)) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Página inválida'; END IF;
 WITH page AS MATERIALIZED(SELECT * FROM private.c21_rows(f,b) p WHERE cursor IS NULL OR
 (lower(p.name),p.city,p.id)>(cursor->>'name',cursor->>'city',(cursor->>'id')::uuid) ORDER BY lower(p.name),p.city,p.id LIMIT page_size+1),
 shown AS(SELECT * FROM page ORDER BY lower(name),city,id LIMIT page_size)
 SELECT jsonb_build_object('items',coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY lower(s.name),s.city,s.id) FROM shown s),'[]'::jsonb),
 'has_more',(SELECT count(*)>page_size FROM page),'cursor',(SELECT jsonb_build_object('name',lower(name),'city',city,'id',id) FROM shown ORDER BY lower(name) DESC,city DESC,id DESC LIMIT 1)) INTO result;
 RETURN result; END;
$$;

CREATE FUNCTION public.commercial_office_overview(filters jsonb DEFAULT '{}') RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 DECLARE f jsonb:=private.c21_gate(filters); result jsonb; BEGIN
 WITH scope AS MATERIALIZED(SELECT * FROM private.c21_rows(f)),
 visits AS MATERIALIZED(SELECT v.* FROM public.commercial_visits v JOIN scope s ON s.id=v.pharmacy_id
  WHERE (NOT f ? 'actor' OR v.field_user_id=(f->>'actor')::uuid) AND v.recorded_at>=private.c21_since(f) AND v.recorded_at<private.c21_until(f)),
 latest AS MATERIALIZED(SELECT * FROM private.c21_latest(f)),
 states AS(SELECT coalesce(l.availability,'sin_informacion') AS availability FROM scope p CROSS JOIN private.c21_products(f) q LEFT JOIN latest l ON l.pharmacy_id=p.id AND l.product_id=q.id
  WHERE NOT f ? 'availability' OR coalesce(l.availability,'sin_informacion')=f->>'availability'),
 geographic AS(SELECT province,count(*) AS pharmacies,count(*) FILTER(WHERE latitude IS NOT NULL) AS located FROM scope GROUP BY province),
 workers AS(SELECT v.field_user_id AS id,coalesce(nullif(p.full_name,''),'Impulsador sin nombre') AS name,count(*) AS visits,count(DISTINCT v.pharmacy_id) AS pharmacies,max(v.recorded_at) AS last_at
  FROM visits v LEFT JOIN public.profiles p ON p.id=v.field_user_id GROUP BY v.field_user_id,p.full_name)
 SELECT jsonb_build_object('pharmacies',(SELECT count(*) FROM scope),'visits',(SELECT count(*) FROM visits),
 'located',(SELECT count(*) FROM scope WHERE latitude IS NOT NULL),'without_location',(SELECT count(*) FROM scope WHERE latitude IS NULL),
 'provinces',(SELECT count(DISTINCT lower(btrim(province))) FROM scope),
 'cities',(SELECT count(DISTINCT (lower(btrim(province)),lower(btrim(city)))) FROM scope),
 'workers',(SELECT count(*) FROM workers),
 'bounds',(SELECT CASE WHEN count(*) FILTER(WHERE latitude IS NOT NULL)>0 THEN jsonb_build_object('west',min(longitude),'east',max(longitude),'south',min(latitude),'north',max(latitude)) END FROM scope),
 'product_states',jsonb_build_object(
  'disponible',(SELECT count(*) FROM states WHERE availability='disponible'),
  'agotado',(SELECT count(*) FROM states WHERE availability='agotado'),
  'no_comercializa',(SELECT count(*) FROM states WHERE availability='no_comercializa'),
  'sin_informacion',(SELECT count(*) FROM states WHERE availability='sin_informacion')),
 'geography',coalesce((SELECT jsonb_agg(to_jsonb(g) ORDER BY g.pharmacies DESC,g.province) FROM(SELECT * FROM geographic ORDER BY pharmacies DESC,province LIMIT 12) g),'[]'::jsonb),
 'geography_has_more',(SELECT count(*)>12 FROM geographic),
 'activity',coalesce((SELECT jsonb_agg(to_jsonb(w) ORDER BY w.visits DESC,w.name,w.id) FROM(SELECT * FROM workers ORDER BY visits DESC,name,id LIMIT 12) w),'[]'::jsonb),
 'activity_has_more',(SELECT count(*)>12 FROM workers),'as_of',f->>'to','generated_at',statement_timestamp()) INTO result;
 RETURN result; END;
$$;

CREATE FUNCTION public.commercial_office_map(filters jsonb,bounds jsonb,zoom integer) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 DECLARE f jsonb:=private.c21_gate(filters); b jsonb:=private.c21_bounds(bounds); effective integer:=zoom; result jsonb; scale float8; BEGIN
 IF b IS NULL OR zoom IS NULL OR zoom NOT BETWEEN 2 AND 19 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Área y zoom obligatorios'; END IF;
 LOOP
  scale:=power(2.0,effective+2);
  WITH scope AS MATERIALIZED(SELECT * FROM private.c21_rows(f,b) WHERE latitude IS NOT NULL),
  cells AS(SELECT s.*,floor((longitude+180)/360*scale) AS gx,
   floor((1-ln(tan(pi()/4+radians(greatest(-85.0511,least(85.0511,latitude)))/2))/pi())/2*scale) AS gy FROM scope s),
  groups AS(SELECT gx,gy,count(*) AS count,min(id::text)::uuid AS only_id,min(name) AS name,avg(latitude) AS latitude,avg(longitude) AS longitude,
   min(latitude) AS south,max(latitude) AS north,min(longitude) AS west,max(longitude) AS east,
   min(status) AS only_status,max(verified_at) AS verified_at,min(verified_product) AS verified_product,
   jsonb_build_object('disponible',count(*) FILTER(WHERE status='disponible'),'agotado',count(*) FILTER(WHERE status='agotado'),
    'no_comercializa',count(*) FILTER(WHERE status='no_comercializa'),'sin_informacion',count(*) FILTER(WHERE status='sin_informacion')) AS states
   FROM cells GROUP BY gx,gy),
  bounded AS(SELECT * FROM groups ORDER BY gy,gx LIMIT 1001)
  SELECT jsonb_build_object('total',(SELECT count(*) FROM scope),'effective_zoom',effective,
   'features',coalesce((SELECT jsonb_agg(jsonb_build_object('key',gx::text||':'||gy::text,'count',count,
    'id',CASE WHEN count=1 THEN only_id END,'name',CASE WHEN count=1 THEN name END,'latitude',latitude,'longitude',longitude,
    'status',CASE WHEN count=1 THEN only_status ELSE 'cluster' END,'verified_at',CASE WHEN count=1 THEN verified_at END,
    'verified_product',CASE WHEN count=1 THEN verified_product END,'states',states,
    'bounds',jsonb_build_object('south',south,'north',north,'west',west,'east',east)) ORDER BY gy,gx) FROM bounded),'[]'::jsonb)) INTO result;
  EXIT WHEN jsonb_array_length(result->'features')<=1000 OR effective=0;
  effective:=effective-1;
 END LOOP;
 RETURN result; END;
$$;

CREATE FUNCTION public.commercial_office_detail(pharmacy_id uuid,as_of date DEFAULT NULL,product_offset integer DEFAULT 0) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 DECLARE f jsonb:=private.c21_gate(CASE WHEN as_of IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('to',as_of::text) END); result jsonb; BEGIN
 IF pharmacy_id IS NULL OR product_offset IS NULL OR product_offset<0 OR product_offset>100000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Detalle inválido'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.commercial_pharmacies WHERE id=pharmacy_id) THEN RAISE EXCEPTION USING ERRCODE='P0002',MESSAGE='Farmacia no encontrada'; END IF;
 WITH latest AS MATERIALIZED(SELECT DISTINCT ON(r.product_id) r.product_id,r.availability,r.product_label,v.recorded_at AS verified_at,v.id AS visit_id,v.field_user_id,v.client_clock_suspect
  FROM public.commercial_reviews r JOIN public.commercial_visits v ON v.id=r.visit_id WHERE v.pharmacy_id=commercial_office_detail.pharmacy_id
  AND r.product_id IS NOT NULL AND v.recorded_at<private.c21_until(f) ORDER BY r.product_id,v.recorded_at DESC,v.received_at DESC,v.id DESC,r.id DESC),
 products AS(SELECT q.id,q.name,q.variant,q.presentation,q.active,coalesce(l.availability,'sin_informacion') AS availability,l.verified_at,l.visit_id,
  l.client_clock_suspect,coalesce(l.product_label,concat_ws(' · ',q.name,nullif(q.variant,''),nullif(q.presentation,''))) AS label,
  CASE WHEN l.field_user_id IS NOT NULL THEN coalesce(nullif(worker.full_name,''),'Impulsador sin nombre') END AS worker_name
  FROM public.commercial_products q LEFT JOIN latest l ON l.product_id=q.id LEFT JOIN public.profiles worker ON worker.id=l.field_user_id
  ORDER BY q.name,q.variant,q.presentation,q.id LIMIT 41 OFFSET product_offset)
 SELECT jsonb_build_object('pharmacy',jsonb_build_object('id',p.id,'name',p.name,'province',p.province,'city',p.city,'address',p.address,
  'chain_label',CASE p.chain_kind WHEN 'independent' THEN 'Independiente' WHEN 'other' THEN p.chain_proposal ELSE c.name END,
  'latitude',p.latitude,'longitude',p.longitude,'initial_accuracy',p.initial_accuracy,'initial_captured_at',p.initial_captured_at,
  'created_at',p.created_at,'created_by_name',coalesce(nullif(author.full_name,''),'Impulsador sin nombre')),
  'visit_count',(SELECT count(*) FROM public.commercial_visits v WHERE v.pharmacy_id=p.id),
  'last_visit_at',(SELECT max(v.recorded_at) FROM public.commercial_visits v WHERE v.pharmacy_id=p.id),
  'products',coalesce((SELECT jsonb_agg(to_jsonb(q) ORDER BY q.name,q.variant,q.presentation,q.id) FROM(SELECT * FROM products LIMIT 40) q),'[]'::jsonb),
  'products_has_more',(SELECT count(*)>40 FROM products),'product_offset',product_offset,'as_of',as_of)
 INTO result FROM public.commercial_pharmacies p LEFT JOIN public.commercial_chains c ON c.id=p.chain_id LEFT JOIN public.profiles author ON author.id=p.created_by WHERE p.id=pharmacy_id;
 RETURN result; END;
$$;

CREATE FUNCTION public.commercial_office_history(pharmacy_id uuid,cursor jsonb DEFAULT NULL,page_size integer DEFAULT 20) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 DECLARE f jsonb:=private.c21_gate('{}'); result jsonb; BEGIN
 IF pharmacy_id IS NULL OR page_size IS NULL OR page_size NOT BETWEEN 1 AND 50 OR (cursor IS NOT NULL AND
 (jsonb_typeof(cursor) IS DISTINCT FROM 'object' OR NOT cursor ?& ARRAY['recorded_at','received_at','id'])) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Historial inválido'; END IF;
 WITH page AS MATERIALIZED(SELECT v.* FROM public.commercial_visits v WHERE v.pharmacy_id=commercial_office_history.pharmacy_id
  AND (cursor IS NULL OR (v.recorded_at,v.received_at,v.id)<((cursor->>'recorded_at')::timestamptz,(cursor->>'received_at')::timestamptz,(cursor->>'id')::uuid))
  ORDER BY v.recorded_at DESC,v.received_at DESC,v.id DESC LIMIT page_size+1),
 shown AS(SELECT * FROM page ORDER BY recorded_at DESC,received_at DESC,id DESC LIMIT page_size),
 expanded AS(SELECT v.*,coalesce(nullif(worker.full_name,''),'Impulsador sin nombre') AS worker_name,
  coalesce((SELECT jsonb_agg(jsonb_build_object('product_id',r.product_id,'proposal',r.proposal,'availability',r.availability,'product_label',r.product_label) ORDER BY r.id) FROM public.commercial_reviews r WHERE r.visit_id=v.id),'[]'::jsonb) AS reviews,
  coalesce((SELECT jsonb_agg(jsonb_build_object('id',a.activity_id,'label',a.activity_label) ORDER BY a.activity_id) FROM public.commercial_visit_activities a WHERE a.visit_id=v.id),'[]'::jsonb) AS activities,
  coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.id,'state',p.state) ORDER BY p.id) FROM public.commercial_photos p WHERE p.visit_id=v.id),'[]'::jsonb) AS photos
  FROM shown v LEFT JOIN public.profiles worker ON worker.id=v.field_user_id)
 SELECT jsonb_build_object('items',coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY e.recorded_at DESC,e.received_at DESC,e.id DESC) FROM expanded e),'[]'::jsonb),
  'has_more',(SELECT count(*)>page_size FROM page),'cursor',(SELECT jsonb_build_object('recorded_at',recorded_at,'received_at',received_at,'id',id) FROM shown ORDER BY recorded_at,received_at,id LIMIT 1)) INTO result;
 RETURN result; END;
$$;

CREATE FUNCTION public.commercial_office_options(kind text,search text DEFAULT '',scope text DEFAULT '',after text DEFAULT '',page_size integer DEFAULT 40) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 DECLARE f jsonb:=private.c21_gate('{}'); result jsonb; BEGIN
 IF kind IS NULL OR kind NOT IN('province','city','chain','actor','product','variant') OR search IS NULL OR length(search)>200 OR scope IS NULL OR length(scope)>200
 OR after IS NULL OR length(after)>400 OR page_size IS NULL OR page_size NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Opciones inválidas'; END IF;
 WITH candidates AS(
  SELECT DISTINCT btrim(province) AS value,btrim(province) AS label FROM public.commercial_pharmacies WHERE kind='province'
  UNION SELECT DISTINCT btrim(city),btrim(city) FROM public.commercial_pharmacies WHERE kind='city' AND (scope='' OR lower(btrim(province))=lower(scope))
  UNION SELECT 'independent','Independiente' WHERE kind='chain'
  UNION SELECT 'catalogue:'||id::text,name FROM public.commercial_chains WHERE kind='chain'
  UNION SELECT DISTINCT 'other:'||chain_proposal,chain_proposal||' · Propuesta' FROM public.commercial_pharmacies WHERE kind='chain' AND chain_kind='other'
  UNION SELECT p.id::text,coalesce(nullif(p.full_name,''),'Impulsador sin nombre') FROM public.profiles p WHERE kind='actor'
   AND (EXISTS(SELECT 1 FROM public.commercial_visits v WHERE v.field_user_id=p.id) OR EXISTS(SELECT 1 FROM public.commercial_pharmacies q WHERE q.created_by=p.id))
  UNION SELECT DISTINCT name,name FROM public.commercial_products WHERE kind='product'
  UNION SELECT DISTINCT variant,coalesce(nullif(variant,''),'Sin sabor declarado') FROM public.commercial_products WHERE kind='variant' AND variant<>'' AND (scope='' OR name=scope)),
 page AS MATERIALIZED(SELECT value,label FROM candidates WHERE value>after AND position(lower(btrim(search)) IN lower(label))>0 ORDER BY value LIMIT page_size+1),
 shown AS(SELECT * FROM page ORDER BY value LIMIT page_size)
 SELECT jsonb_build_object('items',coalesce((SELECT jsonb_agg(jsonb_build_object('value',value,'label',label) ORDER BY value) FROM shown),'[]'::jsonb),
 'has_more',(SELECT count(*)>page_size FROM page),'cursor',(SELECT max(value) FROM shown)) INTO result;
 RETURN result; END;
$$;

-- Propietario limitado, privilegios explícitos y guardia de oficina en cada entrada.
GRANT CREATE ON SCHEMA public,private TO mapeo_commercial;
DO $$ DECLARE f record; BEGIN
 FOR f IN SELECT n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) AS args FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE (n.nspname='private' AND p.proname LIKE 'c21\_%' ESCAPE '\') OR (n.nspname='public' AND p.proname LIKE 'commercial_office\_%' ESCAPE '\') LOOP
  EXECUTE format('ALTER FUNCTION %I.%I(%s) OWNER TO mapeo_commercial',f.nspname,f.proname,f.args);
  EXECUTE format('REVOKE ALL ON FUNCTION %I.%I(%s) FROM PUBLIC,anon,authenticated,service_role',f.nspname,f.proname,f.args);
  IF f.nspname='public' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %I.%I(%s) TO authenticated',f.nspname,f.proname,f.args); END IF;
 END LOOP;
END $$;
REVOKE CREATE ON SCHEMA public,private FROM mapeo_commercial;
COMMIT;
