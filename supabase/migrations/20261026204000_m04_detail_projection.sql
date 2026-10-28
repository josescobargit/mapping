-- Evitar colisión entre el registro de planificación y el alias de actividades.
BEGIN;
GRANT mapeo_executor TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE OR REPLACE FUNCTION public.m04_detail(assignment uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE v public.visits;planned public.assignments;plan jsonb;BEGIN
 SELECT * INTO v FROM public.visits WHERE assignment_id=assignment;
 IF v.id IS NULL THEN
  IF NOT private.m03_read(assignment) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Asignación no autorizada';END IF;
  SELECT * INTO planned FROM public.assignments WHERE id=assignment;
  RETURN jsonb_build_object('visit',NULL,'can_start',private.m02_role()='field' AND private.m03_context_allowed(assignment) AND planned.status='planned' AND statement_timestamp()>=planned.window_start AND statement_timestamp()<planned.window_end,'activities',coalesce((SELECT jsonb_agg(activity_type) FROM public.assignment_items WHERE assignment_id=assignment),'[]'),'window_start',planned.window_start,'window_end',planned.window_end);
 END IF;
 IF NOT private.m04_read(v.id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Ejecución no autorizada';END IF;
 RETURN jsonb_build_object('visit',to_jsonb(v),'can_write',private.m04_write(v.id),'can_close',private.m04_write(v.id,true),'can_review',private.m02_role()='supervisor' AND private.m03_team(private.actor_uid(),v.worker_id,v.store_id),
 'activities',coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM(SELECT a.*,t.activity_type,f.definition AS form_definition,f.version_number,
 coalesce((SELECT jsonb_agg(q ORDER BY q.kind,q.reference) FROM public.activity_quantities q WHERE q.activity_id=a.id),'[]') AS quantities,
 coalesce((SELECT jsonb_agg(e ORDER BY e.created_at) FROM public.evidence e WHERE e.activity_id=a.id),'[]') AS evidence
 FROM public.activity_executions a JOIN public.form_versions f ON f.id=a.form_version_id JOIN public.form_templates t ON t.id=f.template_id WHERE a.visit_id=v.id ORDER BY a.id)x),'[]'),
 'gps',coalesce((SELECT jsonb_agg(to_jsonb(g)||jsonb_build_object('exception',(SELECT to_jsonb(e) FROM public.gps_exceptions e WHERE e.gps_event_id=g.id)) ORDER BY recorded_at) FROM public.gps_events g WHERE g.visit_id=v.id),'[]'),
 'incidents',coalesce((SELECT jsonb_agg(i ORDER BY i.created_at) FROM public.execution_incidents i WHERE i.visit_id=v.id),'[]'),
 'history',coalesce((SELECT jsonb_agg(x) FROM(SELECT occurred_at AS at,action,reason,entity_name FROM private.audit_events WHERE(entity_name='visits' AND entity_id=v.id::text) OR(entity_name='gps_exceptions' AND entity_id IN(SELECT e.id::text FROM public.gps_exceptions e JOIN public.gps_events g ON g.id=e.gps_event_id WHERE g.visit_id=v.id)) ORDER BY occurred_at DESC LIMIT 100)x),'[]'));
END;$f$;
GRANT mapeo_executor TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
