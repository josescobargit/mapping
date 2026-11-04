BEGIN;
SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='60s';
GRANT mapeo_authz TO postgres WITH INHERIT TRUE,SET TRUE;
-- Read only; uses the same canonical authorization and filters as M06.
CREATE FUNCTION public.m08_map_visits(filters jsonb,page integer DEFAULT 0) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE a date;b date;result jsonb;BEGIN
 IF NOT private.active_actor() OR private.m02_role() NOT IN('admin','supervisor') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Mapa no autorizado';END IF;
 a:=(filters->>'from')::date;b:=(filters->>'to')::date;
 IF jsonb_typeof(filters) IS DISTINCT FROM 'object' OR nullif(filters->>'store','') IS NULL OR a IS NULL OR b IS NULL OR NOT isfinite(a) OR NOT isfinite(b) OR b<a OR b-a>92 OR page IS NULL OR page<0 OR page>100000 OR coalesce(filters->>'state','all') NOT IN('all','planned','in_progress','finished','cancelled','pending','overdue') OR coalesce(filters->>'activity','') NOT IN('','implementation','restocking','audit','promotion','supervision') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Filtros inválidos';END IF;
 WITH base AS MATERIALIZED(SELECT * FROM private.m06_base(filters)),
 scoped AS MATERIALIZED(SELECT * FROM base WHERE coalesce(filters->>'state','all')='all' OR state=filters->>'state' OR(filters->>'state'='pending' AND state='planned') OR(filters->>'state'='overdue' AND state='planned' AND window_end<statement_timestamp()))
 SELECT jsonb_build_object('total',(SELECT count(*) FROM scoped),'rows',coalesce((SELECT jsonb_agg(x) FROM(SELECT assignment_id,worker_name,service_date,window_start,window_end,state,report_id,report_state FROM scoped ORDER BY window_start DESC,assignment_id LIMIT 25 OFFSET page*25)x),'[]')) INTO result;
 RETURN result;
END;$f$;
GRANT CREATE ON SCHEMA public TO mapeo_authz;
ALTER FUNCTION public.m08_map_visits(jsonb,integer) OWNER TO mapeo_authz;
REVOKE CREATE ON SCHEMA public FROM mapeo_authz;
REVOKE ALL ON FUNCTION public.m08_map_visits(jsonb,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.m08_map_visits(jsonb,integer) TO authenticated;
GRANT mapeo_authz TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
