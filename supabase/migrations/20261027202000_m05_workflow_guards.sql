-- Capacidades de decisión explícitas y repriorización auditada de acciones abiertas.
BEGIN;
GRANT mapeo_reviewer TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE OR REPLACE FUNCTION public.m05_action_detail(target uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE a public.corrective_actions;c public.incident_cases;v public.visits;BEGIN
 IF NOT private.m05_action_read(target) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Acción no autorizada';END IF;SELECT x.* INTO a FROM public.corrective_actions x WHERE x.id=target;SELECT x.* INTO c FROM public.incident_cases x WHERE x.id=a.case_id;SELECT vi.* INTO v FROM public.visits vi JOIN public.execution_incidents i ON i.visit_id=vi.id WHERE i.id=c.incident_id;
 RETURN jsonb_build_object('action',to_jsonb(a),'store_name',v.plan_snapshot->>'name','classification',c.classification,'can_manage',private.m05_case_manage(a.case_id),'can_verify',private.m05_case_manage(a.case_id) AND a.state='resolved_pending' AND a.assignee_id<>private.actor_uid() AND EXISTS(SELECT 1 FROM public.action_submissions sb WHERE sb.id=a.current_submission_id AND sb.author_id<>private.actor_uid() AND sb.submitted_at IS NOT NULL),'can_work',private.m05_action_work(target),'can_read_case',private.m05_case_read(a.case_id),
 'submissions',coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.created_at) FROM(SELECT s.*,p.full_name AS author_name,
 coalesce((SELECT jsonb_agg(e ORDER BY e.created_at) FROM public.evidence e WHERE e.action_submission_id=s.id),'[]') AS evidence,
 coalesce((SELECT jsonb_agg(to_jsonb(ar)||jsonb_build_object('reviewer_name',rp.full_name)) FROM public.action_reviews ar JOIN public.profiles rp ON rp.id=ar.reviewer_id WHERE ar.submission_id=s.id),'[]') AS reviews
 FROM public.action_submissions s JOIN public.profiles p ON p.id=s.author_id WHERE s.action_id=target AND private.m05_submission_read(s.id))x),'[]'),
 'history',coalesce((SELECT jsonb_agg(x) FROM(SELECT ae.occurred_at AS at,ae.action,ae.reason,ae.actor_id FROM private.audit_events ae WHERE ae.entity_name='corrective_actions' AND ae.entity_id=target::text ORDER BY ae.occurred_at DESC LIMIT 100)x),'[]'));
END;$f$;
CREATE OR REPLACE FUNCTION public.m05_case_detail(target uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE c public.incident_cases;i public.execution_incidents;v public.visits;BEGIN
 IF NOT private.m05_case_read(target) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Incidencia no autorizada';END IF;SELECT x.* INTO c FROM public.incident_cases x WHERE x.id=target;SELECT x.* INTO i FROM public.execution_incidents x WHERE x.id=c.incident_id;SELECT x.* INTO v FROM public.visits x WHERE x.id=i.visit_id;
 RETURN jsonb_build_object('case',to_jsonb(c),'incident',to_jsonb(i),'store_name',v.plan_snapshot->>'name','can_manage',private.m05_case_manage(target),'can_close',private.m05_case_manage(target) AND c.state<>'closed' AND EXISTS(SELECT 1 FROM public.corrective_actions ac WHERE ac.case_id=target AND ac.state='closed') AND NOT EXISTS(SELECT 1 FROM public.corrective_actions ac WHERE ac.case_id=target AND ac.state NOT IN('closed','cancelled')) AND NOT EXISTS(SELECT 1 FROM public.action_submissions sb JOIN public.corrective_actions ac ON ac.id=sb.action_id WHERE ac.case_id=target AND sb.submitted_at IS NOT NULL AND sb.author_id=private.actor_uid()),
 'people',CASE WHEN private.m05_case_manage(target) THEN coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.id,'full_name',p.full_name)) FROM public.profiles p WHERE private.m05_eligible(p.id,v.id)),'[]') ELSE '[]'::jsonb END,
 'priorities',coalesce((SELECT jsonb_agg(x) FROM(SELECT DISTINCT ON(pv.code) pv.* FROM public.incident_priority_versions pv ORDER BY pv.code,pv.created_at DESC,pv.id DESC)x),'[]'),
 'actions',coalesce((SELECT jsonb_agg(to_jsonb(a)||jsonb_build_object('assignee_name',p.full_name,'overdue',a.state NOT IN('closed','cancelled') AND a.due_at<statement_timestamp())) FROM public.corrective_actions a JOIN public.profiles p ON p.id=a.assignee_id WHERE a.case_id=target AND private.m05_action_read(a.id)),'[]'),
 'history',coalesce((SELECT jsonb_agg(x) FROM(SELECT ae.occurred_at AS at,ae.action,ae.reason,ae.actor_id FROM private.audit_events ae WHERE ae.entity_name='incident_cases' AND ae.entity_id=target::text ORDER BY ae.occurred_at DESC LIMIT 100)x),'[]'));
END;$f$;
CREATE OR REPLACE FUNCTION public.m05_triage(case_id uuid,expected_version bigint,classification text,priority uuid,owner uuid,reason text,operation_key uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE c public.incident_cases;policy public.incident_priority_versions;visit uuid;p jsonb;BEGIN
 PERFORM private.m05_lock(reason);IF NOT private.m05_case_manage(case_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Incidencia fuera de ámbito';END IF;SELECT x.* INTO c FROM public.incident_cases x WHERE x.id=case_id FOR UPDATE;SELECT i.visit_id INTO visit FROM public.execution_incidents i WHERE i.id=c.incident_id;SELECT x.* INTO policy FROM public.incident_priority_versions x WHERE x.id=priority;
 p:=jsonb_build_array('triage',case_id,expected_version,classification,priority,owner,reason);IF private.m05_replay(operation_key,p) IS NOT NULL THEN RETURN;END IF;
 IF c.state='closed' OR c.version IS DISTINCT FROM expected_version THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La incidencia cambió o ya cerró';END IF;
 IF length(btrim(coalesce(classification,''))) NOT BETWEEN 1 AND 120 OR policy.id IS NULL OR NOT private.m05_eligible(owner,visit) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Clasificación, prioridad y responsable autorizado requeridos';END IF;
 UPDATE public.incident_cases SET classification=btrim(m05_triage.classification),priority_id=priority,owner_id=owner,due_at=CASE WHEN c.priority_id IS DISTINCT FROM priority THEN statement_timestamp()+make_interval(hours=>policy.due_hours) ELSE c.due_at END,version=version+1 WHERE incident_cases.id=case_id;IF c.priority_id IS DISTINCT FROM priority THEN UPDATE public.corrective_actions ac SET due_at=(SELECT ic.due_at FROM public.incident_cases ic WHERE ic.id=m05_triage.case_id),version=ac.version+1 WHERE ac.case_id=m05_triage.case_id AND ac.state NOT IN('closed','cancelled');END IF;PERFORM private.m05_remember(operation_key,p,'[true]');
END;$f$;
GRANT mapeo_reviewer TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
