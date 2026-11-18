-- Fase 2: elegir una etiqueta territorial reproducible entre collations.
-- La comparación de filtros sigue siendo insensible a mayúsculas; la ficha no cambia.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE OR REPLACE FUNCTION public.commercial_office_overview(filters jsonb DEFAULT '{}') RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 DECLARE f jsonb:=private.c21_gate(filters); result jsonb; BEGIN
 WITH scope AS MATERIALIZED(SELECT * FROM private.c21_rows(f)),
 visits AS MATERIALIZED(SELECT v.* FROM public.commercial_visits v JOIN scope s ON s.id=v.pharmacy_id
  WHERE (NOT f ? 'actor' OR v.field_user_id=(f->>'actor')::uuid) AND v.recorded_at>=private.c21_since(f) AND v.recorded_at<private.c21_until(f)),
 latest AS MATERIALIZED(SELECT * FROM private.c21_latest(f)),
 states AS(SELECT coalesce(l.availability,'sin_informacion') AS availability FROM scope p CROSS JOIN private.c21_products(f) q LEFT JOIN latest l ON l.pharmacy_id=p.id AND l.product_id=q.id
  WHERE NOT f ? 'availability' OR coalesce(l.availability,'sin_informacion')=f->>'availability'),
 geographic AS(SELECT min(btrim(province) COLLATE "C") AS province,count(*) AS pharmacies,count(*) FILTER(WHERE latitude IS NOT NULL) AS located FROM scope GROUP BY lower(btrim(province))),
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

CREATE OR REPLACE FUNCTION public.commercial_office_options(kind text,search text DEFAULT '',scope text DEFAULT '',after text DEFAULT '',page_size integer DEFAULT 40) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
 DECLARE f jsonb:=private.c21_gate('{}'); result jsonb; BEGIN
 IF kind IS NULL OR kind NOT IN('province','city','chain','actor','product','variant') OR search IS NULL OR length(search)>200 OR scope IS NULL OR length(scope)>200
 OR after IS NULL OR length(after)>400 OR page_size IS NULL OR page_size NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Opciones inválidas'; END IF;
 WITH candidates AS(
  SELECT min(btrim(province) COLLATE "C") AS value,min(btrim(province) COLLATE "C") AS label FROM public.commercial_pharmacies WHERE kind='province' GROUP BY lower(btrim(province))
  UNION SELECT min(btrim(city) COLLATE "C"),min(btrim(city) COLLATE "C") FROM public.commercial_pharmacies WHERE kind='city' AND (scope='' OR lower(btrim(province))=lower(scope)) GROUP BY lower(btrim(city))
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

COMMIT;
