-- Referencia explícita a actividad de la misma visita al registrar incidencias.
BEGIN;
GRANT mapeo_executor TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE OR REPLACE FUNCTION public.m04_incident(visit uuid,activity uuid,description text,operation_key uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE p jsonb;r jsonb;id uuid;BEGIN PERFORM private.m04_lock('Registrar incidencia');IF NOT private.m04_write(visit) OR(activity IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.activity_executions ax WHERE ax.id=activity AND ax.visit_id=visit)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Visita/actividad no autorizada';END IF;p:=jsonb_build_array('incident',visit,activity,description);r:=private.m04_replay(operation_key,p);IF r IS NOT NULL THEN RETURN(r->>0)::uuid;END IF;INSERT INTO public.execution_incidents(visit_id,activity_id,description,created_by) VALUES(visit,activity,description,private.actor_uid()) RETURNING execution_incidents.id INTO id;PERFORM private.m04_remember(operation_key,p,jsonb_build_array(id));RETURN id;END;$f$;
GRANT mapeo_executor TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
