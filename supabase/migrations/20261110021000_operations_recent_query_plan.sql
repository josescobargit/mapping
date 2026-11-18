-- Recepción y altas sin filtros: orden por índice y LIMIT antes de expandir datos.
BEGIN;
SET LOCAL lock_timeout='5s';
GRANT mapeo_commercial TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE OR REPLACE FUNCTION public.commercial_office_recent(filters jsonb DEFAULT '{}',cursor jsonb DEFAULT NULL,page_size integer DEFAULT 10) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 DECLARE f jsonb:=private.c21_gate(filters)-'visibility'; result jsonb; BEGIN
 IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 30 OR (cursor IS NOT NULL AND
 (jsonb_typeof(cursor) IS DISTINCT FROM 'object' OR NOT cursor ?& ARRAY['received_at','id'] OR (cursor->>'received_at') IS NULL OR (cursor->>'id') IS NULL OR NOT isfinite((cursor->>'received_at')::timestamptz))) THEN
 RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Página de recepción inválida'; END IF;
 WITH page AS MATERIALIZED(SELECT v.* FROM public.commercial_visits v
 WHERE v.received_at>=private.c21_since(f) AND v.received_at<private.c21_until(f)
 AND (NOT f ? 'actor' OR v.field_user_id=(f->>'actor')::uuid)
 AND ((f-'actor'-'from'-'to'-'product'-'variant'-'availability')='{}'::jsonb OR EXISTS(SELECT 1 FROM private.c21_base(f-'actor'-'from'-'to'-'product'-'variant'-'availability') p WHERE p.id=v.pharmacy_id))
 AND (NOT (f ? 'product' OR f ? 'variant') OR EXISTS(SELECT 1 FROM public.commercial_reviews r JOIN public.commercial_products q ON q.id=r.product_id WHERE r.visit_id=v.id AND (NOT f ? 'product' OR q.name=f->>'product') AND (NOT f ? 'variant' OR q.variant=f->>'variant') AND (NOT f ? 'availability' OR r.availability=f->>'availability')))
 AND (cursor IS NULL OR (v.received_at,v.id)<((cursor->>'received_at')::timestamptz,(cursor->>'id')::uuid))
 ORDER BY v.received_at DESC,v.id DESC LIMIT page_size+1),
 shown AS(SELECT * FROM page ORDER BY received_at DESC,id DESC LIMIT page_size),
 expanded AS(SELECT v.received_at,v.id,private.c22_visit(v::public.commercial_visits)||jsonb_build_object('pharmacy_name',p.name,'city',p.city,'province',p.province,'master_latitude',p.latitude,'master_longitude',p.longitude) AS item FROM shown v JOIN public.commercial_pharmacies p ON p.id=v.pharmacy_id)
 SELECT jsonb_build_object('items',coalesce((SELECT jsonb_agg(item ORDER BY received_at DESC,id DESC) FROM expanded),'[]'),
 'has_more',(SELECT count(*)>page_size FROM page),'cursor',(SELECT jsonb_build_object('received_at',received_at,'id',id) FROM shown ORDER BY received_at,id LIMIT 1)) INTO result;
 RETURN result; END;
$$;
CREATE OR REPLACE FUNCTION public.commercial_office_new_pharmacies(filters jsonb DEFAULT '{}',cursor jsonb DEFAULT NULL,page_size integer DEFAULT 5) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 DECLARE f jsonb:=private.c21_gate(filters)-'actor'-'product'-'variant'-'availability'-'visibility'; result jsonb; BEGIN
 IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 30 OR (cursor IS NOT NULL AND
 (jsonb_typeof(cursor) IS DISTINCT FROM 'object' OR NOT cursor ?& ARRAY['created_at','id'] OR (cursor->>'created_at') IS NULL OR (cursor->>'id') IS NULL OR NOT isfinite((cursor->>'created_at')::timestamptz))) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Página de altas inválida'; END IF;
 WITH page AS MATERIALIZED(SELECT p.* FROM public.commercial_pharmacies p
 WHERE ((f-'from'-'to')='{}'::jsonb OR EXISTS(SELECT 1 FROM private.c21_base(f-'from'-'to') scoped WHERE scoped.id=p.id)) AND p.created_at>=private.c21_since(f) AND p.created_at<private.c21_until(f) AND (cursor IS NULL OR (p.created_at,p.id)<((cursor->>'created_at')::timestamptz,(cursor->>'id')::uuid)) ORDER BY p.created_at DESC,p.id DESC LIMIT page_size+1),
 shown AS(SELECT * FROM page ORDER BY created_at DESC,id DESC LIMIT page_size)
 SELECT jsonb_build_object('items',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'name',name,'city',city,'province',province,'created_at',created_at,'latitude',latitude,'longitude',longitude) ORDER BY created_at DESC,id DESC) FROM shown),'[]'),
 'has_more',(SELECT count(*)>page_size FROM page),'cursor',(SELECT jsonb_build_object('created_at',created_at,'id',id) FROM shown ORDER BY created_at,id LIMIT 1)) INTO result;
 RETURN result; END;
$$;
GRANT mapeo_commercial TO postgres WITH INHERIT FALSE,SET FALSE;
COMMIT;
