-- M04: ejecución independiente de aprobación de reportes. Sin datos de aplicación precargados.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
GRANT mapeo_authz,mapeo_audit_writer TO postgres WITH INHERIT TRUE,SET TRUE;
ALTER TABLE public.stores ADD COLUMN gps_radius_m integer NOT NULL DEFAULT 150 CHECK(gps_radius_m BETWEEN 1 AND 10000);
CREATE TABLE public.form_templates(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),activity_type text NOT NULL UNIQUE CHECK(activity_type IN('implementation','restocking','audit','promotion','supervision')),name text NOT NULL CHECK(length(btrim(name)) BETWEEN 1 AND 160));
CREATE TABLE public.form_versions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),template_id uuid NOT NULL REFERENCES public.form_templates(id) ON DELETE RESTRICT,version_number integer NOT NULL CHECK(version_number>0),definition jsonb NOT NULL,created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,published_at timestamptz NOT NULL DEFAULT statement_timestamp(),UNIQUE(template_id,version_number));
CREATE TABLE public.visits(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),assignment_id uuid NOT NULL UNIQUE REFERENCES public.assignments(id) ON DELETE RESTRICT,worker_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,zone_id uuid NOT NULL REFERENCES public.zones(id) ON DELETE RESTRICT,store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE RESTRICT,plan_snapshot jsonb NOT NULL,state text NOT NULL DEFAULT 'checked_in' CHECK(state IN('checked_in','finished')),checkin_at timestamptz NOT NULL DEFAULT statement_timestamp(),checkout_at timestamptz,CHECK((state='finished')=(checkout_at IS NOT NULL)),row_version bigint NOT NULL DEFAULT 1);
CREATE INDEX visits_worker_idx ON public.visits(worker_id,checkin_at DESC);
CREATE INDEX visits_zone_idx ON public.visits(zone_id);
CREATE INDEX visits_store_idx ON public.visits(store_id);
CREATE TABLE public.activity_executions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),visit_id uuid NOT NULL REFERENCES public.visits(id) ON DELETE RESTRICT,assignment_item_id uuid NOT NULL UNIQUE REFERENCES public.assignment_items(id) ON DELETE RESTRICT,form_version_id uuid NOT NULL REFERENCES public.form_versions(id) ON DELETE RESTRICT,outcome text NOT NULL DEFAULT 'pending' CHECK(outcome IN('pending','complete','partial','not_done')),answers jsonb NOT NULL DEFAULT '{}',reason text NOT NULL DEFAULT '' CHECK(length(reason)<=500),row_version bigint NOT NULL DEFAULT 1,updated_at timestamptz NOT NULL DEFAULT statement_timestamp());
CREATE INDEX activity_visit_idx ON public.activity_executions(visit_id);
CREATE INDEX activity_form_idx ON public.activity_executions(form_version_id);
CREATE TABLE public.activity_quantities(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),activity_id uuid NOT NULL REFERENCES public.activity_executions(id) ON DELETE RESTRICT,kind text NOT NULL CHECK(kind IN('product','material')),reference text NOT NULL,label text NOT NULL,unit text NOT NULL,planned numeric NOT NULL CHECK(planned>=0),actual numeric CHECK(actual>=0),reason text NOT NULL DEFAULT '' CHECK(length(reason)<=500),UNIQUE(activity_id,kind,reference));
CREATE TABLE public.gps_events(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),visit_id uuid NOT NULL REFERENCES public.visits(id) ON DELETE RESTRICT,kind text NOT NULL CHECK(kind IN('checkin','checkout')),latitude double precision,longitude double precision,accuracy_m double precision,availability text NOT NULL CHECK(availability IN('ok','denied','unavailable','timeout')),distance_m double precision,verified boolean NOT NULL,recorded_at timestamptz NOT NULL DEFAULT statement_timestamp(),UNIQUE(visit_id,kind),CHECK((latitude IS NULL AND longitude IS NULL AND accuracy_m IS NULL) OR(latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180 AND accuracy_m>=0 AND latitude IS NOT NULL AND longitude IS NOT NULL AND accuracy_m IS NOT NULL)));
CREATE TABLE public.gps_exceptions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),gps_event_id uuid NOT NULL UNIQUE REFERENCES public.gps_events(id) ON DELETE RESTRICT,reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 500),status text NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','rejected')),reviewed_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,reviewed_at timestamptz,decision_reason text,CHECK((status='pending' AND reviewed_by IS NULL AND reviewed_at IS NULL AND decision_reason IS NULL) OR(status<>'pending' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND length(btrim(decision_reason)) BETWEEN 1 AND 500)));
CREATE INDEX gps_reviewer_idx ON public.gps_exceptions(reviewed_by);
CREATE TABLE public.execution_incidents(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),visit_id uuid NOT NULL REFERENCES public.visits(id) ON DELETE RESTRICT,activity_id uuid REFERENCES public.activity_executions(id) ON DELETE RESTRICT,description text NOT NULL CHECK(length(btrim(description)) BETWEEN 1 AND 2000),created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,created_at timestamptz NOT NULL DEFAULT statement_timestamp());
CREATE INDEX incident_visit_idx ON public.execution_incidents(visit_id);
CREATE INDEX incident_activity_idx ON public.execution_incidents(activity_id);
CREATE TABLE public.evidence(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),activity_id uuid NOT NULL REFERENCES public.activity_executions(id) ON DELETE RESTRICT,uploaded_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,kind text NOT NULL CHECK(kind IN('before','after','other','signature')),object_path text NOT NULL UNIQUE,mime_type text NOT NULL CHECK(mime_type IN('image/jpeg','image/png','image/webp')),byte_size bigint NOT NULL CHECK(byte_size BETWEEN 1 AND 10485760),state text NOT NULL DEFAULT 'pending' CHECK(state IN('pending','ready','failed')),created_at timestamptz NOT NULL DEFAULT statement_timestamp(),uploaded_at timestamptz);
CREATE INDEX evidence_activity_idx ON public.evidence(activity_id);
CREATE INDEX evidence_author_idx ON public.evidence(uploaded_by);
CREATE TABLE private.execution_operations(actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,operation_key uuid NOT NULL,payload jsonb NOT NULL,result jsonb NOT NULL,PRIMARY KEY(actor_id,operation_key));
CREATE TABLE private.m04_storage_migrations(version text PRIMARY KEY,checksum text NOT NULL,applied_at timestamptz NOT NULL DEFAULT statement_timestamp());
ALTER TABLE private.m04_storage_migrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.m04_storage_migrations FORCE ROW LEVEL SECURITY;
REVOKE ALL ON private.m04_storage_migrations FROM PUBLIC,anon,authenticated,service_role;
GRANT USAGE ON SCHEMA private TO supabase_storage_admin;
GRANT SELECT,INSERT ON private.m04_storage_migrations TO supabase_storage_admin;
CREATE POLICY m04_storage_ledger ON private.m04_storage_migrations TO supabase_storage_admin USING(true) WITH CHECK(true);
ALTER TABLE private.audit_events DROP CONSTRAINT audit_events_entity_name_check;
ALTER TABLE private.audit_events ADD CONSTRAINT audit_events_entity_name_check CHECK(entity_name IN('profiles','roles','user_access','cities','zones','user_zones','supervisor_workers','chains','stores','supervisor_stores','store_access_grants','store_requests','route_templates','route_template_stops','route_runs','assignments','assignment_items','form_templates','form_versions','visits','activity_executions','activity_quantities','gps_events','gps_exceptions','execution_incidents','evidence'));
CREATE ROLE mapeo_executor NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT mapeo_executor TO postgres WITH INHERIT TRUE,SET TRUE;
GRANT USAGE ON SCHEMA public,private TO mapeo_executor;
GRANT SELECT ON public.profiles,public.stores,public.zones,public.assignments,public.assignment_items,public.route_runs,private.audit_events TO mapeo_executor;
GRANT UPDATE ON public.stores TO mapeo_executor;
GRANT EXECUTE ON FUNCTION private.active_actor(),private.actor_uid(),private.jwt_claims(),private.m02_role(),private.global_admin(),private.zone_allowed(uuid),private.m02_admin_zone(uuid),private.m03_team(uuid,uuid,uuid),private.m03_context_allowed(uuid),private.m03_permanent(uuid,uuid),private.m03_worker_zone(uuid,uuid),private.m03_manage(uuid,uuid),private.m03_read(uuid),private.m03_lock(text) TO mapeo_executor;
DO $ddl$ DECLARE t text;BEGIN
 FOREACH t IN ARRAY ARRAY['public.profiles','public.stores','public.zones','public.assignments','public.assignment_items','public.route_runs','private.audit_events'] LOOP EXECUTE format('CREATE POLICY m04_executor_read ON %s FOR SELECT TO mapeo_executor USING(true)',t);END LOOP;
 FOREACH t IN ARRAY ARRAY['public.form_templates','public.form_versions','public.visits','public.activity_executions','public.activity_quantities','public.gps_events','public.gps_exceptions','public.execution_incidents','public.evidence','private.execution_operations'] LOOP
 EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY',t);EXECUTE format('ALTER TABLE %s FORCE ROW LEVEL SECURITY',t);EXECUTE format('REVOKE ALL ON %s FROM PUBLIC,anon,authenticated,service_role',t);EXECUTE format('GRANT SELECT,INSERT,UPDATE ON %s TO mapeo_executor',t);EXECUTE format('GRANT SELECT ON %s TO mapeo_authz,mapeo_planner',t);EXECUTE format('CREATE POLICY m04_writer ON %s TO mapeo_executor USING(true) WITH CHECK(true)',t);EXECUTE format('CREATE POLICY m04_authz ON %s FOR SELECT TO mapeo_authz,mapeo_planner USING(true)',t);
 IF t<>'private.execution_operations' THEN EXECUTE format('GRANT SELECT ON %s TO authenticated',t);EXECUTE format('CREATE TRIGGER m04_audit AFTER INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION private.capture_m01_audit()',t);END IF;
 END LOOP;
END;$ddl$;
CREATE POLICY m04_store_radius ON public.stores FOR UPDATE TO mapeo_executor USING(true) WITH CHECK(true);
CREATE FUNCTION private.m04_read(visit uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT private.active_actor() AND EXISTS(SELECT 1 FROM public.visits v WHERE v.id=visit AND(private.m02_admin_zone(v.zone_id) OR(private.m02_role()='supervisor' AND private.zone_allowed(v.zone_id) AND private.m03_team(private.actor_uid(),v.worker_id,v.store_id)) OR(private.m02_role()='field' AND v.worker_id=private.actor_uid() AND private.zone_allowed(v.zone_id))));
$f$;
CREATE FUNCTION private.m04_write(visit uuid,closing boolean DEFAULT false) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT private.m04_read(visit) AND EXISTS(SELECT 1 FROM public.visits v WHERE v.id=visit AND v.worker_id=private.actor_uid() AND private.m02_role()='field' AND v.state='checked_in' AND private.m03_worker_zone(v.worker_id,v.store_id) AND (CASE WHEN (v.plan_snapshot->>'exceptional')::boolean THEN private.m03_team((v.plan_snapshot->>'exception_supervisor')::uuid,v.worker_id,v.store_id) ELSE private.m03_permanent(v.worker_id,v.store_id) END) AND (closing OR private.m03_context_allowed(v.assignment_id)));
$f$;
CREATE FUNCTION private.m04_activity_read(activity uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT EXISTS(SELECT 1 FROM public.activity_executions a WHERE a.id=activity AND private.m04_read(a.visit_id));
$f$;
CREATE FUNCTION private.m04_storage(path text,writing boolean) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT EXISTS(SELECT 1 FROM public.evidence e JOIN public.activity_executions a ON a.id=e.activity_id WHERE e.object_path=path AND CASE WHEN writing THEN e.uploaded_by=private.actor_uid() AND e.state='pending' AND private.m04_write(a.visit_id) ELSE e.state='ready' AND private.m04_read(a.visit_id) END);
$f$;
GRANT CREATE ON SCHEMA private TO mapeo_authz;
DO $own$ DECLARE f record;BEGIN FOR f IN SELECT oid::regprocedure signature FROM pg_proc WHERE pronamespace='private'::regnamespace AND proname IN('m04_read','m04_write','m04_activity_read','m04_storage') LOOP EXECUTE format('ALTER FUNCTION %s OWNER TO mapeo_authz',f.signature);EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',f.signature);EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated,mapeo_executor,supabase_storage_admin',f.signature);END LOOP;END;$own$;
REVOKE CREATE ON SCHEMA private FROM mapeo_authz;
CREATE POLICY form_templates_read ON public.form_templates FOR SELECT TO authenticated USING(private.active_actor());
CREATE POLICY form_versions_read ON public.form_versions FOR SELECT TO authenticated USING(private.active_actor());
CREATE POLICY visits_read ON public.visits FOR SELECT TO authenticated USING(private.m04_read(id));
CREATE POLICY activity_read ON public.activity_executions FOR SELECT TO authenticated USING(private.m04_read(visit_id));
CREATE POLICY quantities_read ON public.activity_quantities FOR SELECT TO authenticated USING(private.m04_activity_read(activity_id));
CREATE POLICY gps_read ON public.gps_events FOR SELECT TO authenticated USING(private.m04_read(visit_id));
CREATE POLICY gps_exceptions_read ON public.gps_exceptions FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM public.gps_events g WHERE g.id=gps_event_id AND private.m04_read(g.visit_id)));
CREATE POLICY incidents_read ON public.execution_incidents FOR SELECT TO authenticated USING(private.m04_read(visit_id));
CREATE POLICY evidence_read ON public.evidence FOR SELECT TO authenticated USING(private.m04_activity_read(activity_id));
-- Congelar planificación: el contexto de la ejecución no puede trasladarse a otra persona/PDV.
CREATE FUNCTION private.m04_freeze_plan() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE assignment uuid;BEGIN
 IF TG_TABLE_NAME='assignments' THEN assignment:=OLD.id;ELSE assignment:=CASE WHEN TG_OP='DELETE' THEN OLD.assignment_id ELSE NEW.assignment_id END;END IF;
 IF EXISTS(SELECT 1 FROM public.visits WHERE assignment_id=assignment) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Plan congelado: la ejecución ya se inició';END IF;
 IF TG_OP='DELETE' THEN RETURN OLD;END IF;RETURN NEW;
END;$f$;
CREATE TRIGGER m04_freeze_assignment BEFORE UPDATE OR DELETE ON public.assignments FOR EACH ROW EXECUTE FUNCTION private.m04_freeze_plan();
CREATE TRIGGER m04_freeze_items BEFORE INSERT OR UPDATE OR DELETE ON public.assignment_items FOR EACH ROW EXECUTE FUNCTION private.m04_freeze_plan();
CREATE FUNCTION private.m04_audit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE previous jsonb;following jsonb;who uuid:=private.actor_uid();correlation uuid;BEGIN
 IF TG_OP<>'INSERT' THEN previous:=to_jsonb(OLD);END IF;IF TG_OP<>'DELETE' THEN following:=to_jsonb(NEW);END IF;
 IF TG_TABLE_NAME='gps_events' THEN previous:=previous-ARRAY['latitude','longitude','accuracy_m','distance_m'];following:=following-ARRAY['latitude','longitude','accuracy_m','distance_m'];END IF;
 IF TG_TABLE_NAME='visits' THEN previous:=previous-'plan_snapshot';following:=following-'plan_snapshot';END IF;
 correlation:=nullif(current_setting('app.audit_request_id',true),'')::uuid;IF correlation IS NULL THEN correlation:=gen_random_uuid();PERFORM set_config('app.audit_request_id',correlation::text,true);END IF;
 INSERT INTO private.audit_events(actor_id,system_actor,entity_name,entity_id,action,changes,reason,request_id) VALUES(who,CASE WHEN who IS NULL THEN 'db:'||session_user END,TG_TABLE_NAME,coalesce(following,previous)->>'id',TG_OP,jsonb_build_object('before',previous,'after',following),nullif(current_setting('app.audit_reason',true),''),correlation);RETURN NULL;
END;$f$;
GRANT CREATE ON SCHEMA private TO mapeo_audit_writer;
ALTER FUNCTION private.m04_audit() OWNER TO mapeo_audit_writer;
REVOKE CREATE ON SCHEMA private FROM mapeo_audit_writer;
REVOKE ALL ON FUNCTION private.m04_audit() FROM PUBLIC,anon,authenticated,service_role;
DROP TRIGGER m04_audit ON public.gps_events;DROP TRIGGER m04_audit ON public.visits;
CREATE TRIGGER m04_audit AFTER INSERT OR UPDATE OR DELETE ON public.gps_events FOR EACH ROW EXECUTE FUNCTION private.m04_audit();
CREATE TRIGGER m04_audit AFTER INSERT OR UPDATE OR DELETE ON public.visits FOR EACH ROW EXECUTE FUNCTION private.m04_audit();
CREATE FUNCTION private.m04_definition(def jsonb) RETURNS void LANGUAGE plpgsql SET search_path='' AS $f$
DECLARE f jsonb;line jsonb;keys text[]:='{}';BEGIN
 IF jsonb_typeof(def) IS DISTINCT FROM 'object' OR jsonb_typeof(def->'fields') IS DISTINCT FROM 'array' OR jsonb_array_length(def->'fields')>30 OR jsonb_typeof(def->'lines') IS DISTINCT FROM 'array' OR jsonb_array_length(def->'lines')>50 OR (def->>'min_before')::integer NOT BETWEEN 0 AND 6 OR (def->>'min_after')::integer NOT BETWEEN 0 AND 6 OR def->>'min_before' IS NULL OR def->>'min_after' IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Definición de formulario inválida';END IF;
 FOR f IN SELECT value FROM jsonb_array_elements(def->'fields') LOOP
 IF f->>'key' IS NULL OR f->>'key' !~ '^[a-z][a-z0-9_]{0,39}$' OR f->>'key'=ANY(keys) OR length(coalesce(f->>'label','')) NOT BETWEEN 1 AND 120 OR f->>'kind' IS NULL OR f->>'kind' NOT IN('text','number','checkbox','select','signature') OR jsonb_typeof(f->'required_for') IS DISTINCT FROM 'array' OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(f->'required_for')x WHERE x IS NULL OR x NOT IN('complete','partial','not_done')) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Campo de formulario inválido';END IF;
 IF f->>'kind'='select' AND(jsonb_typeof(f->'options') IS DISTINCT FROM 'array' OR jsonb_array_length(f->'options') NOT BETWEEN 1 AND 30 OR EXISTS(SELECT 1 FROM jsonb_array_elements(f->'options')x WHERE jsonb_typeof(x)<>'string' OR length(x#>>'{}') NOT BETWEEN 1 AND 120)) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Opciones inválidas';END IF;keys:=keys||ARRAY[f->>'key'];
 END LOOP;
 keys:='{}';FOR line IN SELECT value FROM jsonb_array_elements(def->'lines') LOOP
 IF line->>'kind' IS NULL OR line->>'kind' NOT IN('product','material') OR length(coalesce(line->>'reference','')) NOT BETWEEN 1 AND 64 OR (line->>'kind'||':'||line->>'reference')=ANY(keys) OR length(coalesce(line->>'label','')) NOT BETWEEN 1 AND 120 OR length(coalesce(line->>'unit','')) NOT BETWEEN 1 AND 32 OR jsonb_typeof(line->'planned') IS DISTINCT FROM 'number' OR (line->>'planned')::numeric NOT BETWEEN 0 AND 1000000000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Línea prevista inválida';END IF;keys:=keys||ARRAY[line->>'kind'||':'||line->>'reference'];END LOOP;
END;$f$;
CREATE FUNCTION private.m04_lock(reason text) RETURNS void LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
 IF NOT private.active_actor() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sesión no autorizada';END IF;
 PERFORM pg_advisory_xact_lock(741923,1);PERFORM pg_advisory_xact_lock(741923,2);PERFORM pg_advisory_xact_lock(741923,3);PERFORM pg_advisory_xact_lock(741923,4);
 IF NOT private.active_actor() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sesión no autorizada';END IF;
 IF reason IS NULL OR length(btrim(reason)) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Motivo requerido (hasta 500 caracteres)';END IF;PERFORM set_config('app.audit_reason',left(btrim(reason),500),true);
END;$f$;
CREATE FUNCTION private.m04_replay(key uuid,payload jsonb) RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $f$
DECLARE op private.execution_operations;BEGIN IF key IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Falta clave de operación';END IF;SELECT * INTO op FROM private.execution_operations WHERE actor_id=private.actor_uid() AND operation_key=key;IF FOUND THEN IF op.payload<>payload THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La operación ya se utilizó con otros datos';END IF;RETURN op.result;END IF;RETURN NULL;END;$f$;
CREATE FUNCTION private.m04_remember(key uuid,payload jsonb,result jsonb) RETURNS void LANGUAGE sql SET search_path='' AS $f$
 INSERT INTO private.execution_operations VALUES(private.actor_uid(),key,payload,result);
$f$;
CREATE FUNCTION public.m04_publish(activity_type text,form_name text,definition jsonb,operation_key uuid,reason text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE t uuid;n integer;id uuid;p jsonb;r jsonb;BEGIN
 PERFORM private.m04_lock(reason);IF NOT private.global_admin() OR m04_publish.activity_type NOT IN('implementation','restocking','audit','promotion','supervision') OR length(btrim(form_name)) NOT BETWEEN 1 AND 160 OR activity_type IS NULL OR form_name IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Publicación reservada al administrador global';END IF;PERFORM private.m04_definition(definition);
 p:=jsonb_build_array('publish',activity_type,form_name,definition,reason);r:=private.m04_replay(operation_key,p);IF r IS NOT NULL THEN RETURN(r->>0)::uuid;END IF;
 INSERT INTO public.form_templates(activity_type,name) VALUES(activity_type,btrim(form_name)) ON CONFLICT ON CONSTRAINT form_templates_activity_type_key DO UPDATE SET name=excluded.name RETURNING form_templates.id INTO t;
 SELECT coalesce(max(version_number),0)+1 INTO n FROM public.form_versions WHERE template_id=t;INSERT INTO public.form_versions(template_id,version_number,definition,created_by) VALUES(t,n,definition,private.actor_uid()) RETURNING form_versions.id INTO id;PERFORM private.m04_remember(operation_key,p,jsonb_build_array(id));RETURN id;
END;$f$;
CREATE FUNCTION public.m04_set_radius(store uuid,radius integer,operation_key uuid,reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE p jsonb;BEGIN PERFORM private.m04_lock(reason);IF NOT EXISTS(SELECT 1 FROM public.stores WHERE id=store AND private.m02_admin_zone(zone_id)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PDV fuera de ámbito administrativo';END IF;IF radius IS NULL OR radius NOT BETWEEN 1 AND 10000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Radio inválido (1–10000 m)';END IF;p:=jsonb_build_array('radius',store,radius,reason);IF private.m04_replay(operation_key,p) IS NOT NULL THEN RETURN;END IF;UPDATE public.stores SET gps_radius_m=radius WHERE id=store;PERFORM private.m04_remember(operation_key,p,'[true]');END;$f$;
CREATE FUNCTION private.m04_gps(visit uuid,kind text,data jsonb,reason text,late boolean) RETURNS uuid LANGUAGE plpgsql SET search_path='' AS $f$
DECLARE snap jsonb;lat double precision;lon double precision;acc double precision;distance double precision;valid boolean;id uuid;avail text;BEGIN
 SELECT plan_snapshot INTO snap FROM public.visits WHERE visits.id=visit;
 IF jsonb_typeof(data) IS DISTINCT FROM 'object' OR data-ARRAY['latitude','longitude','accuracy','availability']<>'{}'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Datos GPS inválidos';END IF;
 avail:=data->>'availability';IF avail IS NULL OR avail NOT IN('ok','denied','unavailable','timeout') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Estado GPS inválido';END IF;
 IF avail='ok' THEN
 IF jsonb_typeof(data->'latitude') IS DISTINCT FROM 'number' OR jsonb_typeof(data->'longitude') IS DISTINCT FROM 'number' OR jsonb_typeof(data->'accuracy') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Coordenadas/precisión requeridas';END IF;
 lat:=(data->>'latitude')::double precision;lon:=(data->>'longitude')::double precision;acc:=(data->>'accuracy')::double precision;
 IF NOT(lat BETWEEN -90 AND 90 AND lon BETWEEN -180 AND 180 AND acc BETWEEN 0 AND 1000000) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Coordenadas/precisión fuera de rango';END IF;
 ELSE IF data->>'latitude' IS NOT NULL OR data->>'longitude' IS NOT NULL OR data->>'accuracy' IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='GPS no disponible sin coordenadas inventadas';END IF;END IF;
 IF lat IS NOT NULL AND snap->>'latitude' IS NOT NULL AND snap->>'longitude' IS NOT NULL THEN distance:=6371000*2*asin(sqrt(least(1.0,power(sin(radians(lat-(snap->>'latitude')::double precision)/2),2)+cos(radians(lat))*cos(radians((snap->>'latitude')::double precision))*power(sin(radians(lon-(snap->>'longitude')::double precision)/2),2))));END IF;
 valid:=coalesce(distance+acc<=(snap->>'radius')::integer,false) AND NOT late;
 IF NOT valid AND(reason IS NULL OR length(btrim(reason)) NOT BETWEEN 1 AND 500) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Ubicación no verificable (distancia, precisión, coordenadas o ventana): indica motivo de excepción';END IF;
 INSERT INTO public.gps_events(visit_id,kind,latitude,longitude,accuracy_m,availability,distance_m,verified) VALUES(visit,kind,lat,lon,acc,avail,distance,valid) RETURNING gps_events.id INTO id;
 IF NOT valid THEN INSERT INTO public.gps_exceptions(gps_event_id,reason) VALUES(id,btrim(reason));END IF;RETURN id;
END;$f$;
CREATE FUNCTION public.m04_checkin(assignment uuid,gps jsonb,exception_reason text,operation_key uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a public.assignments;r public.route_runs;s public.stores;id uuid;item public.assignment_items;fv uuid;act uuid;line jsonb;p jsonb;replay jsonb;BEGIN
 PERFORM private.m04_lock(coalesce(nullif(btrim(exception_reason),''),'Inicio de visita'));
 SELECT * INTO a FROM public.assignments WHERE assignments.id=assignment FOR UPDATE;SELECT * INTO r FROM public.route_runs WHERE route_runs.id=a.route_run_id;
 IF NOT FOUND OR private.m02_role()<>'field' OR r.field_user_id<>private.actor_uid() OR a.status<>'planned' OR NOT private.m03_context_allowed(assignment) OR statement_timestamp()<a.window_start OR statement_timestamp()>=a.window_end THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Asignación ajena, cancelada, fuera de ventana o sin autorización';END IF;
 p:=jsonb_build_array('checkin',assignment,gps,exception_reason);replay:=private.m04_replay(operation_key,p);IF replay IS NOT NULL THEN RETURN(replay->>0)::uuid;END IF;
 IF EXISTS(SELECT 1 FROM public.visits WHERE assignment_id=assignment) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La visita ya está iniciada';END IF;
 SELECT * INTO s FROM public.stores WHERE stores.id=a.store_id;
 INSERT INTO public.visits(assignment_id,worker_id,store_id,zone_id,plan_snapshot) VALUES(assignment,r.field_user_id,s.id,s.zone_id,jsonb_build_object('worker_id',r.field_user_id,'store_id',s.id,'name',s.name,'address',s.address,'latitude',s.latitude,'longitude',s.longitude,'radius',s.gps_radius_m,'date',r.service_date,'window_start',a.window_start,'window_end',a.window_end,'notes',a.notes,'exceptional',a.exceptional,'exception_supervisor',a.exception_supervisor,'assignment_version',a.row_version)) RETURNING visits.id INTO id;
 FOR item IN SELECT * FROM public.assignment_items WHERE assignment_id=assignment LOOP
 SELECT v.id INTO fv FROM public.form_versions v JOIN public.form_templates t ON t.id=v.template_id WHERE t.activity_type=item.activity_type ORDER BY v.version_number DESC LIMIT 1;
 IF fv IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Falta formulario publicado para una actividad planificada';END IF;
 INSERT INTO public.activity_executions(visit_id,assignment_item_id,form_version_id) VALUES(id,item.id,fv) RETURNING activity_executions.id INTO act;
 FOR line IN SELECT value FROM public.form_versions v,jsonb_array_elements(v.definition->'lines') WHERE v.id=fv LOOP INSERT INTO public.activity_quantities(activity_id,kind,reference,label,unit,planned) VALUES(act,line->>'kind',line->>'reference',line->>'label',line->>'unit',(line->>'planned')::numeric);END LOOP;
 END LOOP;
 PERFORM private.m04_gps(id,'checkin',gps,exception_reason,false);PERFORM private.m04_remember(operation_key,p,jsonb_build_array(id));RETURN id;
END;$f$;
CREATE FUNCTION public.m04_save_activity(activity uuid,outcome text,answers jsonb,quantities jsonb,reason text,expected_version bigint,operation_key uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a public.activity_executions;p jsonb;q jsonb;BEGIN
 PERFORM private.m04_lock(coalesce(nullif(btrim(reason),''),'Guardar actividad'));
 SELECT * INTO a FROM public.activity_executions WHERE id=activity FOR UPDATE;
 IF NOT FOUND OR NOT private.m04_write(a.visit_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Actividad no editable o fuera de vigencia';END IF;
 p:=jsonb_build_array('activity',activity,outcome,answers,quantities,reason,expected_version);IF private.m04_replay(operation_key,p) IS NOT NULL THEN RETURN;END IF;
 IF a.row_version IS DISTINCT FROM expected_version THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La actividad cambió; vuelve a cargar';END IF;
 IF outcome IS NULL OR outcome NOT IN('complete','partial','not_done') OR jsonb_typeof(answers) IS DISTINCT FROM 'object' OR length(answers::text)>20000 OR jsonb_typeof(quantities) IS DISTINCT FROM 'array' OR length(coalesce(reason,''))>500 OR (SELECT count(*) FROM public.activity_quantities WHERE activity_id=activity)<>jsonb_array_length(quantities) OR (SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(quantities)x)<>jsonb_array_length(quantities) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Contenido de actividad inválido';END IF;
 FOR q IN SELECT value FROM jsonb_array_elements(quantities) LOOP
 IF NOT EXISTS(SELECT 1 FROM public.activity_quantities WHERE id=(q->>'id')::uuid AND activity_id=activity) OR jsonb_typeof(q->'actual') IS DISTINCT FROM 'number' OR (q->>'actual')::numeric NOT BETWEEN 0 AND 1000000000 OR length(coalesce(q->>'reason',''))>500 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Cantidad ajena o inválida';END IF;
 UPDATE public.activity_quantities SET actual=(q->>'actual')::numeric,reason=coalesce(q->>'reason','') WHERE id=(q->>'id')::uuid;
 END LOOP;
 UPDATE public.activity_executions SET outcome=m04_save_activity.outcome,answers=m04_save_activity.answers,reason=coalesce(m04_save_activity.reason,''),row_version=row_version+1,updated_at=statement_timestamp() WHERE id=activity;
 PERFORM private.m04_remember(operation_key,p,'[true]');
END;$f$;
CREATE FUNCTION private.m04_validate_activity(activity uuid) RETURNS void LANGUAGE plpgsql SET search_path='' AS $f$
DECLARE a public.activity_executions;def jsonb;f jsonb;val jsonb;need boolean;BEGIN
 SELECT * INTO a FROM public.activity_executions WHERE id=activity;SELECT definition INTO def FROM public.form_versions WHERE id=a.form_version_id;
 IF a.outcome='pending' OR(a.outcome IN('partial','not_done') AND length(btrim(a.reason))=0) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Completa las actividades; resultados parciales/no realizados requieren justificación';END IF;
 IF EXISTS(SELECT 1 FROM public.activity_quantities WHERE activity_id=activity AND(actual IS NULL OR(actual<>planned AND length(btrim(reason))=0) OR(a.outcome='complete' AND actual<planned) OR(a.outcome='not_done' AND actual<>0))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Cantidades pendientes o diferencias sin justificar';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_object_keys(a.answers)key WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(def->'fields')f WHERE f->>'key'=key)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Respuesta fuera de la versión del formulario';END IF;
 FOR f IN SELECT value FROM jsonb_array_elements(def->'fields') LOOP
 val:=a.answers->(f->>'key');need:=(f->'required_for')?a.outcome;
 IF need AND(val IS NULL OR val='null' OR val='""' OR(f->>'kind'='checkbox' AND val<>'true')) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Falta campo requerido: '||(f->>'label');END IF;
 IF val IS NOT NULL AND val<>'null' AND val<>'""' THEN
 IF (f->>'kind'='text' AND(jsonb_typeof(val)<>'string' OR length(val#>>'{}')>2000)) OR(f->>'kind'='number' AND jsonb_typeof(val)<>'number') OR(f->>'kind'='checkbox' AND jsonb_typeof(val)<>'boolean') OR(f->>'kind'='select' AND NOT (f->'options')@>jsonb_build_array(val)) OR(f->>'kind'='signature' AND NOT EXISTS(SELECT 1 FROM public.evidence e WHERE e.activity_id=activity AND e.id::text=val#>>'{}' AND e.kind='signature' AND e.state='ready')) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Valor inválido: '||(f->>'label');END IF;END IF;
 END LOOP;
 IF a.outcome<>'not_done' AND((SELECT count(*) FROM public.evidence WHERE activity_id=activity AND kind='before' AND state='ready')<(def->>'min_before')::integer OR(SELECT count(*) FROM public.evidence WHERE activity_id=activity AND kind='after' AND state='ready')<(def->>'min_after')::integer) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Faltan fotografías antes/después efectivamente cargadas';END IF;
END;$f$;
CREATE FUNCTION public.m04_incident(visit uuid,activity uuid,description text,operation_key uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE p jsonb;r jsonb;id uuid;BEGIN PERFORM private.m04_lock('Registrar incidencia');IF NOT private.m04_write(visit) OR(activity IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.activity_executions WHERE id=activity AND visit_id=visit)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Visita/actividad no autorizada';END IF;p:=jsonb_build_array('incident',visit,activity,description);r:=private.m04_replay(operation_key,p);IF r IS NOT NULL THEN RETURN(r->>0)::uuid;END IF;INSERT INTO public.execution_incidents(visit_id,activity_id,description,created_by) VALUES(visit,activity,description,private.actor_uid()) RETURNING execution_incidents.id INTO id;PERFORM private.m04_remember(operation_key,p,jsonb_build_array(id));RETURN id;END;$f$;
CREATE FUNCTION public.m04_checkout(visit uuid,gps jsonb,exception_reason text,expected_version bigint,operation_key uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v public.visits;a record;p jsonb;r jsonb;late boolean;BEGIN
 PERFORM private.m04_lock(coalesce(nullif(btrim(exception_reason),''),'Finalizar visita'));SELECT * INTO v FROM public.visits WHERE id=visit FOR UPDATE;
 IF NOT FOUND OR NOT private.m04_read(visit) OR v.worker_id<>private.actor_uid() OR private.m02_role()<>'field' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Visita ajena o sin autorización';END IF;
 p:=jsonb_build_array('checkout',visit,gps,exception_reason,expected_version);r:=private.m04_replay(operation_key,p);IF r IS NOT NULL THEN RETURN;END IF;
 IF NOT private.m04_write(visit,true) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Autorización de ejecución revocada';END IF;
 IF v.state<>'checked_in' OR v.row_version IS DISTINCT FROM expected_version THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La visita ya finalizó o cambió';END IF;
 -- Cierre tardío sólo conserva lo ya registrado; nunca abre edición ni acceso maestro fuera de la ventana.
 IF NOT private.m03_context_allowed(v.assignment_id) AND statement_timestamp()<(v.plan_snapshot->>'window_end')::timestamptz THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Autorización revocada';END IF;
 IF NOT private.m03_manage((v.plan_snapshot->>'worker_id')::uuid,v.store_id) AND (v.plan_snapshot->>'exceptional')::boolean AND NOT private.m03_team((v.plan_snapshot->>'exception_supervisor')::uuid,v.worker_id,v.store_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Supervisión de excepción revocada';END IF;
 FOR a IN SELECT id FROM public.activity_executions WHERE visit_id=visit LOOP PERFORM private.m04_validate_activity(a.id);END LOOP;
 late:=statement_timestamp()>=(v.plan_snapshot->>'window_end')::timestamptz;PERFORM private.m04_gps(visit,'checkout',gps,exception_reason,late);
 UPDATE public.visits SET state='finished',checkout_at=statement_timestamp(),row_version=row_version+1 WHERE id=visit;PERFORM private.m04_remember(operation_key,p,'[true]');
END;$f$;
CREATE FUNCTION public.m04_review_exception(exception uuid,decision text,reason text,operation_key uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE e public.gps_exceptions;v public.visits;p jsonb;BEGIN PERFORM private.m04_lock(reason);SELECT * INTO e FROM public.gps_exceptions WHERE id=exception FOR UPDATE;SELECT vi.* INTO v FROM public.visits vi JOIN public.gps_events g ON g.visit_id=vi.id WHERE g.id=e.gps_event_id;
 IF NOT FOUND OR private.m02_role()<>'supervisor' OR NOT private.m04_read(v.id) OR NOT private.m03_team(private.actor_uid(),v.worker_id,v.store_id) OR v.worker_id=private.actor_uid() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sólo el supervisor correspondiente revisa la excepción';END IF;
 p:=jsonb_build_array('review',exception,decision,reason);IF private.m04_replay(operation_key,p) IS NOT NULL THEN RETURN;END IF;
 IF decision IS NULL OR decision NOT IN('approved','rejected') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Decisión inválida';END IF;IF e.status<>'pending' THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='Excepción ya resuelta';END IF;
 UPDATE public.gps_exceptions SET status=decision,reviewed_by=private.actor_uid(),reviewed_at=statement_timestamp(),decision_reason=m04_review_exception.reason WHERE id=exception;PERFORM private.m04_remember(operation_key,p,'[true]');END;$f$;
CREATE FUNCTION public.m04_prepare_evidence(activity uuid,kind text,mime text,bytes bigint,operation_key uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE v uuid;id uuid;path text;p jsonb;r jsonb;BEGIN PERFORM private.m04_lock('Reservar evidencia privada');SELECT visit_id INTO v FROM public.activity_executions WHERE activity_executions.id=activity;IF NOT FOUND OR NOT private.m04_write(v) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Actividad no autorizada';END IF;
 IF kind IS NULL OR kind NOT IN('before','after','other','signature') OR mime IS NULL OR mime NOT IN('image/jpeg','image/png','image/webp') OR bytes IS NULL OR bytes NOT BETWEEN 1 AND 10485760 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Tipo/tamaño de imagen inválido (máximo 10 MiB)';END IF;
 p:=jsonb_build_array('evidence',activity,kind,mime,bytes);r:=private.m04_replay(operation_key,p);IF r IS NOT NULL THEN RETURN r;END IF;
 IF(SELECT count(*) FROM public.evidence WHERE activity_id=activity AND state<>'failed')>=12 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Máximo 12 evidencias por actividad, incluidas reservas pendientes';END IF;
 id:=gen_random_uuid();path:=v::text||'/'||activity::text||'/'||id::text;INSERT INTO public.evidence(id,activity_id,uploaded_by,kind,object_path,mime_type,byte_size) VALUES(id,activity,private.actor_uid(),kind,path,mime,bytes);r:=jsonb_build_object('id',id,'path',path);PERFORM private.m04_remember(operation_key,p,r);RETURN r;END;$f$;
-- La finalización de cargas se define al instalar las políticas Storage, con lectura mínima de sus metadatos.
GRANT CREATE ON SCHEMA public,private TO mapeo_executor;
DO $acl$ DECLARE f record;BEGIN FOR f IN SELECT p.oid::regprocedure signature,n.nspname,p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE(n.nspname='public' AND p.proname LIKE 'm04_%') OR(n.nspname='private' AND p.proname IN('m04_definition','m04_lock','m04_replay','m04_remember','m04_gps','m04_validate_activity','m04_freeze_plan')) LOOP
 EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',f.signature);IF f.nspname='public' OR f.proname='m04_freeze_plan' THEN EXECUTE format('ALTER FUNCTION %s OWNER TO mapeo_executor',f.signature);END IF;EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO mapeo_executor',f.signature);IF f.nspname='public' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated',f.signature);END IF;
 END LOOP;END;$acl$;
REVOKE CREATE ON SCHEMA public,private FROM mapeo_executor;
GRANT mapeo_executor,mapeo_authz,mapeo_audit_writer TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
