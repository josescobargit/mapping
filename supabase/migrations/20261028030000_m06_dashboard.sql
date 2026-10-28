-- M06: consultas de sólo lectura, sin tablas de negocio ni materializaciones.
BEGIN;
SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='60s';
GRANT mapeo_authz TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE INDEX m06_assignment_window_idx ON public.assignments(window_start,id);
CREATE FUNCTION private.m06_base(f jsonb) RETURNS TABLE(assignment_id uuid,store_id uuid,store_name text,worker_id uuid,worker_name text,zone_id uuid,city_id uuid,chain_id uuid,service_date date,window_start timestamptz,window_end timestamptz,state text,visit_id uuid,report_id uuid,report_state text,context_allowed boolean) LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT a.id,s.id,CASE WHEN private.m02_role()<>'field' OR v.id IS NOT NULL OR private.m03_context_allowed(a.id) THEN coalesce(v.plan_snapshot->>'name',s.name) ELSE 'PDV temporal: contexto fuera de vigencia' END,p.id,p.full_name,z.id,z.city_id,s.chain_id,rr.service_date,a.window_start,a.window_end,
 CASE WHEN v.state='finished' THEN 'finished' WHEN v.state='checked_in' THEN 'in_progress' WHEN a.status='cancelled' THEN 'cancelled' ELSE 'planned' END,v.id,r.id,r.state,private.m03_context_allowed(a.id)
 FROM public.assignments a JOIN public.route_runs rr ON rr.id=a.route_run_id JOIN public.stores s ON s.id=a.store_id JOIN public.profiles p ON p.id=rr.field_user_id LEFT JOIN public.visits v ON v.assignment_id=a.id JOIN public.zones z ON z.id=coalesce(v.zone_id,s.zone_id) LEFT JOIN public.reports r ON r.visit_id=v.id
 WHERE private.active_actor() AND (CASE WHEN v.id IS NOT NULL THEN private.m04_read(v.id) ELSE private.m03_read(a.id) END)
 AND a.window_start>=((f->>'from')::date::timestamp AT TIME ZONE 'America/Guayaquil') AND a.window_start<(((f->>'to')::date+1)::timestamp AT TIME ZONE 'America/Guayaquil')
 AND(nullif(f->>'city','') IS NULL OR z.city_id=(f->>'city')::uuid) AND(nullif(f->>'zone','') IS NULL OR z.id=(f->>'zone')::uuid)
 AND(nullif(f->>'chain','') IS NULL OR(f->>'chain'='independent' AND s.chain_id IS NULL) OR(f->>'chain'<>'independent' AND s.chain_id=nullif(nullif(f->>'chain',''),'independent')::uuid))
 AND(nullif(f->>'store','') IS NULL OR s.id=(f->>'store')::uuid) AND(nullif(f->>'worker','') IS NULL OR p.id=(f->>'worker')::uuid)
 AND(nullif(f->>'supervisor','') IS NULL OR private.m03_team((f->>'supervisor')::uuid,p.id,s.id))
 AND(nullif(f->>'activity','') IS NULL OR EXISTS(SELECT 1 FROM public.assignment_items ai WHERE ai.assignment_id=a.id AND ai.activity_type=f->>'activity'));
$f$;
-- Seguridad de las relaciones canónicas aplicada ANTES de filtrar, contar o agrupar.
CREATE FUNCTION public.m06_dashboard(filters jsonb,alert_page integer DEFAULT 0,map_page integer DEFAULT 0,missing_page integer DEFAULT 0) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE result jsonb;from_date date;to_date date;as_of timestamptz:=statement_timestamp();is_field boolean;BEGIN
 IF NOT private.active_actor() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sesión no autorizada';END IF;
 from_date:=(filters->>'from')::date;to_date:=(filters->>'to')::date;is_field:=private.m02_role()='field';
 IF jsonb_typeof(filters) IS DISTINCT FROM 'object' OR from_date IS NULL OR to_date IS NULL OR NOT isfinite(from_date) OR NOT isfinite(to_date) OR to_date<from_date OR to_date-from_date>92 OR alert_page IS NULL OR map_page IS NULL OR missing_page IS NULL OR least(alert_page,map_page,missing_page)<0 OR greatest(alert_page,map_page,missing_page)>100000 OR coalesce(filters->>'state','all') NOT IN('all','planned','in_progress','finished','cancelled','pending','overdue') OR coalesce(filters->>'activity','') NOT IN('','implementation','restocking','audit','promotion','supervision') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Filtros inválidos: máximo 93 días y páginas no negativas';END IF;
 WITH b0 AS MATERIALIZED(SELECT * FROM private.m06_base(filters)),
 b AS MATERIALIZED(SELECT * FROM b0 WHERE coalesce(filters->>'state','all')='all' OR state=filters->>'state' OR(filters->>'state'='pending' AND state='planned') OR(filters->>'state'='overdue' AND state='planned' AND window_end<as_of)),
 impl AS MATERIALIZED(SELECT ae.id,ae.outcome,b.store_id,b.assignment_id,b.report_id,iv.state AS verification_state FROM b JOIN public.activity_executions ae ON ae.visit_id=b.visit_id JOIN public.form_versions fv ON fv.id=ae.form_version_id JOIN public.form_templates ft ON ft.id=fv.template_id LEFT JOIN public.implementation_verifications iv ON iv.activity_id=ae.id WHERE ft.activity_type='implementation' AND(coalesce(filters->>'activity','') IN('','implementation'))),
 cases AS MATERIALIZED(SELECT c.*,b.store_id,b.assignment_id,b.store_name FROM b JOIN public.execution_incidents i ON i.visit_id=b.visit_id JOIN public.incident_cases c ON c.incident_id=i.id WHERE private.m05_case_read(c.id) AND(nullif(filters->>'activity','') IS NULL OR i.activity_id IS NULL OR EXISTS(SELECT 1 FROM public.activity_executions ae JOIN public.form_versions fv ON fv.id=ae.form_version_id JOIN public.form_templates ft ON ft.id=fv.template_id WHERE ae.id=i.activity_id AND ft.activity_type=filters->>'activity'))),
 actions AS MATERIALIZED(SELECT ac.*,c.store_id,c.store_name FROM cases c JOIN public.corrective_actions ac ON ac.case_id=c.id WHERE private.m05_action_read(ac.id)),
 gps AS MATERIALIZED(SELECT ge.id,gx.id AS exception_id,b.assignment_id,b.store_id,b.store_name FROM b JOIN public.gps_events ge ON ge.visit_id=b.visit_id JOIN public.gps_exceptions gx ON gx.gps_event_id=ge.id WHERE gx.status='pending'),
 catalogue AS MATERIALIZED(SELECT s.id,s.name,s.zone_id,z.city_id,s.chain_id,s.latitude,s.longitude,s.active FROM public.stores s JOIN public.zones z ON z.id=s.zone_id WHERE NOT is_field AND private.m02_can_read_store(s.id)
 AND(nullif(filters->>'city','') IS NULL OR z.city_id=(filters->>'city')::uuid) AND(nullif(filters->>'zone','') IS NULL OR z.id=(filters->>'zone')::uuid)
 AND(nullif(filters->>'chain','') IS NULL OR(filters->>'chain'='independent' AND s.chain_id IS NULL) OR(filters->>'chain'<>'independent' AND s.chain_id=nullif(nullif(filters->>'chain',''),'independent')::uuid)) AND(nullif(filters->>'store','') IS NULL OR s.id=(filters->>'store')::uuid)
 AND(nullif(filters->>'supervisor','') IS NULL OR EXISTS(SELECT 1 FROM private.supervisor_stores ss JOIN private.user_access ua ON ua.user_id=ss.supervisor_id WHERE ss.store_id=s.id AND ss.supervisor_id=(filters->>'supervisor')::uuid AND ss.revoked_at IS NULL AND ua.active))
 AND((nullif(filters->>'worker','') IS NULL AND nullif(filters->>'activity','') IS NULL AND coalesce(filters->>'state','all')='all') OR EXISTS(SELECT 1 FROM b WHERE b.store_id=s.id))),
 locations AS MATERIALIZED(SELECT c.id,c.name,c.latitude,c.longitude,c.active,true AS can_open FROM catalogue c UNION ALL SELECT x.store_id,x.store_name,NULL::double precision,NULL::double precision,true,false FROM(SELECT DISTINCT ON(b.store_id) b.store_id,b.store_name FROM b WHERE NOT is_field AND NOT EXISTS(SELECT 1 FROM catalogue c WHERE c.id=b.store_id) ORDER BY b.store_id,b.window_start DESC,b.assignment_id)x),
 points AS MATERIALIZED(SELECT l.*,(l.latitude BETWEEN -90 AND 90 AND l.longitude BETWEEN -180 AND 180 AND l.latitude IS NOT NULL AND l.longitude IS NOT NULL) AS located,
 (SELECT count(*) FROM b WHERE b.store_id=l.id AND state='planned') AS planned,(SELECT count(*) FROM b WHERE b.store_id=l.id AND state='in_progress') AS in_progress,(SELECT count(*) FROM b WHERE b.store_id=l.id AND state='finished') AS finished,(SELECT count(*) FROM b WHERE b.store_id=l.id AND state='cancelled') AS cancelled,
 (SELECT count(*) FROM b WHERE b.store_id=l.id AND state='planned' AND window_end<as_of) AS overdue,
 (SELECT count(*) FROM impl WHERE impl.store_id=l.id AND outcome='partial') AS partial,(SELECT count(*) FROM impl WHERE impl.store_id=l.id AND verification_state='pending') AS verification_pending,
 (SELECT count(*) FROM cases WHERE cases.store_id=l.id AND state<>'closed') AS incidents,
 (SELECT assignment_id FROM b WHERE b.store_id=l.id ORDER BY window_start,assignment_id LIMIT 1) AS assignment_id,
 (SELECT report_id FROM b WHERE b.store_id=l.id AND report_id IS NOT NULL ORDER BY window_start,assignment_id LIMIT 1) AS report_id,
 (SELECT id FROM cases WHERE cases.store_id=l.id ORDER BY created_at,id LIMIT 1) AS case_id FROM locations l),
 alerts AS MATERIALIZED(
 SELECT assignment_id AS id,'visit_overdue'::text AS kind,'Visita con ventana vencida'::text AS label,store_name,window_end AS at,'ejecucion'::text AS module,assignment_id AS target FROM b WHERE state='planned' AND window_end<as_of
 UNION ALL SELECT report_id,'report_'||report_state,CASE WHEN report_state='pending' THEN 'Reporte pendiente de revisión' ELSE 'Reporte observado' END,store_name,window_start,'reportes',report_id FROM b WHERE report_state IN('pending','observed')
 UNION ALL SELECT i.id,'implementation_partial','Implementación parcial',b.store_name,b.window_start,'reportes',i.report_id FROM impl i JOIN b ON b.assignment_id=i.assignment_id WHERE i.outcome='partial'
 UNION ALL SELECT i.id,'implementation_pending','Implementación pendiente de verificación',b.store_name,b.window_start,'reportes',i.report_id FROM impl i JOIN b ON b.assignment_id=i.assignment_id WHERE i.verification_state='pending'
 UNION ALL SELECT c.id,CASE WHEN c.due_at<as_of THEN 'incident_overdue' ELSE 'incident_open' END,CASE WHEN c.due_at<as_of THEN 'Incidencia vencida' ELSE 'Incidencia sin cerrar' END,c.store_name,coalesce(c.due_at,c.created_at),'incidencias',c.id FROM cases c WHERE c.state<>'closed'
 UNION ALL SELECT ac.id,'action_overdue','Acción correctiva vencida',ac.store_name,ac.due_at,'acciones',ac.id FROM actions ac WHERE ac.state NOT IN('closed','cancelled') AND ac.due_at<as_of
 UNION ALL SELECT g.exception_id,'gps_pending','Excepción GPS pendiente',g.store_name,as_of,'ejecucion',g.assignment_id FROM gps g
 UNION ALL SELECT ae.id,'activity_not_done','Actividad no realizada',b.store_name,b.window_start,'ejecucion',b.assignment_id FROM b JOIN public.activity_executions ae ON ae.visit_id=b.visit_id JOIN public.form_versions fv ON fv.id=ae.form_version_id JOIN public.form_templates ft ON ft.id=fv.template_id WHERE ae.outcome='not_done' AND(nullif(filters->>'activity','') IS NULL OR ft.activity_type=filters->>'activity'))
 SELECT jsonb_build_object('as_of',as_of,'timezone','America/Guayaquil','field',is_field,
 'metrics',jsonb_build_object(
 'visits_total',(SELECT count(*) FROM b),'planned',(SELECT count(*) FROM b WHERE state='planned'),'in_progress',(SELECT count(*) FROM b WHERE state='in_progress'),'finished',(SELECT count(*) FROM b WHERE state='finished'),'cancelled',(SELECT count(*) FROM b WHERE state='cancelled'),'pending',(SELECT count(*) FROM b WHERE state='planned'),'overdue',(SELECT count(*) FROM b WHERE state='planned' AND window_end<as_of),
 'completion_numerator',(SELECT count(*) FROM b WHERE state='finished'),'completion_denominator',(SELECT count(*) FROM b WHERE state<>'cancelled'),'completion_percent',(SELECT round(100.0*count(*) FILTER(WHERE state='finished')/nullif(count(*) FILTER(WHERE state<>'cancelled'),0),1) FROM b),
 'reports_pending',(SELECT count(*) FROM b WHERE report_state='pending'),'reports_approved',(SELECT count(*) FROM b WHERE report_state='approved'),'reports_observed',(SELECT count(*) FROM b WHERE report_state='observed'),
 'implementations_complete',(SELECT count(*) FROM impl WHERE outcome='complete'),'implementations_partial',(SELECT count(*) FROM impl WHERE outcome='partial'),'implementations_not_done',(SELECT count(*) FROM impl WHERE outcome='not_done'),'implementations_unreported',(SELECT count(*) FROM impl WHERE outcome='pending'),
 'verifications_pending',(SELECT count(*) FROM impl WHERE verification_state='pending'),'verifications_verified',(SELECT count(*) FROM impl WHERE verification_state='verified'),'verifications_observed',(SELECT count(*) FROM impl WHERE verification_state='observed'),
 'incidents_open',(SELECT count(*) FROM cases WHERE state='open'),'incidents_in_progress',(SELECT count(*) FROM cases WHERE state='in_progress'),'incidents_resolved_pending',(SELECT count(*) FROM cases WHERE state='resolved_pending_verification'),'incidents_closed',(SELECT count(*) FROM cases WHERE state='closed'),'incidents_overdue',(SELECT count(*) FROM cases WHERE state<>'closed' AND due_at<as_of),'actions_overdue',(SELECT count(*) FROM actions WHERE state NOT IN('closed','cancelled') AND due_at<as_of),'gps_pending',(SELECT count(*) FROM gps)),
 'map',jsonb_build_object('total',(SELECT count(*) FROM points WHERE located),'rows',coalesce((SELECT jsonb_agg(x) FROM(SELECT * FROM points WHERE located ORDER BY name,id LIMIT 200 OFFSET map_page*200)x),'[]'::jsonb),'missing_total',(SELECT count(*) FROM points WHERE NOT located),'missing',coalesce((SELECT jsonb_agg(x) FROM(SELECT id,name,can_open,active FROM points WHERE NOT located ORDER BY name,id LIMIT 25 OFFSET missing_page*25)x),'[]'::jsonb)),
 'alerts',jsonb_build_object('total',(SELECT count(*) FROM alerts),'rows',coalesce((SELECT jsonb_agg(x) FROM(SELECT * FROM alerts ORDER BY at,id,kind LIMIT 25 OFFSET alert_page*25)x),'[]'::jsonb)),
 'next_visits',coalesce((SELECT jsonb_agg(x) FROM(SELECT assignment_id,store_name,window_start,window_end,state,context_allowed FROM b WHERE state IN('planned','in_progress') ORDER BY CASE WHEN state='in_progress' THEN 0 ELSE 1 END,window_start,assignment_id LIMIT 5)x),'[]'::jsonb)
 ) INTO result;
 RETURN result;
END;$f$;
CREATE FUNCTION public.m06_options(from_date date,to_date date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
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
 'supervisors',coalesce((SELECT jsonb_agg(x) FROM(SELECT DISTINCT p.id,p.full_name AS name FROM b JOIN private.supervisor_workers sw ON sw.worker_id=b.worker_id AND sw.revoked_at IS NULL JOIN public.profiles p ON p.id=sw.supervisor_id WHERE private.m03_team(p.id,b.worker_id,b.store_id) ORDER BY name,id LIMIT 200)x),'[]'),
 'limit',200) INTO result;RETURN result;
END;$f$;
GRANT CREATE ON SCHEMA public,private TO mapeo_authz;
ALTER FUNCTION private.m06_base(jsonb) OWNER TO mapeo_authz;
ALTER FUNCTION public.m06_dashboard(jsonb,integer,integer,integer) OWNER TO mapeo_authz;
ALTER FUNCTION public.m06_options(date,date) OWNER TO mapeo_authz;
REVOKE CREATE ON SCHEMA public,private FROM mapeo_authz;
REVOKE ALL ON FUNCTION private.m06_base(jsonb),public.m06_dashboard(jsonb,integer,integer,integer),public.m06_options(date,date) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.m06_dashboard(jsonb,integer,integer,integer),public.m06_options(date,date) TO authenticated;
GRANT mapeo_authz TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
