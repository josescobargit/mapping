-- Validaciones comprobadas: referencia de evidencia, campos vacíos y requisitos de archivos.
BEGIN;
GRANT mapeo_executor TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE OR REPLACE FUNCTION public.m04_finish_upload(evidence uuid,complete boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE e public.evidence;v uuid;metadata jsonb;BEGIN
 PERFORM private.m04_lock(CASE WHEN complete THEN 'Confirmar evidencia privada' ELSE 'Descartar carga incompleta' END);SELECT * INTO e FROM public.evidence WHERE id=m04_finish_upload.evidence FOR UPDATE;SELECT visit_id INTO v FROM public.activity_executions WHERE id=e.activity_id;
 IF e.id IS NULL OR e.uploaded_by<>private.actor_uid() OR NOT private.m04_write(v) OR complete IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Evidencia no editable';END IF;
 SELECT o.metadata INTO metadata FROM storage.objects o WHERE o.bucket_id='mapeo-evidence' AND o.name=e.object_path;
 IF complete THEN
  IF e.state='failed' OR metadata IS NULL OR metadata->>'mimetype' IS DISTINCT FROM e.mime_type OR (metadata->>'size')::bigint IS DISTINCT FROM e.byte_size THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Carga ausente, incompleta o metadatos distintos a la reserva';END IF;
  IF e.state='ready' THEN RETURN;END IF;UPDATE public.evidence SET state='ready',uploaded_at=statement_timestamp() WHERE id=m04_finish_upload.evidence;
 ELSE
  IF e.state='ready' OR metadata IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Una evidencia lista se conserva; elimina primero una carga incompleta';END IF;
  UPDATE public.evidence SET state='failed' WHERE id=m04_finish_upload.evidence AND state='pending';
 END IF;
END;$f$;
CREATE OR REPLACE FUNCTION private.m04_validate_activity(activity uuid) RETURNS void LANGUAGE plpgsql SET search_path='' AS $f$
DECLARE a public.activity_executions;def jsonb;f jsonb;val jsonb;need boolean;BEGIN
 SELECT * INTO a FROM public.activity_executions WHERE id=activity;SELECT definition INTO def FROM public.form_versions WHERE id=a.form_version_id;
 IF EXISTS(SELECT 1 FROM public.evidence WHERE activity_id=activity AND state='pending') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Completa o descarta las cargas pendientes antes de finalizar';END IF;
 IF a.outcome='pending' OR(a.outcome IN('partial','not_done') AND length(btrim(a.reason))=0) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Completa las actividades; resultados parciales/no realizados requieren justificación';END IF;
 IF EXISTS(SELECT 1 FROM public.activity_quantities WHERE activity_id=activity AND(actual IS NULL OR(actual<>planned AND length(btrim(reason))=0) OR(a.outcome='complete' AND actual<planned) OR(a.outcome='not_done' AND actual<>0))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Cantidades pendientes o diferencias sin justificar';END IF;
 IF EXISTS(SELECT 1 FROM jsonb_object_keys(a.answers)key WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(def->'fields')f WHERE f->>'key'=key)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Respuesta fuera de la versión del formulario';END IF;
 FOR f IN SELECT value FROM jsonb_array_elements(def->'fields') LOOP
 val:=a.answers->(f->>'key');need:=(f->'required_for')?a.outcome;
 IF need AND(val IS NULL OR val='null' OR val='""' OR(jsonb_typeof(val)='string' AND length(btrim(val#>>'{}'))=0) OR(f->>'kind'='checkbox' AND val<>'true')) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Falta campo requerido: '||(f->>'label');END IF;
 IF val IS NOT NULL AND val<>'null' AND val<>'""' THEN
 IF (f->>'kind'='text' AND(jsonb_typeof(val)<>'string' OR length(val#>>'{}')>2000)) OR(f->>'kind'='number' AND jsonb_typeof(val)<>'number') OR(f->>'kind'='checkbox' AND jsonb_typeof(val)<>'boolean') OR(f->>'kind'='select' AND NOT (f->'options')@>jsonb_build_array(val)) OR(f->>'kind'='signature' AND NOT EXISTS(SELECT 1 FROM public.evidence e WHERE e.activity_id=activity AND e.id::text=val#>>'{}' AND e.kind='signature' AND e.state='ready')) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Valor inválido: '||(f->>'label');END IF;END IF;
 END LOOP;
 IF a.outcome<>'not_done' AND((SELECT count(*) FROM public.evidence WHERE activity_id=activity AND kind='before' AND state='ready')<(def->>'min_before')::integer OR(SELECT count(*) FROM public.evidence WHERE activity_id=activity AND kind='after' AND state='ready')<(def->>'min_after')::integer) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Faltan fotografías antes/después efectivamente cargadas';END IF;
END;$f$;
CREATE OR REPLACE FUNCTION private.m04_definition(def jsonb) RETURNS void LANGUAGE plpgsql SET search_path='' AS $f$
DECLARE f jsonb;line jsonb;keys text[]:='{}';BEGIN
 IF jsonb_typeof(def) IS DISTINCT FROM 'object' OR jsonb_typeof(def->'fields') IS DISTINCT FROM 'array' OR jsonb_array_length(def->'fields')>30 OR jsonb_typeof(def->'lines') IS DISTINCT FROM 'array' OR jsonb_array_length(def->'lines')>50 OR (def->>'min_before')::integer NOT BETWEEN 0 AND 6 OR (def->>'min_after')::integer NOT BETWEEN 0 AND 6 OR def->>'min_before' IS NULL OR def->>'min_after' IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Definición de formulario inválida';END IF;
 FOR f IN SELECT value FROM jsonb_array_elements(def->'fields') LOOP
 IF f->>'key' IS NULL OR f->>'key' !~ '^[a-z][a-z0-9_]{0,39}$' OR f->>'key'=ANY(keys) OR length(coalesce(f->>'label','')) NOT BETWEEN 1 AND 120 OR f->>'kind' IS NULL OR f->>'kind' NOT IN('text','number','checkbox','select','signature') OR jsonb_typeof(f->'required_for') IS DISTINCT FROM 'array' OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(f->'required_for')x WHERE x IS NULL OR x NOT IN('complete','partial','not_done')) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Campo de formulario inválido';END IF;
 IF f->>'kind'='select' AND(jsonb_typeof(f->'options') IS DISTINCT FROM 'array' OR jsonb_array_length(f->'options') NOT BETWEEN 1 AND 30 OR EXISTS(SELECT 1 FROM jsonb_array_elements(f->'options')x WHERE jsonb_typeof(x)<>'string' OR length(x#>>'{}') NOT BETWEEN 1 AND 120)) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Opciones inválidas';END IF;keys:=keys||ARRAY[f->>'key'];
 END LOOP;
 IF (def->>'min_before')::integer+(def->>'min_after')::integer+(SELECT count(*) FROM jsonb_array_elements(def->'fields')f WHERE f->>'kind'='signature' AND (f->'required_for')?|ARRAY['complete','partial'])>12 OR(SELECT count(*) FROM jsonb_array_elements(def->'fields')f WHERE f->>'kind'='signature' AND(f->'required_for')?'not_done')>12 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Requisitos de evidencia incompatibles con el máximo de 12 archivos';END IF;
 keys:='{}';FOR line IN SELECT value FROM jsonb_array_elements(def->'lines') LOOP
 IF line->>'kind' IS NULL OR line->>'kind' NOT IN('product','material') OR length(coalesce(line->>'reference','')) NOT BETWEEN 1 AND 64 OR ((line->>'kind')||':'||(line->>'reference'))=ANY(keys) OR length(coalesce(line->>'label','')) NOT BETWEEN 1 AND 120 OR length(coalesce(line->>'unit','')) NOT BETWEEN 1 AND 32 OR jsonb_typeof(line->'planned') IS DISTINCT FROM 'number' OR (line->>'planned')::numeric NOT BETWEEN 0 AND 1000000000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Línea prevista inválida';END IF;keys:=keys||ARRAY[(line->>'kind')||':'||(line->>'reference')];END LOOP;
END;$f$;
GRANT mapeo_executor TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
