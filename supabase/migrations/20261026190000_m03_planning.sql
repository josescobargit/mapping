-- M03: sólo planificación, sin ejecución de visitas. Ventanas [inicio,fin), Guayaquil.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
GRANT mapeo_authz,mapeo_audit_writer TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE TABLE public.route_templates(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL CHECK(length(btrim(name)) BETWEEN 1 AND 160),
 supersedes_id uuid REFERENCES public.route_templates(id) ON DELETE RESTRICT,
 field_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
 weekdays integer[] NOT NULL CHECK(cardinality(weekdays) BETWEEN 1 AND 7 AND weekdays <@ ARRAY[1,2,3,4,5,6,7]),
 active boolean NOT NULL DEFAULT true,row_version bigint NOT NULL DEFAULT 1,
 created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,creation_key uuid NOT NULL,UNIQUE(created_by,creation_key),
 created_at timestamptz NOT NULL DEFAULT statement_timestamp(),updated_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE INDEX route_templates_supersedes_idx ON public.route_templates(supersedes_id);
CREATE INDEX route_templates_worker_idx ON public.route_templates(field_user_id);
CREATE TABLE public.route_template_stops(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),template_id uuid NOT NULL REFERENCES public.route_templates(id) ON DELETE RESTRICT,
 sequence integer NOT NULL CHECK(sequence>0),store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE RESTRICT,
 start_local time NOT NULL,end_local time NOT NULL CHECK(end_local>start_local),
 activity_types text[] NOT NULL CHECK(cardinality(activity_types) BETWEEN 1 AND 5 AND activity_types <@ ARRAY['implementation','restocking','audit','promotion','supervision']),
 notes text NOT NULL DEFAULT '' CHECK(length(notes)<=500),UNIQUE(template_id,sequence)
);
CREATE INDEX route_stops_store_idx ON public.route_template_stops(store_id);
CREATE TABLE public.route_runs(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),field_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
 service_date date NOT NULL,created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT statement_timestamp(),UNIQUE(field_user_id,service_date)
);
CREATE TABLE public.assignments(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),route_run_id uuid NOT NULL REFERENCES public.route_runs(id) ON DELETE RESTRICT,
 store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE RESTRICT,
 window_start timestamptz NOT NULL,window_end timestamptz NOT NULL CHECK(window_end>window_start),
 status text NOT NULL DEFAULT 'planned' CHECK(status IN('planned','cancelled')),
 exceptional boolean NOT NULL DEFAULT false,exception_supervisor uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
 exception_reason text CHECK(length(btrim(exception_reason)) BETWEEN 1 AND 250),
 CHECK((exceptional AND exception_supervisor IS NOT NULL AND exception_reason IS NOT NULL) OR(NOT exceptional AND exception_supervisor IS NULL AND exception_reason IS NULL)),
 template_stop_id uuid REFERENCES public.route_template_stops(id) ON DELETE RESTRICT,origin_date date,
 CHECK((template_stop_id IS NULL)=(origin_date IS NULL)),UNIQUE(template_stop_id,origin_date),
 notes text NOT NULL DEFAULT '' CHECK(length(notes)<=500),row_version bigint NOT NULL DEFAULT 1,
 assigned_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,creation_key uuid NOT NULL,UNIQUE(assigned_by,creation_key),
 created_at timestamptz NOT NULL DEFAULT statement_timestamp(),updated_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE INDEX assignments_route_window_idx ON public.assignments(route_run_id,window_start) WHERE status='planned';
CREATE INDEX assignments_store_idx ON public.assignments(store_id);
CREATE INDEX assignments_exception_supervisor_idx ON public.assignments(exception_supervisor);
CREATE TABLE public.assignment_items(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),assignment_id uuid NOT NULL REFERENCES public.assignments(id) ON DELETE RESTRICT,
 activity_type text NOT NULL CHECK(activity_type IN('implementation','restocking','audit','promotion','supervision')),UNIQUE(assignment_id,activity_type)
);
CREATE TABLE private.planning_operations(
 actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,operation_key uuid NOT NULL,
 payload jsonb NOT NULL,result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT statement_timestamp(),PRIMARY KEY(actor_id,operation_key)
);
ALTER TABLE private.audit_events DROP CONSTRAINT audit_events_entity_name_check;
ALTER TABLE private.audit_events ADD CONSTRAINT audit_events_entity_name_check CHECK(entity_name IN('profiles','roles','user_access','cities','zones','user_zones','supervisor_workers','chains','stores','supervisor_stores','store_access_grants','store_requests','route_templates','route_template_stops','route_runs','assignments','assignment_items'));
CREATE ROLE mapeo_planner NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT mapeo_planner TO postgres WITH INHERIT TRUE,SET TRUE;
GRANT USAGE ON SCHEMA public,private TO mapeo_planner;
GRANT SELECT ON public.profiles,public.cities,public.zones,public.stores,private.user_access,private.user_zones,private.supervisor_workers,private.supervisor_stores,private.store_access_grants,private.audit_events TO mapeo_planner;
GRANT EXECUTE ON FUNCTION private.active_actor(),private.global_admin(),private.actor_uid(),private.zone_allowed(uuid),private.m02_role(),private.m02_admin_zone(uuid) TO mapeo_planner;
DO $ddl$ DECLARE t text;BEGIN
 FOREACH t IN ARRAY ARRAY['public.profiles','public.cities','public.zones','public.stores','private.user_access','private.user_zones','private.supervisor_workers','private.supervisor_stores','private.store_access_grants','private.audit_events'] LOOP
  EXECUTE format('CREATE POLICY m03_planner_read ON %s FOR SELECT TO mapeo_planner USING(true)',t);
 END LOOP;
 FOREACH t IN ARRAY ARRAY['public.route_templates','public.route_template_stops','public.route_runs','public.assignments','public.assignment_items','private.planning_operations'] LOOP
  EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY',t);EXECUTE format('ALTER TABLE %s FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON %s FROM PUBLIC,anon,authenticated,service_role',t);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE ON %s TO mapeo_planner',t);EXECUTE format('GRANT SELECT ON %s TO mapeo_authz',t);
  EXECUTE format('CREATE POLICY m03_writer ON %s FOR ALL TO mapeo_planner USING(true) WITH CHECK(true)',t);
  EXECUTE format('CREATE POLICY m03_authz ON %s FOR SELECT TO mapeo_authz USING(true)',t);
  IF t<>'private.planning_operations' THEN
   EXECUTE format('GRANT SELECT ON %s TO authenticated',t);
   EXECUTE format('CREATE TRIGGER m03_audit AFTER INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION private.capture_m01_audit()',t);
  END IF;
 END LOOP;
END;$ddl$;
GRANT DELETE ON public.assignment_items TO mapeo_planner;
CREATE FUNCTION private.m03_permanent(worker uuid,store uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT EXISTS(SELECT 1 FROM private.store_access_grants WHERE user_id=worker AND store_id=store AND revoked_at IS NULL AND(expires_at IS NULL OR expires_at>statement_timestamp()));
$f$;
CREATE FUNCTION private.m03_team(sup uuid,worker uuid,store uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT EXISTS(SELECT 1 FROM private.user_access a JOIN private.supervisor_workers w ON w.supervisor_id=a.user_id AND w.worker_id=worker AND w.revoked_at IS NULL
 JOIN private.supervisor_stores r ON r.supervisor_id=a.user_id AND r.store_id=store AND r.revoked_at IS NULL
 JOIN public.stores s ON s.id=r.store_id JOIN private.user_zones z ON z.user_id=a.user_id AND z.zone_id=s.zone_id
 JOIN public.zones zone ON zone.id=s.zone_id AND zone.active JOIN public.cities c ON c.id=zone.city_id AND c.active
 WHERE a.user_id=sup AND a.active AND a.role_code='supervisor');
$f$;
CREATE FUNCTION private.m03_worker_zone(worker uuid,store uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT EXISTS(SELECT 1 FROM private.user_access a JOIN private.user_zones z ON z.user_id=a.user_id JOIN public.stores s ON s.zone_id=z.zone_id JOIN public.zones zone ON zone.id=z.zone_id JOIN public.cities c ON c.id=zone.city_id
 WHERE a.user_id=worker AND a.active AND a.role_code='field' AND s.id=store AND s.active AND zone.active AND c.active);
$f$;
CREATE FUNCTION private.m03_manage(worker uuid,store uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT private.active_actor() AND EXISTS(SELECT 1 FROM public.stores s WHERE s.id=store AND(private.m02_admin_zone(s.zone_id) OR(private.m02_role()='supervisor' AND private.zone_allowed(s.zone_id) AND private.m03_team(private.actor_uid(),worker,store))));
$f$;
CREATE FUNCTION private.m03_read(assignment uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT private.active_actor() AND EXISTS(SELECT 1 FROM public.assignments a JOIN public.route_runs r ON r.id=a.route_run_id JOIN public.stores s ON s.id=a.store_id WHERE a.id=assignment AND(
 private.m03_manage(r.field_user_id,s.id) OR(private.m02_role()='field' AND r.field_user_id=private.actor_uid() AND private.zone_allowed(s.zone_id))));
$f$;
CREATE FUNCTION private.m03_context_allowed(assignment uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT private.m03_read(assignment) AND EXISTS(SELECT 1 FROM public.assignments a JOIN public.route_runs r ON r.id=a.route_run_id WHERE a.id=assignment AND(
 private.m02_role()<>'field' OR(a.status='planned' AND private.m03_worker_zone(r.field_user_id,a.store_id) AND(
 (NOT a.exceptional AND private.m03_permanent(r.field_user_id,a.store_id)) OR(a.exceptional AND statement_timestamp()>=a.window_start AND statement_timestamp()<a.window_end AND private.m03_team(a.exception_supervisor,r.field_user_id,a.store_id))))));
$f$;
CREATE FUNCTION private.m03_template_read(template uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT private.active_actor() AND private.m02_role()<>'field' AND EXISTS(SELECT 1 FROM public.route_templates t WHERE t.id=template AND EXISTS(SELECT 1 FROM public.route_template_stops WHERE template_id=t.id) AND NOT EXISTS(SELECT 1 FROM public.route_template_stops s WHERE s.template_id=t.id AND NOT private.m03_manage(t.field_user_id,s.store_id)));
$f$;
GRANT CREATE ON SCHEMA private TO mapeo_authz;
DO $own$ DECLARE f record;BEGIN
 FOR f IN SELECT oid::regprocedure signature FROM pg_proc WHERE pronamespace='private'::regnamespace AND proname IN('m03_permanent','m03_team','m03_worker_zone','m03_manage','m03_read','m03_context_allowed','m03_template_read') LOOP
  EXECUTE format('ALTER FUNCTION %s OWNER TO mapeo_authz',f.signature);EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',f.signature);EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated,mapeo_planner',f.signature);
 END LOOP;
END;$own$;
REVOKE CREATE ON SCHEMA private FROM mapeo_authz;
CREATE POLICY assignment_read ON public.assignments FOR SELECT TO authenticated USING(private.m03_read(id));
CREATE POLICY items_read ON public.assignment_items FOR SELECT TO authenticated USING(private.m03_read(assignment_id));
CREATE POLICY runs_read ON public.route_runs FOR SELECT TO authenticated USING(private.active_actor() AND(private.global_admin() OR EXISTS(SELECT 1 FROM public.assignments a WHERE a.route_run_id=route_runs.id)));
CREATE POLICY templates_read ON public.route_templates FOR SELECT TO authenticated USING(private.m03_template_read(id));
CREATE POLICY stops_read ON public.route_template_stops FOR SELECT TO authenticated USING(private.m03_template_read(template_id));
CREATE FUNCTION private.m03_lock(reason text) RETURNS void LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
 IF NOT private.active_actor() OR private.m02_role() NOT IN('admin','supervisor') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Planificación no autorizada';END IF;
 PERFORM pg_advisory_xact_lock(741923,1);PERFORM pg_advisory_xact_lock(741923,2);PERFORM pg_advisory_xact_lock(741923,3);
 IF NOT private.active_actor() OR private.m02_role() NOT IN('admin','supervisor') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Planificación no autorizada';END IF;
 IF reason IS NULL OR length(btrim(reason)) NOT BETWEEN 1 AND 250 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Indica un motivo de 1 a 250 caracteres';END IF;
 PERFORM set_config('app.audit_reason',btrim(reason),true);
END;$f$;
CREATE FUNCTION private.m03_replay(key uuid,payload jsonb) RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $f$
DECLARE op private.planning_operations;BEGIN
 IF key IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Falta identificador de operación';END IF;
 SELECT * INTO op FROM private.planning_operations WHERE actor_id=private.actor_uid() AND operation_key=key;
 IF FOUND THEN IF op.payload<>payload THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='Operación reutilizada con otros datos';END IF;RETURN op.result;END IF;RETURN NULL;
END;$f$;
CREATE FUNCTION public.m03_save_assignment(target uuid,worker uuid,store uuid,service_date date,start_local time,end_local time,activities text[],notes text,exception_reason text,expected_version bigint,operation_key uuid,reason text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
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
 IF EXISTS(SELECT 1 FROM public.assignments a JOIN public.route_runs r ON r.id=a.route_run_id WHERE r.field_user_id=worker AND a.status='planned' AND a.id IS DISTINCT FROM target AND ((a.window_start<we AND ws<a.window_end) OR(r.service_date=m03_save_assignment.service_date AND a.store_id=store))) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='Conflicto horario o PDV duplicado para el trabajador en la fecha';END IF;
 INSERT INTO public.route_runs(field_user_id,service_date,created_by) VALUES(worker,service_date,private.actor_uid()) ON CONFLICT(field_user_id,service_date) DO NOTHING;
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
CREATE FUNCTION public.m03_cancel_assignment(target uuid,expected_version bigint,operation_key uuid,reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a public.assignments;payload jsonb;BEGIN
 PERFORM private.m03_lock(reason);SELECT * INTO a FROM public.assignments WHERE id=target FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.route_runs r WHERE r.id=a.route_run_id AND private.m03_manage(r.field_user_id,a.store_id)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Asignación no autorizada';END IF;
 payload:=jsonb_build_object('type','cancel','id',target,'version',expected_version,'reason',reason);IF private.m03_replay(operation_key,payload) IS NOT NULL THEN RETURN;END IF;
 IF a.status<>'planned' OR a.row_version IS DISTINCT FROM expected_version THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La asignación cambió o ya se canceló';END IF;
 UPDATE public.assignments SET status='cancelled',row_version=row_version+1,updated_at=statement_timestamp() WHERE id=target;
 INSERT INTO private.planning_operations(actor_id,operation_key,payload,result) VALUES(private.actor_uid(),operation_key,payload,'[true]');
END;$f$;
CREATE FUNCTION public.m03_save_template(target uuid,worker uuid,template_name text,days integer[],stops jsonb,enabled boolean,expected_version bigint,operation_key uuid,reason text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE old public.route_templates;stop jsonb;result uuid;position integer:=0;payload jsonb;replay jsonb;BEGIN
 PERFORM private.m03_lock(reason);
 IF template_name IS NULL OR length(btrim(template_name)) NOT BETWEEN 1 AND 160 OR days IS NULL OR cardinality(days) NOT BETWEEN 1 AND 7 OR NOT days<@ARRAY[1,2,3,4,5,6,7] OR array_position(days,NULL) IS NOT NULL OR (SELECT count(DISTINCT x) FROM unnest(days)x)<>cardinality(days) OR enabled IS NULL OR jsonb_typeof(stops) IS DISTINCT FROM 'array' OR jsonb_array_length(stops) NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Plantilla o días inválidos (máximo 50 paradas)';END IF;
 FOR stop IN SELECT value FROM jsonb_array_elements(stops) LOOP
  IF NOT private.m03_manage(worker,(stop->>'store')::uuid) OR (enabled AND(NOT private.m03_worker_zone(worker,(stop->>'store')::uuid) OR NOT private.m03_permanent(worker,(stop->>'store')::uuid))) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Las recurrencias requieren acceso permanente y ámbito válido para cada parada';END IF;
  IF (stop->>'start')::time IS NULL OR (stop->>'end')::time IS NULL OR (stop->>'end')::time<=(stop->>'start')::time OR (stop->>'end')::time='24:00'::time OR coalesce(stop->>'notes','') IS NULL OR length(coalesce(stop->>'notes',''))>500 OR jsonb_typeof(stop->'activities') IS DISTINCT FROM 'array' OR jsonb_array_length(stop->'activities') NOT BETWEEN 1 AND 5 OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(stop->'activities')x WHERE x NOT IN('implementation','restocking','audit','promotion','supervision') OR x IS NULL) OR (SELECT count(DISTINCT x) FROM jsonb_array_elements_text(stop->'activities')x)<>jsonb_array_length(stop->'activities') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Parada o tareas inválidas';END IF;
 END LOOP;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(stops)x JOIN jsonb_array_elements(stops)y ON x<>y WHERE (x->>'start')::time<(y->>'end')::time AND(y->>'start')::time<(x->>'end')::time) OR (SELECT count(DISTINCT x->>'store') FROM jsonb_array_elements(stops)x)<>jsonb_array_length(stops) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='Paradas duplicadas o ventanas solapadas';END IF;
 payload:=jsonb_build_object('type','template','id',target,'worker',worker,'name',template_name,'days',days,'stops',stops,'active',enabled,'version',expected_version,'reason',reason);replay:=private.m03_replay(operation_key,payload);IF replay IS NOT NULL THEN RETURN(replay->>0)::uuid;END IF;
 IF target IS NULL THEN
  INSERT INTO public.route_templates(name,field_user_id,weekdays,active,created_by,creation_key) VALUES(btrim(template_name),worker,days,enabled,private.actor_uid(),operation_key) RETURNING id INTO result;
  FOR stop IN SELECT value FROM jsonb_array_elements(stops) LOOP
   position:=position+1;INSERT INTO public.route_template_stops(template_id,sequence,store_id,start_local,end_local,activity_types,notes) VALUES(result,position,(stop->>'store')::uuid,(stop->>'start')::time,(stop->>'end')::time,ARRAY(SELECT jsonb_array_elements_text(stop->'activities')),coalesce(stop->>'notes',''));
  END LOOP;
 ELSE
  SELECT * INTO old FROM public.route_templates WHERE id=target FOR UPDATE;
  IF NOT FOUND OR NOT private.m03_template_read(target) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Plantilla no autorizada';END IF;
  IF old.row_version IS DISTINCT FROM expected_version THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La plantilla cambió';END IF;
  IF old.field_user_id<>worker OR (SELECT jsonb_agg(jsonb_build_object('store',store_id,'start',to_char(start_local,'HH24:MI'),'end',to_char(end_local,'HH24:MI'),'activities',activity_types,'notes',notes) ORDER BY sequence) FROM public.route_template_stops WHERE template_id=target)<>stops THEN
   UPDATE public.route_templates SET active=false,row_version=row_version+1,updated_at=statement_timestamp() WHERE id=target;
   INSERT INTO public.route_templates(supersedes_id,name,field_user_id,weekdays,active,created_by,creation_key) VALUES(target,btrim(template_name),worker,days,enabled,private.actor_uid(),operation_key) RETURNING id INTO result;
   FOR stop IN SELECT value FROM jsonb_array_elements(stops) LOOP
    position:=position+1;INSERT INTO public.route_template_stops(template_id,sequence,store_id,start_local,end_local,activity_types,notes) VALUES(result,position,(stop->>'store')::uuid,(stop->>'start')::time,(stop->>'end')::time,ARRAY(SELECT jsonb_array_elements_text(stop->'activities')),coalesce(stop->>'notes',''));
   END LOOP;
  ELSE
   UPDATE public.route_templates SET name=btrim(template_name),weekdays=days,active=enabled,row_version=row_version+1,updated_at=statement_timestamp() WHERE id=target;result:=target;
  END IF;
 END IF;
 INSERT INTO private.planning_operations(actor_id,operation_key,payload,result) VALUES(private.actor_uid(),operation_key,payload,jsonb_build_array(result));RETURN result;
END;$f$;
CREATE FUNCTION public.m03_generate(template uuid,date_from date,date_to date,operation_key uuid,reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE t public.route_templates;s public.route_template_stops;d date;assignment uuid;payload jsonb;replay jsonb;result jsonb:='[]';BEGIN
 PERFORM private.m03_lock(reason);
 IF NOT private.m03_template_read(template) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Plantilla no autorizada';END IF;
 SELECT * INTO t FROM public.route_templates WHERE id=template FOR UPDATE;
 IF NOT t.active OR date_from IS NULL OR date_to IS NULL OR NOT isfinite(date_from) OR NOT isfinite(date_to) OR date_to<date_from OR date_to-date_from>30 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Plantilla activa y rango de 1 a 31 días requeridos';END IF;
 payload:=jsonb_build_object('type','generate','template',template,'from',date_from,'to',date_to,'reason',reason);replay:=private.m03_replay(operation_key,payload);IF replay IS NOT NULL THEN RETURN replay;END IF;
 FOR d IN SELECT x::date FROM generate_series(date_from::timestamp,date_to::timestamp,interval '1 day')x WHERE extract(isodow FROM x)::integer=ANY(t.weekdays) LOOP
  FOR s IN SELECT * FROM public.route_template_stops WHERE template_id=template ORDER BY sequence LOOP
   IF NOT private.m03_worker_zone(t.field_user_id,s.store_id) OR NOT private.m03_permanent(t.field_user_id,s.store_id) OR NOT private.m03_manage(t.field_user_id,s.store_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Permisos revocados: revisa la plantilla';END IF;
   SELECT id INTO assignment FROM public.assignments WHERE template_stop_id=s.id AND origin_date=d;
   IF assignment IS NULL THEN
    assignment:=public.m03_save_assignment(NULL,t.field_user_id,s.store_id,d,s.start_local,s.end_local,s.activity_types,s.notes,NULL,NULL,gen_random_uuid(),reason);
    UPDATE public.assignments SET template_stop_id=s.id,origin_date=d WHERE id=assignment;
   END IF;
   result:=result||jsonb_build_array(assignment);
  END LOOP;
 END LOOP;
 INSERT INTO private.planning_operations(actor_id,operation_key,payload,result) VALUES(private.actor_uid(),operation_key,payload,result);RETURN result;
END;$f$;
CREATE FUNCTION public.m03_options() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF NOT private.active_actor() OR private.m02_role() NOT IN('admin','supervisor') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Planificación no autorizada';END IF;
 RETURN jsonb_build_object('pairs',coalesce((SELECT jsonb_agg(jsonb_build_object('worker',p.id,'worker_name',p.full_name,'store',s.id,'store_name',s.name,'zone',s.zone_id,'permanent',private.m03_permanent(p.id,s.id))) FROM public.profiles p CROSS JOIN public.stores s WHERE s.active AND private.m03_worker_zone(p.id,s.id) AND private.m03_manage(p.id,s.id)),'[]'::jsonb));
END;$f$;
CREATE FUNCTION public.m03_agenda(date_from date,date_to date,worker_filter uuid,zone_filter uuid,status_filter text,page integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE rows jsonb;total bigint;BEGIN
 IF NOT private.active_actor() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sesión no autorizada';END IF;
 IF date_from IS NULL OR date_to IS NULL OR NOT isfinite(date_from) OR NOT isfinite(date_to) OR date_to<date_from OR date_to-date_from>92 OR page IS NULL OR page<0 OR page>100000 OR status_filter IS NULL OR status_filter NOT IN('all','planned','cancelled') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Filtros inválidos; máximo 93 días';END IF;
 SELECT count(*) INTO total FROM public.assignments a JOIN public.route_runs r ON r.id=a.route_run_id JOIN public.stores s ON s.id=a.store_id WHERE r.service_date BETWEEN date_from AND date_to AND(worker_filter IS NULL OR r.field_user_id=worker_filter) AND(zone_filter IS NULL OR s.zone_id=zone_filter) AND(status_filter='all' OR a.status=status_filter) AND private.m03_read(a.id);
 SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]') INTO rows FROM(
 SELECT a.*,r.field_user_id,r.service_date,p.full_name AS worker_name,s.zone_id,
 CASE WHEN private.m03_context_allowed(a.id) THEN s.name ELSE 'PDV temporal o acceso pendiente' END AS store_name,
 private.m03_context_allowed(a.id) AS context_allowed,
 coalesce((SELECT jsonb_agg(activity_type ORDER BY activity_type) FROM public.assignment_items WHERE assignment_id=a.id),'[]') AS activities
 FROM public.assignments a JOIN public.route_runs r ON r.id=a.route_run_id JOIN public.stores s ON s.id=a.store_id JOIN public.profiles p ON p.id=r.field_user_id
 WHERE r.service_date BETWEEN date_from AND date_to AND(worker_filter IS NULL OR r.field_user_id=worker_filter) AND(zone_filter IS NULL OR s.zone_id=zone_filter) AND(status_filter='all' OR a.status=status_filter) AND private.m03_read(a.id)
 ORDER BY r.service_date,r.field_user_id,a.window_start,a.id LIMIT 25 OFFSET page*25)x;
 RETURN jsonb_build_object('rows',rows,'total',total);
END;$f$;
CREATE FUNCTION public.m03_visit_context(assignment uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE result jsonb;BEGIN
 IF NOT private.m03_context_allowed(assignment) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Contexto de visita no autorizado o fuera de vigencia';END IF;
 SELECT jsonb_build_object('assignment',a.id,'name',s.name,'address',s.address,'latitude',s.latitude,'longitude',s.longitude,'zone_id',s.zone_id) INTO result FROM public.assignments a JOIN public.stores s ON s.id=a.store_id WHERE a.id=assignment;RETURN result;
END;$f$;
CREATE FUNCTION public.m03_history(assignment uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE result jsonb;BEGIN
 IF NOT private.m03_read(assignment) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Asignación no autorizada';END IF;
 SELECT coalesce(jsonb_agg(x.data),'[]') INTO result FROM(SELECT jsonb_build_object('at',occurred_at,'action',action,'reason',reason) AS data FROM private.audit_events WHERE entity_name='assignments' AND entity_id=assignment::text ORDER BY occurred_at DESC,id DESC LIMIT 100)x;RETURN result;
END;$f$;
-- No se amplía m02_can_read_store: una excepción sólo abre contexto por UUID de asignación.
GRANT CREATE ON SCHEMA public,private TO mapeo_planner;
DO $acl$ DECLARE f record;BEGIN
 FOR f IN SELECT p.oid::regprocedure signature,n.nspname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE(n.nspname='public' AND p.proname LIKE 'm03_%') OR(n.nspname='private' AND p.proname IN('m03_lock','m03_replay')) LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',f.signature);
  IF f.nspname='public' THEN EXECUTE format('ALTER FUNCTION %s OWNER TO mapeo_planner',f.signature);EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated',f.signature);END IF;
  EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO mapeo_planner',f.signature);
 END LOOP;
END;$acl$;
REVOKE CREATE ON SCHEMA public,private FROM mapeo_planner;
GRANT mapeo_planner,mapeo_authz,mapeo_audit_writer TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
