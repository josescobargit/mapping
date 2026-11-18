-- Fase 2: reemplazar búsquedas correlacionadas repetidas por conjuntos agregados.
-- Misma autorización, filtros, desempates y proyección; ningún cambio de datos.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE INDEX c21_visit_actor_pharmacy ON public.commercial_visits(field_user_id,pharmacy_id,recorded_at DESC);
CREATE OR REPLACE FUNCTION private.c21_rows(f jsonb,b jsonb DEFAULT NULL)
 RETURNS TABLE(id uuid,name text,province text,city text,address text,chain_label text,chain_key text,latitude float8,longitude float8,
 created_at timestamptz,visit_count bigint,last_visit_at timestamptz,status text,verified_at timestamptz,verified_product text,client_clock_suspect boolean)
 LANGUAGE sql STABLE SET search_path='' AS $$
 WITH base AS MATERIALIZED(SELECT * FROM private.c21_base(f,b)),
 products AS MATERIALIZED(SELECT * FROM private.c21_products(f)),
 latest AS MATERIALIZED(SELECT * FROM private.c21_latest(f,b) WHERE f ? 'product' OR f ? 'variant'),
 primary_reviews AS MATERIALIZED(
  SELECT DISTINCT ON(p.id) p.id AS pharmacy_id,coalesce(l.availability,'sin_informacion') AS availability,l.verified_at,l.client_clock_suspect,
   coalesce(l.product_label,concat_ws(' · ',q.name,nullif(q.variant,''),nullif(q.presentation,''))) AS label
  FROM base p CROSS JOIN products q LEFT JOIN latest l ON l.pharmacy_id=p.id AND l.product_id=q.id
  WHERE (f ? 'product' OR f ? 'variant') AND (NOT f ? 'availability' OR coalesce(l.availability,'sin_informacion')=f->>'availability')
  ORDER BY p.id,l.verified_at DESC NULLS LAST,l.received_at DESC NULLS LAST,l.visit_id DESC,q.id),
 activity AS MATERIALIZED(
  SELECT v.pharmacy_id,count(*) AS total,max(v.recorded_at) AS last_at FROM public.commercial_visits v JOIN base p ON p.id=v.pharmacy_id
  WHERE (NOT f ? 'actor' OR v.field_user_id=(f->>'actor')::uuid) AND v.recorded_at>=private.c21_since(f) AND v.recorded_at<private.c21_until(f) GROUP BY v.pharmacy_id)
 SELECT p.id,p.name,p.province,p.city,p.address,
  CASE p.chain_kind WHEN 'independent' THEN 'Independiente' WHEN 'other' THEN p.chain_proposal ELSE c.name END,
  CASE p.chain_kind WHEN 'catalogue' THEN 'catalogue:'||p.chain_id::text WHEN 'other' THEN 'other:'||p.chain_proposal ELSE 'independent' END,
  p.latitude,p.longitude,p.created_at,coalesce(activity.total,0::bigint),activity.last_at,
  CASE WHEN f ? 'product' OR f ? 'variant' THEN coalesce(primary_review.availability,'sin_informacion') ELSE 'general' END,
  primary_review.verified_at,primary_review.label,coalesce(primary_review.client_clock_suspect,false)
 FROM base p LEFT JOIN public.commercial_chains c ON c.id=p.chain_id
 LEFT JOIN activity ON activity.pharmacy_id=p.id LEFT JOIN primary_reviews primary_review ON primary_review.pharmacy_id=p.id
 WHERE (NOT (f ? 'product' OR f ? 'variant') OR EXISTS(SELECT 1 FROM products))
 AND (NOT f ? 'availability' OR primary_review.availability=f->>'availability');
$$;
REVOKE ALL ON FUNCTION private.c21_rows(jsonb,jsonb) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
