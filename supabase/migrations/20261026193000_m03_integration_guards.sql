-- Correcciones de integración comprobadas: helpers, conflicto de nombre y contexto temporal.
BEGIN;
SET LOCAL lock_timeout='5s';
GRANT mapeo_planner TO postgres WITH INHERIT TRUE,SET TRUE;
GRANT EXECUTE ON FUNCTION private.jwt_claims() TO mapeo_planner;
CREATE OR REPLACE FUNCTION public.m03_save_assignment(target uuid,worker uuid,store uuid,service_date date,start_local time,end_local time,activities text[],notes text,exception_reason text,expected_version bigint,operation_key uuid,reason text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE old public.assignments;run uuid;result uuid;sup uuid;ex boolean;ws timestamptz;we timestamptz;payload jsonb;replay jsonb;
BEGIN
 PERFORM private.m03_lock(reason);
 IF NOT private.m03_manage(worker,store) OR NOT private.m03_worker_zone(worker,store) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Trabajador, equipo, PDV o zona no autorizados';END IF;
 IF service_date IS NULL OR NOT isfinite(service_date) OR start_local IS NULL OR end_local IS NULL OR end_local<=start_local OR end_local='24:00'::time OR activities IS NULL OR cardinality(activities) NOT BETWEEN 1 AND 5 OR NOT activities <@ ARRAY['implementation','restocking','audit','promotion','supervision'] OR array_position(activities,NULL) IS NOT NULL OR (SELECT count(DISTINCT x) FROM unnest(activities)x)<>cardinality(activities) OR notes IS NULL OR length(notes)>500 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Fecha, ventana o actividades inválidas; sin cruce de medianoche';END IF;
 payload:=jsonb_build_object('type','assignment','target',target,'worker',worker,'store',store,'date',service_date,'start',start_local,'end',end_local,'activities',activities,'notes',notes,'exception',exception_reason,'version',expected_version,'reason',reason);
 replay:=private.m03_replay(operation_key,payload);IF replay IS NOT NULL THEN RETURN (replay->>0)::uuid;END IF;
 IF target IS NOT NULL THEN
  SELECT * INTO old FROM public.assignments WHERE id=target FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.route_runs r WHERE r.id=old.route_run_id AND private.m03_manage(r.field_user_id,old.store_id)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Asignación no disponible';END IF;
  IF old.status<>'planned' OR old.row_version IS DISTINCT FROM expected_version THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La asignación cambió o está cancelada';END IF;
 END IF;
 ex:=nullif(btrim(exception_reason),'') IS NOT NULL;
 IF ex THEN
  IF length(btrim(exception_reason))>250 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Motivo de excepción demasiado largo';END IF;
  IF private.m02_role()='supervisor' THEN sup:=private.actor_uid();
  ELSIF old.exceptional AND old.store_id=store AND EXISTS(SELECT 1 FROM public.route_runs WHERE id=old.route_run_id AND field_user_id=worker) THEN sup:=old.exception_supervisor;
  ELSE RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='La nueva excepción debe autorizarla el supervisor responsable';END IF;
  IF NOT private.m03_team(sup,worker,store) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Excepción sin supervisión vigente';END IF;
 ELSIF NOT private.m03_permanent(worker,store) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='El trabajador necesita concesión vigente o excepción motivada de su supervisor';END IF;
 ws:=(service_date+start_local) AT TIME ZONE 'America/Guayaquil';we:=(service_date+end_local) AT TIME ZONE 'America/Guayaquil';
 IF NOT ex AND NOT EXISTS(SELECT 1 FROM private.store_access_grants WHERE user_id=worker AND store_id=store AND revoked_at IS NULL AND(expires_at IS NULL OR expires_at>=we)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='La concesión debe cubrir toda la ventana de visita';END IF;
 IF EXISTS(SELECT 1 FROM public.assignments a JOIN public.route_runs r ON r.id=a.route_run_id WHERE r.field_user_id=worker AND a.status='planned' AND a.id IS DISTINCT FROM target AND ((a.window_start<we AND ws<a.window_end) OR(r.service_date=m03_save_assignment.service_date AND a.store_id=store))) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='Conflicto horario o PDV duplicado para el trabajador en la fecha';END IF;
 INSERT INTO public.route_runs(field_user_id,service_date,created_by) VALUES(worker,service_date,private.actor_uid()) ON CONFLICT ON CONSTRAINT route_runs_field_user_id_service_date_key DO NOTHING;
 SELECT id INTO run FROM public.route_runs WHERE field_user_id=worker AND route_runs.service_date=m03_save_assignment.service_date;
 IF target IS NULL THEN
  INSERT INTO public.assignments(route_run_id,store_id,window_start,window_end,exceptional,exception_supervisor,exception_reason,notes,assigned_by,creation_key) VALUES(run,store,ws,we,ex,sup,CASE WHEN ex THEN btrim(exception_reason) END,notes,private.actor_uid(),operation_key) RETURNING id INTO result;
 ELSE
  result:=target;UPDATE public.assignments SET route_run_id=run,store_id=store,window_start=ws,window_end=we,exceptional=ex,exception_supervisor=sup,exception_reason=CASE WHEN ex THEN btrim(m03_save_assignment.exception_reason) END,notes=m03_save_assignment.notes,row_version=row_version+1,updated_at=statement_timestamp() WHERE id=target;
 END IF;
 DELETE FROM public.assignment_items WHERE assignment_id=result AND NOT activity_type=ANY(activities);
 INSERT INTO public.assignment_items(assignment_id,activity_type) SELECT result,x FROM unnest(activities)x ON CONFLICT(assignment_id,activity_type) DO NOTHING;
 INSERT INTO private.planning_operations(actor_id,operation_key,payload,result) VALUES(private.actor_uid(),operation_key,payload,jsonb_build_array(result));RETURN result;
END;$f$;

-- Validar también las ventanas en la tabla; no se confía en valores enviados desde el navegador.
CREATE FUNCTION private.m03_guard_window() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE d date;BEGIN
 SELECT service_date INTO d FROM public.route_runs WHERE id=NEW.route_run_id;
 IF d IS NULL OR (NEW.window_start AT TIME ZONE 'America/Guayaquil')::date<>d OR (NEW.window_end AT TIME ZONE 'America/Guayaquil')::date<>d THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Ventana fuera de la fecha de ruta';END IF;
 RETURN NEW;
END;$f$;
GRANT CREATE ON SCHEMA private TO mapeo_planner;
ALTER FUNCTION private.m03_guard_window() OWNER TO mapeo_planner;
REVOKE ALL ON FUNCTION private.m03_guard_window() FROM PUBLIC,anon,authenticated,service_role;
REVOKE CREATE ON SCHEMA private FROM mapeo_planner;
CREATE TRIGGER m03_guard_window BEFORE INSERT OR UPDATE ON public.assignments FOR EACH ROW EXECUTE FUNCTION private.m03_guard_window();
CREATE FUNCTION private.m03_guard_store_zone() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF NEW.zone_id<>OLD.zone_id AND(EXISTS(SELECT 1 FROM public.assignments WHERE store_id=OLD.id AND status='planned') OR EXISTS(SELECT 1 FROM public.route_template_stops s JOIN public.route_templates t ON t.id=s.template_id WHERE s.store_id=OLD.id AND t.active)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Resuelve la planificación y plantillas vigentes antes de cambiar zona';END IF;RETURN NEW;
END;$f$;
GRANT CREATE ON SCHEMA private TO mapeo_planner;
ALTER FUNCTION private.m03_guard_store_zone() OWNER TO mapeo_planner;
REVOKE ALL ON FUNCTION private.m03_guard_store_zone() FROM PUBLIC,anon,authenticated,service_role;
REVOKE CREATE ON SCHEMA private FROM mapeo_planner;
CREATE TRIGGER m03_guard_store_zone BEFORE UPDATE ON public.stores FOR EACH ROW EXECUTE FUNCTION private.m03_guard_store_zone();
GRANT mapeo_planner TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
