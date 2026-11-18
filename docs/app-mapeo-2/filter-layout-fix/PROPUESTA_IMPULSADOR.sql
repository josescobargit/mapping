-- PROPUESTA AUTORIZADA por el usuario2026-11-17 y aplicada solo en laboratorio V5. Definición original respaldada; ver evidence/actor-sql.json.
BEGIN;
CREATE OR REPLACE FUNCTION private.c21_base(f jsonb,b jsonb DEFAULT NULL) RETURNS SETOF public.commercial_pharmacies LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT p.* FROM public.commercial_pharmacies p
 WHERE (NOT f ? 'province' OR lower(btrim(p.province))=lower(f->>'province'))
 AND (NOT f ? 'city' OR lower(btrim(p.city))=lower(f->>'city'))
 AND (NOT f ? 'pharmacy' OR position(lower(f->>'pharmacy') IN lower(p.name))>0)
 AND (NOT f ? 'search' OR position(lower(f->>'search') IN lower(concat_ws(' ',p.name,p.city,p.province,p.address,p.chain_proposal,(SELECT c.name FROM public.commercial_chains c WHERE c.id=p.chain_id))))>0)
 AND (NOT f ? 'chain' OR CASE p.chain_kind WHEN 'catalogue' THEN 'catalogue:'||p.chain_id::text WHEN 'other' THEN 'other:'||p.chain_proposal ELSE 'independent' END=f->>'chain')
 AND (NOT f ? 'actor' OR p.created_by=(f->>'actor')::uuid OR EXISTS(SELECT 1 FROM public.commercial_visits actor_visit WHERE actor_visit.pharmacy_id=p.id AND actor_visit.field_user_id=(f->>'actor')::uuid))
 AND (b IS NULL OR (p.latitude BETWEEN (b->>'south')::float8 AND (b->>'north')::float8 AND p.longitude BETWEEN (b->>'west')::float8 AND (b->>'east')::float8))
 AND (f->>'visibility'='all' OR (f->>'visibility'='activity' AND EXISTS(SELECT 1 FROM public.commercial_visits v WHERE v.pharmacy_id=p.id AND (NOT f ? 'actor' OR v.field_user_id=(f->>'actor')::uuid) AND v.recorded_at>=private.c21_since(f) AND v.recorded_at<private.c21_until(f))) OR (NOT f ? 'visibility' AND (NOT (f ? 'actor' OR f ? 'from' OR f ? 'to')
 OR EXISTS(SELECT 1 FROM public.commercial_visits v WHERE v.pharmacy_id=p.id
  AND (NOT f ? 'actor' OR v.field_user_id=(f->>'actor')::uuid) AND v.recorded_at>=private.c21_since(f) AND v.recorded_at<private.c21_until(f))
 OR ((NOT f ? 'actor' OR p.created_by=(f->>'actor')::uuid) AND p.created_at>=private.c21_since(f) AND p.created_at<private.c21_until(f)))));
$$;
COMMIT;
