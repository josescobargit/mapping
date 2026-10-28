-- Etiquetas mínimas: no se concede acceso general a perfiles al rol de consultas.
BEGIN;
GRANT mapeo_authz,mapeo_reviewer TO postgres WITH INHERIT TRUE,SET TRUE;
GRANT EXECUTE ON FUNCTION private.can_read_profile(uuid) TO mapeo_reviewer;
CREATE FUNCTION private.m06_profile_label(target uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT CASE WHEN private.can_read_profile(target) THEN(SELECT p.full_name FROM public.profiles p WHERE p.id=target) ELSE 'Usuario histórico autorizado' END WHERE private.active_actor();
$f$;
GRANT CREATE ON SCHEMA private TO mapeo_reviewer;
ALTER FUNCTION private.m06_profile_label(uuid) OWNER TO mapeo_reviewer;
REVOKE CREATE ON SCHEMA private FROM mapeo_reviewer;
REVOKE ALL ON FUNCTION private.m06_profile_label(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.m06_profile_label(uuid) TO mapeo_authz;
CREATE OR REPLACE FUNCTION private.m06_base(f jsonb) RETURNS TABLE(assignment_id uuid,store_id uuid,store_name text,worker_id uuid,worker_name text,zone_id uuid,city_id uuid,chain_id uuid,service_date date,window_start timestamptz,window_end timestamptz,state text,visit_id uuid,report_id uuid,report_state text,context_allowed boolean) LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT a.id,s.id,CASE WHEN private.m02_role()<>'field' OR v.id IS NOT NULL OR private.m03_context_allowed(a.id) THEN coalesce(v.plan_snapshot->>'name',s.name) ELSE 'PDV temporal: contexto fuera de vigencia' END,rr.field_user_id,private.m06_profile_label(rr.field_user_id),z.id,z.city_id,s.chain_id,rr.service_date,a.window_start,a.window_end,
 CASE WHEN v.state='finished' THEN 'finished' WHEN v.state='checked_in' THEN 'in_progress' WHEN a.status='cancelled' THEN 'cancelled' ELSE 'planned' END,v.id,r.id,r.state,private.m03_context_allowed(a.id)
 FROM public.assignments a JOIN public.route_runs rr ON rr.id=a.route_run_id JOIN public.stores s ON s.id=a.store_id LEFT JOIN public.visits v ON v.assignment_id=a.id JOIN public.zones z ON z.id=coalesce(v.zone_id,s.zone_id) LEFT JOIN public.reports r ON r.visit_id=v.id
 WHERE private.active_actor() AND (CASE WHEN v.id IS NOT NULL THEN private.m04_read(v.id) ELSE private.m03_read(a.id) END)
 AND a.window_start>=((f->>'from')::date::timestamp AT TIME ZONE 'America/Guayaquil') AND a.window_start<(((f->>'to')::date+1)::timestamp AT TIME ZONE 'America/Guayaquil')
 AND(nullif(f->>'city','') IS NULL OR z.city_id=(f->>'city')::uuid) AND(nullif(f->>'zone','') IS NULL OR z.id=(f->>'zone')::uuid)
 AND(nullif(f->>'chain','') IS NULL OR(f->>'chain'='independent' AND s.chain_id IS NULL) OR(f->>'chain'<>'independent' AND s.chain_id=nullif(nullif(f->>'chain',''),'independent')::uuid))
 AND(nullif(f->>'store','') IS NULL OR s.id=(f->>'store')::uuid) AND(nullif(f->>'worker','') IS NULL OR rr.field_user_id=(f->>'worker')::uuid)
 AND(nullif(f->>'supervisor','') IS NULL OR private.m03_team((f->>'supervisor')::uuid,rr.field_user_id,s.id))
 AND(nullif(f->>'activity','') IS NULL OR EXISTS(SELECT 1 FROM public.assignment_items ai WHERE ai.assignment_id=a.id AND ai.activity_type=f->>'activity'));
$f$;
CREATE OR REPLACE FUNCTION public.m06_options(from_date date,to_date date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE result jsonb;BEGIN
 IF NOT private.active_actor() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sesión no autorizada';END IF;
 IF from_date IS NULL OR to_date IS NULL OR NOT isfinite(from_date) OR NOT isfinite(to_date) OR to_date<from_date OR to_date-from_date>92 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Rango máximo 93 días';END IF;
 IF private.m02_role()='field' THEN RETURN jsonb_build_object('cities','[]'::jsonb,'zones','[]'::jsonb,'chains','[]'::jsonb,'stores','[]'::jsonb,'workers','[]'::jsonb,'supervisors','[]'::jsonb,'limit',200);END IF;
 WITH b AS MATERIALIZED(SELECT * FROM private.m06_base(jsonb_build_object('from',from_date,'to',to_date))),
 s AS MATERIALIZED(SELECT id,name,zone_id,chain_id FROM public.stores WHERE private.m02_role()<>'field' AND private.m02_can_read_store(id) UNION SELECT DISTINCT store_id,store_name,zone_id,chain_id FROM b WHERE private.m02_role()='field'),
 z AS MATERIALIZED(SELECT DISTINCT zz.id,zz.name,zz.city_id FROM s JOIN public.zones zz ON zz.id=s.zone_id)
 SELECT jsonb_build_object('cities',coalesce((SELECT jsonb_agg(x) FROM(SELECT DISTINCT c.id,c.name FROM z JOIN public.cities c ON c.id=z.city_id ORDER BY c.name,c.id LIMIT 200)x),'[]'),
 'zones',coalesce((SELECT jsonb_agg(x) FROM(SELECT id,name FROM z ORDER BY name,id LIMIT 200)x),'[]'),
 'chains',coalesce((SELECT jsonb_agg(x) FROM(SELECT DISTINCT c.id,c.name FROM s JOIN public.chains c ON c.id=s.chain_id ORDER BY c.name,c.id LIMIT 200)x),'[]'),
 'stores',coalesce((SELECT jsonb_agg(x) FROM(SELECT id,name FROM s ORDER BY name,id LIMIT 200)x),'[]'),
 'workers',coalesce((SELECT jsonb_agg(x) FROM(SELECT DISTINCT worker_id AS id,worker_name AS name FROM b ORDER BY name,id LIMIT 200)x),'[]'),
 'supervisors',coalesce((SELECT jsonb_agg(x) FROM(SELECT DISTINCT sw.supervisor_id AS id,private.m06_profile_label(sw.supervisor_id) AS name FROM b JOIN private.supervisor_workers sw ON sw.worker_id=b.worker_id AND sw.revoked_at IS NULL WHERE private.m03_team(sw.supervisor_id,b.worker_id,b.store_id) ORDER BY name,id LIMIT 200)x),'[]'),
 'limit',200) INTO result;RETURN result;
END;$f$;
GRANT mapeo_authz,mapeo_reviewer TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
