BEGIN;
GRANT mapeo_reviewer,mapeo_authz,mapeo_executor TO postgres WITH INHERIT TRUE,SET TRUE;
GRANT EXECUTE ON FUNCTION public.m04_detail(uuid) TO mapeo_reviewer;
CREATE FUNCTION private.m05_report_filter(target uuid,filters jsonb) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT private.m05_report_read(target) AND EXISTS(SELECT 1 FROM public.reports r JOIN public.visits v ON v.id=r.visit_id WHERE r.id=target AND(v.checkout_at AT TIME ZONE 'America/Guayaquil')::date BETWEEN(filters->>'from')::date AND(filters->>'to')::date
 AND(coalesce(filters->>'state','all')='all' OR r.state=filters->>'state')
 AND(nullif(filters->>'zone','') IS NULL OR v.zone_id=(filters->>'zone')::uuid)
 AND(nullif(filters->>'worker','') IS NULL OR v.worker_id=(filters->>'worker')::uuid)
 AND(nullif(filters->>'store','') IS NULL OR v.store_id=(filters->>'store')::uuid)
 AND(nullif(filters->>'supervisor','') IS NULL OR private.m03_team((filters->>'supervisor')::uuid,v.worker_id,v.store_id))
 AND(nullif(filters->>'activity','') IS NULL OR EXISTS(SELECT 1 FROM public.activity_executions a JOIN public.form_versions fv ON fv.id=a.form_version_id JOIN public.form_templates ft ON ft.id=fv.template_id WHERE a.visit_id=v.id AND ft.activity_type=filters->>'activity')));
$f$;
GRANT CREATE ON SCHEMA private TO mapeo_authz;ALTER FUNCTION private.m05_report_filter(uuid,jsonb) OWNER TO mapeo_authz;REVOKE CREATE ON SCHEMA private FROM mapeo_authz;REVOKE ALL ON FUNCTION private.m05_report_filter(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;GRANT EXECUTE ON FUNCTION private.m05_report_filter(uuid,jsonb) TO mapeo_reviewer;
CREATE FUNCTION public.m05_reports(filters jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE rows jsonb;total bigint;page integer;BEGIN
 IF NOT private.active_actor() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sesión no autorizada';END IF;
 page:=coalesce((filters->>'page')::integer,0);
 IF jsonb_typeof(filters) IS DISTINCT FROM 'object' OR(filters->>'from')::date IS NULL OR(filters->>'to')::date IS NULL OR NOT isfinite((filters->>'from')::date) OR NOT isfinite((filters->>'to')::date) OR(filters->>'to')::date<(filters->>'from')::date OR(filters->>'to')::date-(filters->>'from')::date>92 OR page NOT BETWEEN 0 AND 100000 OR coalesce(filters->>'state','all') NOT IN('all','pending','approved','observed') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Filtros inválidos; rango máximo 93 días';END IF;
 SELECT count(*) INTO total FROM public.reports r WHERE private.m05_report_filter(r.id,filters);
 SELECT coalesce(jsonb_agg(x),'[]') INTO rows FROM(SELECT r.*,v.assignment_id,v.worker_id,p.full_name AS worker_name,v.store_id,v.zone_id,z.name AS zone_name,v.plan_snapshot->>'name' AS store_name,v.checkout_at,
 EXISTS(SELECT 1 FROM public.implementation_verifications iv WHERE iv.report_id=r.id AND iv.state='pending') AS implementation_pending,
 EXISTS(SELECT 1 FROM public.gps_events g JOIN public.gps_exceptions e ON e.gps_event_id=g.id WHERE g.visit_id=v.id AND e.status='pending') AS gps_pending
 FROM public.reports r JOIN public.visits v ON v.id=r.visit_id JOIN public.profiles p ON p.id=v.worker_id JOIN public.zones z ON z.id=v.zone_id WHERE private.m05_report_filter(r.id,filters) ORDER BY v.checkout_at DESC,r.id LIMIT 25 OFFSET page*25)x;
 RETURN jsonb_build_object('rows',rows,'total',total);
END;$f$;
CREATE FUNCTION public.m05_options() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE workers jsonb;zones jsonb;stores jsonb;supervisors jsonb;BEGIN
 IF NOT private.active_actor() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sesión no autorizada';END IF;
 SELECT coalesce(jsonb_agg(x),'[]') INTO workers FROM(SELECT DISTINCT p.id,p.full_name FROM public.reports r JOIN public.visits v ON v.id=r.visit_id JOIN public.profiles p ON p.id=v.worker_id WHERE private.m05_report_read(r.id))x;
 SELECT coalesce(jsonb_agg(x),'[]') INTO zones FROM(SELECT DISTINCT z.id,z.name FROM public.reports r JOIN public.visits v ON v.id=r.visit_id JOIN public.zones z ON z.id=v.zone_id WHERE private.m05_report_read(r.id))x;
 SELECT coalesce(jsonb_agg(x),'[]') INTO stores FROM(SELECT DISTINCT v.store_id AS id,v.plan_snapshot->>'name' AS name FROM public.reports r JOIN public.visits v ON v.id=r.visit_id WHERE private.m05_report_read(r.id))x;
 SELECT coalesce(jsonb_agg(x),'[]') INTO supervisors FROM(SELECT DISTINCT p.id,p.full_name FROM public.reports r JOIN public.visits v ON v.id=r.visit_id JOIN private.supervisor_workers sw ON sw.worker_id=v.worker_id AND sw.revoked_at IS NULL JOIN public.profiles p ON p.id=sw.supervisor_id WHERE private.m05_report_read(r.id) AND private.m03_team(p.id,v.worker_id,v.store_id))x;
 RETURN jsonb_build_object('workers',workers,'zones',zones,'stores',stores,'supervisors',supervisors);
END;$f$;
CREATE FUNCTION public.m05_report_detail(report uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE r public.reports;v public.visits;BEGIN
 IF NOT private.m05_report_read(report) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Reporte no autorizado';END IF;
 SELECT x.* INTO r FROM public.reports x WHERE x.id=report;SELECT x.* INTO v FROM public.visits x WHERE x.id=r.visit_id;
 RETURN jsonb_build_object('report',to_jsonb(r),'can_decide',private.m05_report_decide(report),'can_respond',private.m05_can_respond(report),'execution',public.m04_detail(v.assignment_id),
 'revisions',coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.revision_number) FROM(SELECT rr.*,p.full_name AS author_name,
 coalesce((SELECT jsonb_agg(e ORDER BY e.created_at) FROM public.evidence e WHERE e.report_revision_id=rr.id),'[]') AS evidence,
 coalesce((SELECT jsonb_agg(to_jsonb(rv)||jsonb_build_object('reviewer_name',rp.full_name) ORDER BY rv.reviewed_at) FROM public.report_reviews rv JOIN public.profiles rp ON rp.id=rv.reviewer_id WHERE rv.revision_id=rr.id),'[]') AS reviews
 FROM public.report_revisions rr JOIN public.profiles p ON p.id=rr.author_id WHERE rr.report_id=report AND private.m05_revision_read(rr.id))x),'[]'),
 'implementations',coalesce((SELECT jsonb_agg(to_jsonb(iv)||jsonb_build_object('reviews',coalesce((SELECT jsonb_agg(to_jsonb(ir)||jsonb_build_object('reviewer_name',p.full_name) ORDER BY ir.reviewed_at) FROM public.implementation_reviews ir JOIN public.profiles p ON p.id=ir.reviewer_id WHERE ir.verification_id=iv.id),'[]'))) FROM public.implementation_verifications iv WHERE iv.report_id=report),'[]'),
 'history',coalesce((SELECT jsonb_agg(x) FROM(SELECT a.occurred_at AS at,a.action,a.reason,a.entity_name,a.actor_id FROM private.audit_events a WHERE(a.entity_name='reports' AND a.entity_id=r.id::text) OR(a.entity_name='report_revisions' AND a.entity_id IN(SELECT rr.id::text FROM public.report_revisions rr WHERE rr.report_id=report AND private.m05_revision_read(rr.id))) ORDER BY a.occurred_at DESC LIMIT 100)x),'[]'));
END;$f$;
CREATE FUNCTION public.m05_cases(state_filter text,overdue_only boolean,page integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE rows jsonb;total bigint;BEGIN
 IF NOT private.active_actor() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sesión no autorizada';END IF;
 IF page IS NULL OR page NOT BETWEEN 0 AND 100000 OR state_filter IS NULL OR state_filter NOT IN('all','open','in_progress','resolved_pending_verification','closed','unclassified') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Filtro de incidencias inválido';END IF;
 SELECT count(*) INTO total FROM public.incident_cases c WHERE private.m05_case_read(c.id) AND(state_filter='all' OR c.state=state_filter OR(state_filter='unclassified' AND c.priority_id IS NULL)) AND(NOT coalesce(overdue_only,false) OR(c.state<>'closed' AND c.due_at<statement_timestamp()));
 SELECT coalesce(jsonb_agg(x),'[]') INTO rows FROM(SELECT c.*,i.description,i.visit_id,i.created_at,v.plan_snapshot->>'name' AS store_name,v.zone_id,z.name AS zone_name,pv.code AS priority_code,pv.label AS priority_label,p.full_name AS owner_name,(c.state<>'closed' AND c.due_at<statement_timestamp()) AS overdue
 FROM public.incident_cases c JOIN public.execution_incidents i ON i.id=c.incident_id JOIN public.visits v ON v.id=i.visit_id JOIN public.zones z ON z.id=v.zone_id LEFT JOIN public.incident_priority_versions pv ON pv.id=c.priority_id LEFT JOIN public.profiles p ON p.id=c.owner_id WHERE private.m05_case_read(c.id) AND(state_filter='all' OR c.state=state_filter OR(state_filter='unclassified' AND c.priority_id IS NULL)) AND(NOT coalesce(overdue_only,false) OR(c.state<>'closed' AND c.due_at<statement_timestamp())) ORDER BY(c.priority_id IS NULL) DESC,c.due_at NULLS LAST,c.id LIMIT 25 OFFSET page*25)x;
 RETURN jsonb_build_object('rows',rows,'total',total);
END;$f$;
CREATE FUNCTION public.m05_case_detail(target uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE c public.incident_cases;i public.execution_incidents;v public.visits;BEGIN
 IF NOT private.m05_case_read(target) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Incidencia no autorizada';END IF;SELECT x.* INTO c FROM public.incident_cases x WHERE x.id=target;SELECT x.* INTO i FROM public.execution_incidents x WHERE x.id=c.incident_id;SELECT x.* INTO v FROM public.visits x WHERE x.id=i.visit_id;
 RETURN jsonb_build_object('case',to_jsonb(c),'incident',to_jsonb(i),'store_name',v.plan_snapshot->>'name','can_manage',private.m05_case_manage(target),
 'people',CASE WHEN private.m05_case_manage(target) THEN coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.id,'full_name',p.full_name)) FROM public.profiles p WHERE private.m05_eligible(p.id,v.id)),'[]') ELSE '[]'::jsonb END,
 'priorities',coalesce((SELECT jsonb_agg(x) FROM(SELECT DISTINCT ON(pv.code) pv.* FROM public.incident_priority_versions pv ORDER BY pv.code,pv.created_at DESC,pv.id DESC)x),'[]'),
 'actions',coalesce((SELECT jsonb_agg(to_jsonb(a)||jsonb_build_object('assignee_name',p.full_name,'overdue',a.state NOT IN('closed','cancelled') AND a.due_at<statement_timestamp())) FROM public.corrective_actions a JOIN public.profiles p ON p.id=a.assignee_id WHERE a.case_id=target AND private.m05_action_read(a.id)),'[]'),
 'history',coalesce((SELECT jsonb_agg(x) FROM(SELECT ae.occurred_at AS at,ae.action,ae.reason,ae.actor_id FROM private.audit_events ae WHERE ae.entity_name='incident_cases' AND ae.entity_id=target::text ORDER BY ae.occurred_at DESC LIMIT 100)x),'[]'));
END;$f$;
CREATE FUNCTION public.m05_actions(state_filter text,overdue_only boolean,page integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE rows jsonb;total bigint;BEGIN
 IF NOT private.active_actor() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sesión no autorizada';END IF;IF page IS NULL OR page NOT BETWEEN 0 AND 100000 OR state_filter IS NULL OR state_filter NOT IN('all','assigned','in_progress','resolved_pending','observed','closed','cancelled') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Filtro de acciones inválido';END IF;
 SELECT count(*) INTO total FROM public.corrective_actions a WHERE private.m05_action_read(a.id) AND(state_filter='all' OR a.state=state_filter) AND(NOT coalesce(overdue_only,false) OR(a.state NOT IN('closed','cancelled') AND a.due_at<statement_timestamp()));
 SELECT coalesce(jsonb_agg(x),'[]') INTO rows FROM(SELECT a.*,p.full_name AS assignee_name,v.plan_snapshot->>'name' AS store_name,(a.state NOT IN('closed','cancelled') AND a.due_at<statement_timestamp()) AS overdue FROM public.corrective_actions a JOIN public.profiles p ON p.id=a.assignee_id JOIN public.incident_cases c ON c.id=a.case_id JOIN public.execution_incidents i ON i.id=c.incident_id JOIN public.visits v ON v.id=i.visit_id WHERE private.m05_action_read(a.id) AND(state_filter='all' OR a.state=state_filter) AND(NOT coalesce(overdue_only,false) OR(a.state NOT IN('closed','cancelled') AND a.due_at<statement_timestamp())) ORDER BY a.due_at,a.id LIMIT 25 OFFSET page*25)x;
 RETURN jsonb_build_object('rows',rows,'total',total);
END;$f$;
CREATE FUNCTION public.m05_action_detail(target uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE a public.corrective_actions;c public.incident_cases;v public.visits;BEGIN
 IF NOT private.m05_action_read(target) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acción no autorizada';END IF;SELECT x.* INTO a FROM public.corrective_actions x WHERE x.id=target;SELECT x.* INTO c FROM public.incident_cases x WHERE x.id=a.case_id;SELECT vi.* INTO v FROM public.visits vi JOIN public.execution_incidents i ON i.visit_id=vi.id WHERE i.id=c.incident_id;
 RETURN jsonb_build_object('action',to_jsonb(a),'store_name',v.plan_snapshot->>'name','classification',c.classification,'can_manage',private.m05_case_manage(a.case_id),'can_work',private.m05_action_work(target),'can_read_case',private.m05_case_read(a.case_id),
 'submissions',coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.created_at) FROM(SELECT s.*,p.full_name AS author_name,
 coalesce((SELECT jsonb_agg(e ORDER BY e.created_at) FROM public.evidence e WHERE e.action_submission_id=s.id),'[]') AS evidence,
 coalesce((SELECT jsonb_agg(to_jsonb(ar)||jsonb_build_object('reviewer_name',rp.full_name)) FROM public.action_reviews ar JOIN public.profiles rp ON rp.id=ar.reviewer_id WHERE ar.submission_id=s.id),'[]') AS reviews
 FROM public.action_submissions s JOIN public.profiles p ON p.id=s.author_id WHERE s.action_id=target AND private.m05_submission_read(s.id))x),'[]'),
 'history',coalesce((SELECT jsonb_agg(x) FROM(SELECT ae.occurred_at AS at,ae.action,ae.reason,ae.actor_id FROM private.audit_events ae WHERE ae.entity_name='corrective_actions' AND ae.entity_id=target::text ORDER BY ae.occurred_at DESC LIMIT 100)x),'[]'));
END;$f$;
GRANT CREATE ON SCHEMA public TO mapeo_reviewer;
DO $acl$ DECLARE f record;BEGIN FOR f IN SELECT p.oid::regprocedure signature FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND p.proname IN('m05_reports','m05_options','m05_report_detail','m05_cases','m05_case_detail','m05_actions','m05_action_detail') LOOP EXECUTE format('ALTER FUNCTION %s OWNER TO mapeo_reviewer',f.signature);EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',f.signature);EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated',f.signature);END LOOP;END;$acl$;
REVOKE CREATE ON SCHEMA public FROM mapeo_reviewer;
GRANT mapeo_reviewer,mapeo_authz,mapeo_executor TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
