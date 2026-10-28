-- El bloqueo compartido de M03/M04 ya serializa el plan; no conceder UPDATE del plan al ejecutor.
BEGIN;
GRANT mapeo_executor TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE OR REPLACE FUNCTION public.m04_checkin(assignment uuid,gps jsonb,exception_reason text,operation_key uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a public.assignments;r public.route_runs;s public.stores;id uuid;item public.assignment_items;fv uuid;act uuid;line jsonb;p jsonb;replay jsonb;BEGIN
 PERFORM private.m04_lock(coalesce(nullif(btrim(exception_reason),''),'Inicio de visita'));
 SELECT * INTO a FROM public.assignments WHERE assignments.id=assignment;SELECT * INTO r FROM public.route_runs WHERE route_runs.id=a.route_run_id;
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
GRANT mapeo_executor TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
