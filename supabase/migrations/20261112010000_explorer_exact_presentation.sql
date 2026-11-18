-- V5 laboratory-only extension, explicitly authorized by user.
-- No tables, data rewrite, grants, RLS or legacy filter behavior changes.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE OR REPLACE FUNCTION private.c21_gate(filters jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS $$
 DECLARE k text; f jsonb:='{}'; value text; chosen public.commercial_products%ROWTYPE; BEGIN
 IF NOT private.c20_office() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo supervisión y administración consultan información comercial nacional'; END IF;
 IF jsonb_typeof(filters) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Filtros inválidos'; END IF;
 FOR k IN SELECT jsonb_object_keys(filters) LOOP
  IF k NOT IN('province','city','pharmacy','chain','actor','product','variant','product_id','availability','from','to','search','visibility')
  OR jsonb_typeof(filters->k) NOT IN('string','null') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Filtro no admitido'; END IF;
  value:=nullif(btrim(filters->>k),'');
  IF length(value)>200 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Filtro demasiado largo'; END IF;
  IF value IS NOT NULL THEN f:=f||jsonb_build_object(k,value); END IF;
 END LOOP;
 IF f ? 'product_id' THEN
  IF (f->>'product_id') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Presentación inválida'; END IF;
  SELECT * INTO chosen FROM public.commercial_products WHERE id=(f->>'product_id')::uuid;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Presentación no disponible'; END IF;
  IF (f ? 'product' AND f->>'product'<>chosen.name) OR (f ? 'variant' AND f->>'variant'<>chosen.variant) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Producto, sabor y presentación incompatibles'; END IF;
  f:=f||jsonb_build_object('product',chosen.name);
 END IF;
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

CREATE OR REPLACE FUNCTION private.c21_products(f jsonb) RETURNS SETOF public.commercial_products LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT q.* FROM public.commercial_products q
 WHERE (NOT f ? 'product_id' OR q.id=(f->>'product_id')::uuid) AND (NOT f ? 'product' OR q.name=f->>'product') AND (NOT f ? 'variant' OR q.variant=f->>'variant');
$$;

CREATE OR REPLACE FUNCTION public.commercial_office_recent(filters jsonb DEFAULT '{}',cursor jsonb DEFAULT NULL,page_size integer DEFAULT 10) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 DECLARE f jsonb:=private.c21_gate(filters)-'visibility'; result jsonb; BEGIN
 IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 30 OR (cursor IS NOT NULL AND
 (jsonb_typeof(cursor) IS DISTINCT FROM 'object' OR NOT cursor ?& ARRAY['received_at','id'] OR (cursor->>'received_at') IS NULL OR (cursor->>'id') IS NULL OR NOT isfinite((cursor->>'received_at')::timestamptz))) THEN
 RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Página de recepción inválida'; END IF;
 WITH page AS MATERIALIZED(SELECT v.* FROM public.commercial_visits v
 WHERE v.received_at>=private.c21_since(f) AND v.received_at<private.c21_until(f)
 AND (NOT f ? 'actor' OR v.field_user_id=(f->>'actor')::uuid)
 AND EXISTS(SELECT 1 FROM private.c21_base(f-'actor'-'from'-'to') p WHERE p.id=v.pharmacy_id)
 AND (NOT (f ? 'product' OR f ? 'variant') OR EXISTS(SELECT 1 FROM public.commercial_reviews r JOIN public.commercial_products q ON q.id=r.product_id WHERE r.visit_id=v.id AND (NOT f ? 'product_id' OR q.id=(f->>'product_id')::uuid) AND (NOT f ? 'product' OR q.name=f->>'product') AND (NOT f ? 'variant' OR q.variant=f->>'variant') AND (NOT f ? 'availability' OR r.availability=f->>'availability')))
 AND (cursor IS NULL OR (v.received_at,v.id)<((cursor->>'received_at')::timestamptz,(cursor->>'id')::uuid))
 ORDER BY v.received_at DESC,v.id DESC LIMIT page_size+1),
 shown AS(SELECT * FROM page ORDER BY received_at DESC,id DESC LIMIT page_size),
 expanded AS(SELECT v.received_at,v.id,private.c22_visit(v::public.commercial_visits)||jsonb_build_object('pharmacy_name',p.name,'city',p.city,'province',p.province,'master_latitude',p.latitude,'master_longitude',p.longitude) AS item FROM shown v JOIN public.commercial_pharmacies p ON p.id=v.pharmacy_id)
 SELECT jsonb_build_object('items',coalesce((SELECT jsonb_agg(item ORDER BY received_at DESC,id DESC) FROM expanded),'[]'),
 'has_more',(SELECT count(*)>page_size FROM page),'cursor',(SELECT jsonb_build_object('received_at',received_at,'id',id) FROM shown ORDER BY received_at,id LIMIT 1)) INTO result;
 RETURN result; END;
$$;
NOTIFY pgrst,'reload schema';
COMMIT;
