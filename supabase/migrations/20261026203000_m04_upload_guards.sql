-- Lectura propia de reservas para limpieza y cierre sin cargas incompletas.
BEGIN;
GRANT mapeo_authz TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE OR REPLACE FUNCTION private.m04_storage(path text,writing boolean) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT EXISTS(SELECT 1 FROM public.evidence e JOIN public.activity_executions a ON a.id=e.activity_id WHERE e.object_path=path AND CASE WHEN writing THEN e.uploaded_by=private.actor_uid() AND e.state='pending' AND private.m04_write(a.visit_id) ELSE (e.state='ready' AND private.m04_read(a.visit_id)) OR(e.state='pending' AND e.uploaded_by=private.actor_uid() AND private.m04_write(a.visit_id)) END);
$f$;
CREATE OR REPLACE FUNCTION private.m04_validate_activity(activity uuid) RETURNS void LANGUAGE plpgsql SET search_path='' AS $f$
DECLARE a public.activity_executions;def jsonb;f jsonb;val jsonb;need boolean;BEGIN
 SELECT * INTO a FROM public.activity_executions WHERE id=activity;SELECT definition INTO def FROM public.form_versions WHERE id=a.form_version_id;
 IF EXISTS(SELECT 1 FROM public.evidence WHERE activity_id=activity AND state='pending') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Completa o descarta las cargas pendientes antes de finalizar';END IF;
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
GRANT mapeo_authz TO postgres WITH INHERIT FALSE,SET FALSE;
COMMIT;
