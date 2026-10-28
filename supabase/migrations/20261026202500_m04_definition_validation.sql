-- Corregir precedencia de operadores JSON en referencias de líneas configurables.
BEGIN;
CREATE OR REPLACE FUNCTION private.m04_definition(def jsonb) RETURNS void LANGUAGE plpgsql SET search_path='' AS $f$
DECLARE f jsonb;line jsonb;keys text[]:='{}';BEGIN
 IF jsonb_typeof(def) IS DISTINCT FROM 'object' OR jsonb_typeof(def->'fields') IS DISTINCT FROM 'array' OR jsonb_array_length(def->'fields')>30 OR jsonb_typeof(def->'lines') IS DISTINCT FROM 'array' OR jsonb_array_length(def->'lines')>50 OR (def->>'min_before')::integer NOT BETWEEN 0 AND 6 OR (def->>'min_after')::integer NOT BETWEEN 0 AND 6 OR def->>'min_before' IS NULL OR def->>'min_after' IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Definición de formulario inválida';END IF;
 FOR f IN SELECT value FROM jsonb_array_elements(def->'fields') LOOP
 IF f->>'key' IS NULL OR f->>'key' !~ '^[a-z][a-z0-9_]{0,39}$' OR f->>'key'=ANY(keys) OR length(coalesce(f->>'label','')) NOT BETWEEN 1 AND 120 OR f->>'kind' IS NULL OR f->>'kind' NOT IN('text','number','checkbox','select','signature') OR jsonb_typeof(f->'required_for') IS DISTINCT FROM 'array' OR EXISTS(SELECT 1 FROM jsonb_array_elements_text(f->'required_for')x WHERE x IS NULL OR x NOT IN('complete','partial','not_done')) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Campo de formulario inválido';END IF;
 IF f->>'kind'='select' AND(jsonb_typeof(f->'options') IS DISTINCT FROM 'array' OR jsonb_array_length(f->'options') NOT BETWEEN 1 AND 30 OR EXISTS(SELECT 1 FROM jsonb_array_elements(f->'options')x WHERE jsonb_typeof(x)<>'string' OR length(x#>>'{}') NOT BETWEEN 1 AND 120)) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Opciones inválidas';END IF;keys:=keys||ARRAY[f->>'key'];
 END LOOP;
 keys:='{}';FOR line IN SELECT value FROM jsonb_array_elements(def->'lines') LOOP
 IF line->>'kind' IS NULL OR line->>'kind' NOT IN('product','material') OR length(coalesce(line->>'reference','')) NOT BETWEEN 1 AND 64 OR ((line->>'kind')||':'||(line->>'reference'))=ANY(keys) OR length(coalesce(line->>'label','')) NOT BETWEEN 1 AND 120 OR length(coalesce(line->>'unit','')) NOT BETWEEN 1 AND 32 OR jsonb_typeof(line->'planned') IS DISTINCT FROM 'number' OR (line->>'planned')::numeric NOT BETWEEN 0 AND 1000000000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Línea prevista inválida';END IF;keys:=keys||ARRAY[(line->>'kind')||':'||(line->>'reference')];END LOOP;
END;$f$;
COMMIT;
