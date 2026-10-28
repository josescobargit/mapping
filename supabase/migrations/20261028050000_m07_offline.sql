-- M07: recibos de sincronización; una operación local no es autorización.
BEGIN;
SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='60s';
GRANT mapeo_executor,mapeo_reviewer,mapeo_audit_writer TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE TABLE private.offline_receipts(
 id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),actor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,operation_id uuid NOT NULL,device_id uuid NOT NULL,
 assignment_id uuid REFERENCES public.assignments(id) ON DELETE RESTRICT,report_id uuid REFERENCES public.reports(id) ON DELETE RESTRICT,kind text NOT NULL CHECK(kind IN('arrival','activity','incident','departure','response')),
 declared_at timestamptz NOT NULL CHECK(isfinite(declared_at)),received_at timestamptz NOT NULL DEFAULT statement_timestamp(),delta_seconds bigint NOT NULL,
 gps_event_id uuid REFERENCES public.gps_events(id) ON DELETE RESTRICT,payload_hash text NOT NULL,result jsonb NOT NULL,
 PRIMARY KEY(actor_id,operation_id),CHECK((kind='response')=(report_id IS NOT NULL)),CHECK(kind='response' OR assignment_id IS NOT NULL)
);
CREATE INDEX offline_receipts_assignment_idx ON private.offline_receipts(assignment_id);
CREATE INDEX offline_receipts_actor_received_idx ON private.offline_receipts(actor_id,received_at DESC);
ALTER TABLE private.offline_receipts ENABLE ROW LEVEL SECURITY;ALTER TABLE private.offline_receipts FORCE ROW LEVEL SECURITY;
REVOKE ALL ON private.offline_receipts FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON private.offline_receipts TO mapeo_executor;
CREATE POLICY m07_receipt_writer ON private.offline_receipts TO mapeo_executor USING(true) WITH CHECK(true);
ALTER TABLE private.audit_events DROP CONSTRAINT audit_events_entity_name_check;
ALTER TABLE private.audit_events ADD CONSTRAINT audit_events_entity_name_check CHECK(entity_name IN('profiles','roles','user_access','cities','zones','user_zones','supervisor_workers','chains','stores','supervisor_stores','store_access_grants','store_requests','route_templates','route_template_stops','route_runs','assignments','assignment_items','form_templates','form_versions','visits','activity_executions','activity_quantities','gps_events','gps_exceptions','execution_incidents','evidence','reports','report_revisions','report_reviews','implementation_verifications','implementation_reviews','incident_priority_versions','incident_cases','corrective_actions','action_submissions','action_reviews','offline_receipts'));
CREATE TRIGGER m07_receipt_audit AFTER INSERT ON private.offline_receipts FOR EACH ROW EXECUTE FUNCTION private.capture_m01_audit();
CREATE OR REPLACE FUNCTION private.m04_gps(visit uuid,kind text,data jsonb,reason text,late boolean) RETURNS uuid LANGUAGE plpgsql SET search_path='' AS $f$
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
 valid:=coalesce(distance+acc<=(snap->>'radius')::integer,false) AND NOT late AND current_setting('app.m07_offline',true) IS DISTINCT FROM 'true';
 IF NOT valid AND(reason IS NULL OR length(btrim(reason)) NOT BETWEEN 1 AND 500) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Ubicación no verificable (distancia, precisión, coordenadas o ventana): indica motivo de excepción';END IF;
 INSERT INTO public.gps_events(visit_id,kind,latitude,longitude,accuracy_m,availability,distance_m,verified) VALUES(visit,kind,lat,lon,acc,avail,distance,valid) RETURNING gps_events.id INTO id;
 IF NOT valid THEN INSERT INTO public.gps_exceptions(gps_event_id,reason) VALUES(id,btrim(reason));END IF;RETURN id;
END;$f$;
CREATE FUNCTION private.m07_reports(assignments uuid[]) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'assignment_id',v.assignment_id,'revision_id',r.current_revision_id,'state',r.state,'observations',coalesce((SELECT jsonb_agg(rv.reason) FROM public.report_reviews rv WHERE rv.revision_id=r.current_revision_id),'[]')||coalesce((SELECT jsonb_agg(ir.reason) FROM public.implementation_verifications iv JOIN public.implementation_reviews ir ON ir.verification_id=iv.id AND ir.revision_id=iv.revision_id WHERE iv.report_id=r.id AND iv.state='observed'),'[]'))),'[]')
 FROM public.reports r JOIN public.visits v ON v.id=r.visit_id WHERE v.assignment_id=ANY(assignments) AND v.worker_id=private.actor_uid() AND private.m05_can_respond(r.id);
$f$;
GRANT CREATE ON SCHEMA private TO mapeo_reviewer;ALTER FUNCTION private.m07_reports(uuid[]) OWNER TO mapeo_reviewer;REVOKE CREATE ON SCHEMA private FROM mapeo_reviewer;
REVOKE ALL ON FUNCTION private.m07_reports(uuid[]) FROM PUBLIC,anon,authenticated,service_role;GRANT EXECUTE ON FUNCTION private.m07_reports(uuid[]) TO mapeo_executor;
GRANT EXECUTE ON FUNCTION public.m05_prepare_response(uuid,uuid,text,text,text,uuid),public.m05_submit_response(uuid,uuid) TO mapeo_executor;
CREATE FUNCTION public.m07_snapshot(from_date date,to_date date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
DECLARE result jsonb;BEGIN
 IF NOT private.active_actor() OR private.m02_role()<>'field' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sólo trabajo propio de campo';END IF;
 IF from_date IS NULL OR to_date IS NULL OR NOT isfinite(from_date) OR NOT isfinite(to_date) OR to_date<from_date OR to_date-from_date>6 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Selecciona hasta siete jornadas';END IF;
 WITH eligible AS MATERIALIZED(SELECT a.*,rr.service_date,s.name,s.address FROM public.assignments a JOIN public.route_runs rr ON rr.id=a.route_run_id JOIN public.stores s ON s.id=a.store_id WHERE rr.field_user_id=private.actor_uid() AND rr.service_date BETWEEN from_date AND to_date AND private.m03_read(a.id)),
 selected AS MATERIALIZED(SELECT * FROM eligible ORDER BY window_start,id LIMIT 50),
 rows AS(SELECT a.id,a.route_run_id,a.service_date,a.window_start,a.window_end,a.status,a.exceptional,a.row_version,private.m03_context_allowed(a.id) AS context_allowed,
 CASE WHEN private.m03_context_allowed(a.id) OR EXISTS(SELECT 1 FROM public.visits v WHERE v.assignment_id=a.id AND private.m04_read(v.id)) THEN a.name ELSE 'Contexto temporal fuera de vigencia' END AS name,
 CASE WHEN private.m03_context_allowed(a.id) THEN a.address ELSE '' END AS address,CASE WHEN private.m03_context_allowed(a.id) THEN a.notes ELSE '' END AS notes,
 (SELECT row_to_json(vv) FROM(SELECT v.id,v.state,v.row_version FROM public.visits v WHERE v.assignment_id=a.id AND private.m04_read(v.id))vv) AS visit,
 CASE WHEN private.m03_context_allowed(a.id) OR EXISTS(SELECT 1 FROM public.visits v WHERE v.assignment_id=a.id AND private.m04_read(v.id)) THEN coalesce((SELECT jsonb_agg(x) FROM(
 SELECT ai.activity_type,fv.id AS form_version_id,fv.version_number,fv.definition,ae.row_version AS execution_version,ae.outcome,ae.answers,ae.reason,coalesce((SELECT jsonb_agg(jsonb_build_object('kind',q.kind,'reference',q.reference,'label',q.label,'unit',q.unit,'planned',q.planned,'actual',q.actual,'reason',q.reason)) FROM public.activity_quantities q WHERE q.activity_id=ae.id),'[]') AS quantities
 FROM public.assignment_items ai JOIN public.form_templates ft ON ft.activity_type=ai.activity_type LEFT JOIN public.visits v ON v.assignment_id=ai.assignment_id LEFT JOIN public.activity_executions ae ON ae.assignment_item_id=ai.id
 JOIN public.form_versions fv ON fv.id=coalesce(ae.form_version_id,(SELECT latest.id FROM public.form_versions latest WHERE latest.template_id=ft.id ORDER BY latest.version_number DESC LIMIT 1)) WHERE ai.assignment_id=a.id)x),'[]') ELSE '[]'::jsonb END AS forms FROM selected a)
 SELECT jsonb_build_object('user_id',private.actor_uid(),'as_of',statement_timestamp(),'total',(SELECT count(*) FROM eligible),'assignments',coalesce((SELECT jsonb_agg(rows ORDER BY window_start,id) FROM rows),'[]'),'reports',private.m07_reports(ARRAY(SELECT id FROM selected))) INTO result;RETURN result;
END;$f$;
CREATE FUNCTION public.m07_apply(expected_user uuid,device uuid,operation uuid,kind text,device_time timestamptz,payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a public.assignments;v public.visits;ae public.activity_executions;previous private.offline_receipts;digest text;result jsonb;target uuid;report uuid;gps_id uuid;amounts jsonb;delta bigint;reason text;submitted uuid;BEGIN
 PERFORM private.m04_lock('Sincronización explícita de borrador offline');PERFORM pg_advisory_xact_lock(741923,5);PERFORM pg_advisory_xact_lock(741923,7);
 IF NOT private.active_actor() OR private.m02_role()<>'field' OR expected_user IS DISTINCT FROM private.actor_uid() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='La identidad o sesión ya no está autorizada';END IF;
 IF device IS NULL OR operation IS NULL OR device_time IS NULL OR NOT isfinite(device_time) OR abs(extract(epoch FROM statement_timestamp()-device_time))>2678400 OR jsonb_typeof(payload) IS DISTINCT FROM 'object' OR octet_length(payload::text)>262144 OR kind IS NULL OR kind NOT IN('arrival','activity','incident','departure','response') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Borrador o reloj inválido; requiere revisión';END IF;
 digest:=encode(sha256(convert_to(jsonb_build_array(device,kind,device_time,payload)::text,'UTF8')),'hex');SELECT * INTO previous FROM private.offline_receipts r WHERE r.actor_id=private.actor_uid() AND r.operation_id=operation;
 IF FOUND THEN IF previous.device_id<>device OR previous.payload_hash<>digest THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La operación ya tiene otro contenido o dispositivo';END IF;RETURN jsonb_build_object('confirmed',true,'result',previous.result,'declared_at',previous.declared_at,'received_at',previous.received_at,'delta_seconds',previous.delta_seconds);END IF;
 delta:=round(extract(epoch FROM statement_timestamp()-device_time));reason:=left('Captura offline NO verificada. Hora declarada: '||device_time::text||'; recibida: '||statement_timestamp()::text||'; diferencia s: '||delta::text||'. '||coalesce(payload->>'reason',''),500);
 IF kind='response' THEN
 report:=(payload->>'report')::uuid;submitted:=public.m05_prepare_response(report,(payload->>'revision')::uuid,payload->>'response_kind',payload->>'statement',payload->>'reason',operation);PERFORM public.m05_submit_response(submitted,md5(operation::text||':submit')::uuid);result:=jsonb_build_object('revision_id',submitted);
 ELSE
 target:=(payload->>'assignment')::uuid;SELECT * INTO a FROM public.assignments x WHERE x.id=target FOR UPDATE;
 IF NOT FOUND OR NOT private.m03_read(target) OR NOT EXISTS(SELECT 1 FROM public.route_runs rr WHERE rr.id=a.route_run_id AND rr.field_user_id=private.actor_uid()) OR a.status<>'planned' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Visita revocada, cancelada o ajena; resolver con supervisor';END IF;
 IF a.row_version IS DISTINCT FROM(payload->>'assignment_version')::bigint THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La planificación cambió; conserva el borrador y revisa con supervisor';END IF;
 IF statement_timestamp()<a.window_start OR statement_timestamp()>=a.window_end THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La ventana ya no está vigente; requiere resolución del supervisor, sin ampliar permiso';END IF;
 PERFORM set_config('app.m07_offline','true',true);
 IF kind='arrival' THEN
 target:=public.m04_checkin(a.id,coalesce(payload->'gps','{"availability":"unavailable"}'::jsonb),reason,operation);
 IF EXISTS(SELECT 1 FROM public.activity_executions activity JOIN public.form_versions fv ON fv.id=activity.form_version_id JOIN public.form_templates ft ON ft.id=fv.template_id WHERE activity.visit_id=target AND(coalesce(payload->'forms','{}')->>ft.activity_type) IS DISTINCT FROM fv.id::text) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='Cambió el formulario; revisa el contenido antes de iniciar';END IF;
 SELECT ge.id INTO gps_id FROM public.gps_events ge WHERE ge.visit_id=target AND ge.kind='checkin';result:=jsonb_build_object('visit_id',target,'gps_verified',false);
 ELSE
 SELECT * INTO v FROM public.visits vi WHERE vi.assignment_id=a.id;IF NOT FOUND OR NOT private.m04_write(v.id,kind='departure') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Ejecución revocada o aún sin llegada confirmada';END IF;
 IF kind='activity' THEN
 SELECT activity.* INTO ae FROM public.activity_executions activity JOIN public.form_versions fv ON fv.id=activity.form_version_id JOIN public.form_templates ft ON ft.id=fv.template_id WHERE activity.visit_id=v.id AND ft.activity_type=payload->>'activity_type';
 IF NOT FOUND OR ae.form_version_id IS DISTINCT FROM(payload->>'form_version')::uuid THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='Formulario distinto; revisión manual requerida';END IF;
 IF jsonb_typeof(payload->'quantities') IS DISTINCT FROM 'array' OR EXISTS(SELECT 1 FROM jsonb_array_elements(payload->'quantities') local WHERE NOT EXISTS(SELECT 1 FROM public.activity_quantities q WHERE q.activity_id=ae.id AND q.kind=local->>'kind' AND q.reference=local->>'reference')) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Cantidades ajenas o incompletas';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',q.id,'actual',local->'actual','reason',local->>'reason')),'[]') INTO amounts FROM public.activity_quantities q JOIN jsonb_array_elements(payload->'quantities') local ON q.kind=local->>'kind' AND q.reference=local->>'reference' WHERE q.activity_id=ae.id;
 PERFORM public.m04_save_activity(ae.id,payload->>'outcome',payload->'answers',amounts,payload->>'reason',(payload->>'execution_version')::bigint,operation);result:=jsonb_build_object('activity_id',ae.id,'version',ae.row_version+1);
 ELSIF kind='incident' THEN target:=public.m04_incident(v.id,NULL,payload->>'description',operation);result:=jsonb_build_object('incident_id',target);
 ELSIF kind='departure' THEN PERFORM public.m04_checkout(v.id,coalesce(payload->'gps','{"availability":"unavailable"}'::jsonb),reason,(payload->>'visit_version')::bigint,operation);SELECT ge.id INTO gps_id FROM public.gps_events ge WHERE ge.visit_id=v.id AND ge.kind='checkout';result:=jsonb_build_object('visit_id',v.id,'gps_verified',false);END IF;
 END IF;
 END IF;
 INSERT INTO private.offline_receipts(actor_id,operation_id,device_id,assignment_id,report_id,kind,declared_at,delta_seconds,gps_event_id,payload_hash,result) VALUES(private.actor_uid(),operation,device,CASE WHEN kind='response' THEN NULL ELSE(payload->>'assignment')::uuid END,report,kind,device_time,delta,gps_id,digest,result);
 RETURN jsonb_build_object('confirmed',true,'result',result,'declared_at',device_time,'received_at',statement_timestamp(),'delta_seconds',delta);
END;$f$;
CREATE FUNCTION public.m07_receipts() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT coalesce(jsonb_agg(x),'[]') FROM(SELECT operation_id,device_id,kind,declared_at,received_at,delta_seconds,result FROM private.offline_receipts WHERE actor_id=private.actor_uid() AND private.active_actor() AND private.m02_role()='field' ORDER BY received_at DESC LIMIT 100)x;
$f$;
GRANT CREATE ON SCHEMA public TO mapeo_executor;
ALTER FUNCTION public.m07_snapshot(date,date) OWNER TO mapeo_executor;ALTER FUNCTION public.m07_apply(uuid,uuid,uuid,text,timestamptz,jsonb) OWNER TO mapeo_executor;ALTER FUNCTION public.m07_receipts() OWNER TO mapeo_executor;
REVOKE CREATE ON SCHEMA public FROM mapeo_executor;
REVOKE ALL ON FUNCTION public.m07_snapshot(date,date),public.m07_apply(uuid,uuid,uuid,text,timestamptz,jsonb),public.m07_receipts() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.m07_snapshot(date,date),public.m07_apply(uuid,uuid,uuid,text,timestamptz,jsonb),public.m07_receipts() TO authenticated;
GRANT mapeo_executor,mapeo_reviewer,mapeo_audit_writer TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
