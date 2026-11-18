-- Centro de operaciones: solo lectura; no reescribe visitas ni ubicación maestra.
BEGIN;
SET LOCAL lock_timeout='5s';
GRANT mapeo_commercial TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE INDEX c22_visits_received ON public.commercial_visits(received_at DESC,id DESC);
CREATE INDEX c22_pharmacies_created ON public.commercial_pharmacies(created_at DESC,id DESC);
CREATE OR REPLACE FUNCTION private.c21_gate(filters jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS $$
 DECLARE k text; f jsonb:='{}'; value text; BEGIN
 IF NOT private.c20_office() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo supervisión y administración consultan información comercial nacional'; END IF;
 IF jsonb_typeof(filters) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Filtros inválidos'; END IF;
 FOR k IN SELECT jsonb_object_keys(filters) LOOP
  IF k NOT IN('province','city','pharmacy','chain','actor','product','variant','availability','from','to','search','visibility')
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
 IF f ? 'visibility' AND f->>'visibility' NOT IN('all','activity') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Visibilidad inválida'; END IF;
 IF private.c21_since(f)>=private.c21_until(f) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='El inicio debe ser anterior o igual al fin'; END IF;
 RETURN f;
 END;
$$;
CREATE OR REPLACE FUNCTION private.c21_base(f jsonb,b jsonb DEFAULT NULL) RETURNS SETOF public.commercial_pharmacies LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT p.* FROM public.commercial_pharmacies p
 WHERE (NOT f ? 'province' OR lower(btrim(p.province))=lower(f->>'province'))
 AND (NOT f ? 'city' OR lower(btrim(p.city))=lower(f->>'city'))
 AND (NOT f ? 'pharmacy' OR position(lower(f->>'pharmacy') IN lower(p.name))>0)
 AND (NOT f ? 'search' OR position(lower(f->>'search') IN lower(concat_ws(' ',p.name,p.city,p.province,p.address,p.chain_proposal,(SELECT c.name FROM public.commercial_chains c WHERE c.id=p.chain_id))))>0)
 AND (NOT f ? 'chain' OR CASE p.chain_kind WHEN 'catalogue' THEN 'catalogue:'||p.chain_id::text WHEN 'other' THEN 'other:'||p.chain_proposal ELSE 'independent' END=f->>'chain')
 AND (b IS NULL OR (p.latitude BETWEEN (b->>'south')::float8 AND (b->>'north')::float8 AND p.longitude BETWEEN (b->>'west')::float8 AND (b->>'east')::float8))
 AND (f->>'visibility'='all' OR (f->>'visibility'='activity' AND EXISTS(SELECT 1 FROM public.commercial_visits v WHERE v.pharmacy_id=p.id AND (NOT f ? 'actor' OR v.field_user_id=(f->>'actor')::uuid) AND v.recorded_at>=private.c21_since(f) AND v.recorded_at<private.c21_until(f))) OR (NOT f ? 'visibility' AND (NOT (f ? 'actor' OR f ? 'from' OR f ? 'to')
 OR EXISTS(SELECT 1 FROM public.commercial_visits v WHERE v.pharmacy_id=p.id
  AND (NOT f ? 'actor' OR v.field_user_id=(f->>'actor')::uuid) AND v.recorded_at>=private.c21_since(f) AND v.recorded_at<private.c21_until(f))
 OR ((NOT f ? 'actor' OR p.created_by=(f->>'actor')::uuid) AND p.created_at>=private.c21_since(f) AND p.created_at<private.c21_until(f)))));
$$;
CREATE FUNCTION private.c22_visit(v public.commercial_visits) RETURNS jsonb
 LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT to_jsonb(v)||jsonb_build_object('worker_name',coalesce(nullif((SELECT full_name FROM public.profiles WHERE id=v.field_user_id),''),'Impulsador sin nombre'),
 'reviews',coalesce((SELECT jsonb_agg(jsonb_build_object('product_id',r.product_id,'proposal',r.proposal,'availability',r.availability,'product_label',r.product_label) ORDER BY r.id) FROM public.commercial_reviews r WHERE r.visit_id=v.id),'[]'),
 'activities',coalesce((SELECT jsonb_agg(jsonb_build_object('id',a.activity_id,'label',a.activity_label) ORDER BY a.activity_id) FROM public.commercial_visit_activities a WHERE a.visit_id=v.id),'[]'),
 'photos',coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.id,'state',p.state) ORDER BY p.id) FROM public.commercial_photos p WHERE p.visit_id=v.id),'[]'));
$$;
CREATE FUNCTION public.commercial_office_visit(visit_id uuid) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 DECLARE f jsonb:=private.c21_gate('{}'); result jsonb; BEGIN
 SELECT private.c22_visit(v) INTO result FROM public.commercial_visits v WHERE v.id=visit_id;
 IF result IS NULL THEN RAISE EXCEPTION USING ERRCODE='P0002',MESSAGE='Visita no disponible'; END IF;
 RETURN result; END;
$$;
CREATE FUNCTION public.commercial_office_recent(filters jsonb DEFAULT '{}',cursor jsonb DEFAULT NULL,page_size integer DEFAULT 10) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 DECLARE f jsonb:=private.c21_gate(filters)-'visibility'; result jsonb; BEGIN
 IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 30 OR (cursor IS NOT NULL AND
 (jsonb_typeof(cursor) IS DISTINCT FROM 'object' OR NOT cursor ?& ARRAY['received_at','id'] OR (cursor->>'received_at') IS NULL OR (cursor->>'id') IS NULL OR NOT isfinite((cursor->>'received_at')::timestamptz))) THEN
 RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Página de recepción inválida'; END IF;
 WITH page AS MATERIALIZED(SELECT v.* FROM public.commercial_visits v
 WHERE v.received_at>=private.c21_since(f) AND v.received_at<private.c21_until(f)
 AND (NOT f ? 'actor' OR v.field_user_id=(f->>'actor')::uuid)
 AND EXISTS(SELECT 1 FROM private.c21_base(f-'actor'-'from'-'to') p WHERE p.id=v.pharmacy_id)
 AND (NOT (f ? 'product' OR f ? 'variant') OR EXISTS(SELECT 1 FROM public.commercial_reviews r JOIN public.commercial_products q ON q.id=r.product_id WHERE r.visit_id=v.id AND (NOT f ? 'product' OR q.name=f->>'product') AND (NOT f ? 'variant' OR q.variant=f->>'variant') AND (NOT f ? 'availability' OR r.availability=f->>'availability')))
 AND (cursor IS NULL OR (v.received_at,v.id)<((cursor->>'received_at')::timestamptz,(cursor->>'id')::uuid))
 ORDER BY v.received_at DESC,v.id DESC LIMIT page_size+1),
 shown AS(SELECT * FROM page ORDER BY received_at DESC,id DESC LIMIT page_size),
 expanded AS(SELECT v.received_at,v.id,private.c22_visit(v::public.commercial_visits)||jsonb_build_object('pharmacy_name',p.name,'city',p.city,'province',p.province,'master_latitude',p.latitude,'master_longitude',p.longitude) AS item FROM shown v JOIN public.commercial_pharmacies p ON p.id=v.pharmacy_id)
 SELECT jsonb_build_object('items',coalesce((SELECT jsonb_agg(item ORDER BY received_at DESC,id DESC) FROM expanded),'[]'),
 'has_more',(SELECT count(*)>page_size FROM page),'cursor',(SELECT jsonb_build_object('received_at',received_at,'id',id) FROM shown ORDER BY received_at,id LIMIT 1)) INTO result;
 RETURN result; END;
$$;
CREATE FUNCTION public.commercial_office_new_pharmacies(filters jsonb DEFAULT '{}',cursor jsonb DEFAULT NULL,page_size integer DEFAULT 5) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 DECLARE f jsonb:=private.c21_gate(filters)-'actor'-'product'-'variant'-'availability'-'visibility'; result jsonb; BEGIN
 IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 30 OR (cursor IS NOT NULL AND
 (jsonb_typeof(cursor) IS DISTINCT FROM 'object' OR NOT cursor ?& ARRAY['created_at','id'] OR (cursor->>'created_at') IS NULL OR (cursor->>'id') IS NULL OR NOT isfinite((cursor->>'created_at')::timestamptz))) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Página de altas inválida'; END IF;
 WITH page AS MATERIALIZED(SELECT p.* FROM private.c21_base(f-'from'-'to') p
 WHERE p.created_at>=private.c21_since(f) AND p.created_at<private.c21_until(f) AND (cursor IS NULL OR (p.created_at,p.id)<((cursor->>'created_at')::timestamptz,(cursor->>'id')::uuid)) ORDER BY p.created_at DESC,p.id DESC LIMIT page_size+1),
 shown AS(SELECT * FROM page ORDER BY created_at DESC,id DESC LIMIT page_size)
 SELECT jsonb_build_object('items',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'name',name,'city',city,'province',province,'created_at',created_at,'latitude',latitude,'longitude',longitude) ORDER BY created_at DESC,id DESC) FROM shown),'[]'),
 'has_more',(SELECT count(*)>page_size FROM page),'cursor',(SELECT jsonb_build_object('created_at',created_at,'id',id) FROM shown ORDER BY created_at,id LIMIT 1)) INTO result;
 RETURN result; END;
$$;
GRANT CREATE ON SCHEMA public,private TO mapeo_commercial;
ALTER FUNCTION private.c22_visit(public.commercial_visits) OWNER TO mapeo_commercial;
REVOKE ALL ON FUNCTION private.c22_visit(public.commercial_visits) FROM PUBLIC,anon,authenticated,service_role;
DO $$ DECLARE n text; args text; BEGIN
 FOR n,args IN SELECT p.proname,pg_get_function_identity_arguments(p.oid) FROM pg_proc p JOIN pg_namespace s ON s.oid=p.pronamespace WHERE s.nspname='public' AND p.proname IN('commercial_office_visit','commercial_office_recent','commercial_office_new_pharmacies') LOOP
 EXECUTE format('ALTER FUNCTION public.%I(%s) OWNER TO mapeo_commercial',n,args);
 EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM PUBLIC,anon,authenticated,service_role',n,args);
 EXECUTE format('GRANT EXECUTE ON FUNCTION public.%I(%s) TO authenticated',n,args);
 END LOOP; END $$;
REVOKE CREATE ON SCHEMA public,private FROM mapeo_commercial;
GRANT mapeo_commercial TO postgres WITH INHERIT FALSE,SET FALSE;
COMMIT;
