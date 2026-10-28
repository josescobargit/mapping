-- Reutilizar locks M03/M04, sin conceder UPDATE del plan al ejecutor.
BEGIN;
GRANT mapeo_executor TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE OR REPLACE FUNCTION public.m07_apply(expected_user uuid,device uuid,operation uuid,kind text,device_time timestamptz,payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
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
 target:=(payload->>'assignment')::uuid;SELECT * INTO a FROM public.assignments x WHERE x.id=target;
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
GRANT mapeo_executor TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
