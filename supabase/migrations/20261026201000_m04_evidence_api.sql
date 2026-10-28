-- Lectura de ejecución y confirmación contra metadatos reales de Storage.
BEGIN;
GRANT mapeo_executor,mapeo_planner TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE FUNCTION public.m04_finish_upload(evidence uuid,complete boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE e public.evidence;v uuid;metadata jsonb;BEGIN
 PERFORM private.m04_lock(CASE WHEN complete THEN 'Confirmar evidencia privada' ELSE 'Descartar carga incompleta' END);SELECT * INTO e FROM public.evidence WHERE id=evidence FOR UPDATE;SELECT visit_id INTO v FROM public.activity_executions WHERE id=e.activity_id;
 IF e.id IS NULL OR e.uploaded_by<>private.actor_uid() OR NOT private.m04_write(v) OR complete IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Evidencia no editable';END IF;
 SELECT o.metadata INTO metadata FROM storage.objects o WHERE o.bucket_id='mapeo-evidence' AND o.name=e.object_path;
 IF complete THEN
  IF e.state='failed' OR metadata IS NULL OR metadata->>'mimetype' IS DISTINCT FROM e.mime_type OR (metadata->>'size')::bigint IS DISTINCT FROM e.byte_size THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Carga ausente, incompleta o metadatos distintos a la reserva';END IF;
  IF e.state='ready' THEN RETURN;END IF;UPDATE public.evidence SET state='ready',uploaded_at=statement_timestamp() WHERE id=evidence;
 ELSE
  IF e.state='ready' OR metadata IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Una evidencia lista se conserva; elimina primero una carga incompleta';END IF;
  UPDATE public.evidence SET state='failed' WHERE id=evidence AND state='pending';
 END IF;
END;$f$;
CREATE FUNCTION public.m04_detail(assignment uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE v public.visits;a public.assignments;plan jsonb;BEGIN
 SELECT * INTO v FROM public.visits WHERE assignment_id=assignment;
 IF v.id IS NULL THEN
  IF NOT private.m03_read(assignment) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Asignación no autorizada';END IF;
  SELECT * INTO a FROM public.assignments WHERE id=assignment;
  RETURN jsonb_build_object('visit',NULL,'can_start',private.m02_role()='field' AND private.m03_context_allowed(assignment) AND a.status='planned' AND statement_timestamp()>=a.window_start AND statement_timestamp()<a.window_end,'activities',coalesce((SELECT jsonb_agg(activity_type) FROM public.assignment_items WHERE assignment_id=assignment),'[]'),'window_start',a.window_start,'window_end',a.window_end);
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
CREATE FUNCTION public.m04_list(date_from date,date_to date,state_filter text,page integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE rows jsonb;total bigint;BEGIN
 IF NOT private.active_actor() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sesión no autorizada';END IF;
 IF date_from IS NULL OR date_to IS NULL OR NOT isfinite(date_from) OR NOT isfinite(date_to) OR date_to<date_from OR date_to-date_from>92 OR state_filter IS NULL OR state_filter NOT IN('all','checked_in','finished','gps_pending') OR page IS NULL OR page NOT BETWEEN 0 AND 100000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Filtros inválidos; máximo 93 días';END IF;
 SELECT count(*) INTO total FROM public.visits v WHERE(v.checkin_at AT TIME ZONE 'America/Guayaquil')::date BETWEEN date_from AND date_to AND private.m04_read(v.id) AND(state_filter='all' OR v.state=state_filter OR(state_filter='gps_pending' AND EXISTS(SELECT 1 FROM public.gps_exceptions e JOIN public.gps_events g ON g.id=e.gps_event_id WHERE g.visit_id=v.id AND e.status='pending')));
 SELECT coalesce(jsonb_agg(x),'[]') INTO rows FROM(SELECT v.*,p.full_name AS worker_name,
 (SELECT count(*) FROM public.activity_executions WHERE visit_id=v.id AND outcome<>'pending') AS done_count,(SELECT count(*) FROM public.activity_executions WHERE visit_id=v.id) AS task_count,
 EXISTS(SELECT 1 FROM public.activity_executions WHERE visit_id=v.id AND outcome IN('partial','not_done')) AS partial,
 (SELECT count(*) FROM public.execution_incidents WHERE visit_id=v.id) AS incident_count,
 CASE WHEN EXISTS(SELECT 1 FROM public.gps_exceptions e JOIN public.gps_events g ON g.id=e.gps_event_id WHERE g.visit_id=v.id AND e.status='rejected') THEN 'exception_rejected' WHEN EXISTS(SELECT 1 FROM public.gps_exceptions e JOIN public.gps_events g ON g.id=e.gps_event_id WHERE g.visit_id=v.id AND e.status='pending') THEN 'exception_pending' WHEN EXISTS(SELECT 1 FROM public.gps_exceptions e JOIN public.gps_events g ON g.id=e.gps_event_id WHERE g.visit_id=v.id) THEN 'exception_approved' ELSE 'verified' END AS gps_state
 FROM public.visits v JOIN public.profiles p ON p.id=v.worker_id WHERE(v.checkin_at AT TIME ZONE 'America/Guayaquil')::date BETWEEN date_from AND date_to AND private.m04_read(v.id) AND(state_filter='all' OR v.state=state_filter OR(state_filter='gps_pending' AND EXISTS(SELECT 1 FROM public.gps_exceptions e JOIN public.gps_events g ON g.id=e.gps_event_id WHERE g.visit_id=v.id AND e.status='pending'))) ORDER BY v.checkin_at DESC,v.id LIMIT 25 OFFSET page*25)x;
 RETURN jsonb_build_object('rows',rows,'total',total);
END;$f$;
CREATE FUNCTION private.m04_immutable_form() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $f$ BEGIN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Versión publicada inmutable; publica otra versión';END;$f$;
CREATE TRIGGER m04_immutable_form BEFORE UPDATE ON public.form_versions FOR EACH ROW EXECUTE FUNCTION private.m04_immutable_form();
GRANT CREATE ON SCHEMA public TO mapeo_executor;
ALTER FUNCTION public.m04_finish_upload(uuid,boolean) OWNER TO mapeo_executor;
ALTER FUNCTION public.m04_detail(uuid) OWNER TO mapeo_executor;
ALTER FUNCTION public.m04_list(date,date,text,integer) OWNER TO mapeo_executor;
REVOKE CREATE ON SCHEMA public FROM mapeo_executor;
REVOKE ALL ON FUNCTION public.m04_finish_upload(uuid,boolean),public.m04_detail(uuid),public.m04_list(date,date,text,integer),private.m04_immutable_form() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.m04_finish_upload(uuid,boolean),public.m04_detail(uuid),public.m04_list(date,date,text,integer) TO authenticated;
-- Una ejecución finalizada ya no es planificación pendiente; su contexto conserva la zona original.
CREATE OR REPLACE FUNCTION private.m03_guard_store_zone() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN IF NEW.zone_id<>OLD.zone_id AND(EXISTS(SELECT 1 FROM public.assignments a WHERE a.store_id=OLD.id AND a.status='planned' AND NOT EXISTS(SELECT 1 FROM public.visits v WHERE v.assignment_id=a.id AND v.state='finished')) OR EXISTS(SELECT 1 FROM public.route_template_stops s JOIN public.route_templates t ON t.id=s.template_id WHERE s.store_id=OLD.id AND t.active)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Resuelve la planificación y plantillas vigentes antes de cambiar zona';END IF;RETURN NEW;END;$f$;
GRANT mapeo_executor,mapeo_planner TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
