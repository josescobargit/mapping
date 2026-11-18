-- Operational catalogue maintenance, additive to the verified commercial model.
BEGIN;
SET LOCAL lock_timeout='5s';
GRANT mapeo_commercial TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE TABLE public.commercial_flavors(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL CHECK(length(btrim(name)) BETWEEN 2 AND 160),active boolean NOT NULL DEFAULT true);
CREATE UNIQUE INDEX commercial_flavor_name ON public.commercial_flavors(lower(btrim(name)));
CREATE TABLE public.commercial_presentations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL CHECK(length(btrim(name)) BETWEEN 2 AND 160),active boolean NOT NULL DEFAULT true);
CREATE UNIQUE INDEX commercial_presentation_name ON public.commercial_presentations(lower(btrim(name)));
ALTER TABLE public.commercial_products ADD COLUMN flavor_id uuid REFERENCES public.commercial_flavors(id) ON DELETE RESTRICT,ADD COLUMN presentation_id uuid REFERENCES public.commercial_presentations(id) ON DELETE RESTRICT;
CREATE TABLE private.pilot_catalogue_imports(id uuid PRIMARY KEY,actor_id uuid NOT NULL REFERENCES public.profiles(id),kind text NOT NULL,payload_hash text NOT NULL,source text NOT NULL,row_count integer NOT NULL,at timestamptz NOT NULL DEFAULT statement_timestamp());
ALTER TABLE private.pilot_catalogue_imports ENABLE ROW LEVEL SECURITY;ALTER TABLE private.pilot_catalogue_imports FORCE ROW LEVEL SECURITY;
REVOKE ALL ON private.pilot_catalogue_imports FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON private.pilot_catalogue_imports TO mapeo_commercial;
CREATE POLICY pilot_import_internal ON private.pilot_catalogue_imports TO mapeo_commercial USING(true) WITH CHECK(true);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['commercial_flavors','commercial_presentations'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC,anon,authenticated,service_role',t);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE ON public.%I TO mapeo_commercial',t);
  EXECUTE format('GRANT SELECT ON public.%I TO authenticated',t);
  EXECUTE format('CREATE POLICY pilot_catalogue_internal ON public.%I TO mapeo_commercial USING(true) WITH CHECK(true)',t);
  EXECUTE format('CREATE POLICY pilot_catalogue_read ON public.%I FOR SELECT TO authenticated USING(private.active_actor() AND (active OR private.c20_office()))',t);
  EXECUTE format('CREATE TRIGGER pilot_catalogue_audit AFTER INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.c20_audit()',t);
 END LOOP;
END; $$;
CREATE FUNCTION private.pilot_catalogue_table(kind text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE kind WHEN 'products' THEN 'commercial_products' WHEN 'flavors' THEN 'commercial_flavors' WHEN 'presentations' THEN 'commercial_presentations' WHEN 'chains' THEN 'commercial_chains' WHEN 'activities' THEN 'commercial_activities' WHEN 'categories' THEN 'commercial_observation_categories' END;
$$;
CREATE FUNCTION private.pilot_catalogue_item(kind text,item jsonb) RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE allowed text[]:=ARRAY['id','name','active']; BEGIN
 IF private.pilot_catalogue_table(kind) IS NULL OR jsonb_typeof(item) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Tipo de catálogo inválido'; END IF;
 IF kind='products' THEN allowed:=allowed||ARRAY['flavor_id','presentation_id']; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_object_keys(item) k WHERE NOT k=ANY(allowed)) OR jsonb_typeof(item->'name') IS DISTINCT FROM 'string' OR length(btrim(item->>'name')) NOT BETWEEN 2 AND 160 OR jsonb_typeof(item->'active') IS DISTINCT FROM 'boolean' OR item->>'id' IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Fila inválida: id, nombre y activo son obligatorios'; END IF;
 PERFORM (item->>'id')::uuid;
 IF kind='products' THEN
  IF item->>'flavor_id' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.commercial_flavors WHERE id=(item->>'flavor_id')::uuid AND active) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Sabor no habilitado'; END IF;
  IF item->>'presentation_id' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.commercial_presentations WHERE id=(item->>'presentation_id')::uuid AND active) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Presentación no habilitada'; END IF;
 END IF;
END; $$;
CREATE FUNCTION public.pilot_catalogue_page(kind text,search text DEFAULT '',after_name text DEFAULT '',after_id uuid DEFAULT '00000000-0000-0000-0000-000000000000') RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t text:=private.pilot_catalogue_table(kind); result jsonb; BEGIN
 IF NOT private.active_actor() OR private.m02_role()<>'admin' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo administración'; END IF;
 IF t IS NULL OR length(search)>160 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Catálogo inválido'; END IF;
 EXECUTE format('SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY lower(q.name),q.id),''[]''::jsonb) FROM(SELECT * FROM public.%I WHERE (lower(name),id)>($1,$2) AND strpos(lower(name),lower($3))>0 ORDER BY lower(name),id LIMIT 40)q',t) INTO result USING after_name,after_id,search;
 RETURN result;
END; $$;
CREATE FUNCTION public.pilot_catalogue_save(kind text,item jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t text; flavor text:=''; presentation text:=''; target uuid; BEGIN
 IF NOT private.active_actor() OR private.m02_role()<>'admin' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo administración'; END IF;
 PERFORM private.pilot_catalogue_item(kind,item); t:=private.pilot_catalogue_table(kind);target:=(item->>'id')::uuid;
 IF kind='products' THEN
  SELECT name INTO flavor FROM public.commercial_flavors WHERE id=(item->>'flavor_id')::uuid;
  SELECT name INTO presentation FROM public.commercial_presentations WHERE id=(item->>'presentation_id')::uuid;
  INSERT INTO public.commercial_products(id,name,variant,presentation,active,flavor_id,presentation_id) VALUES(target,btrim(item->>'name'),coalesce(flavor,''),coalesce(presentation,''),(item->>'active')::boolean,(item->>'flavor_id')::uuid,(item->>'presentation_id')::uuid)
  ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,variant=EXCLUDED.variant,presentation=EXCLUDED.presentation,active=EXCLUDED.active,flavor_id=EXCLUDED.flavor_id,presentation_id=EXCLUDED.presentation_id;
 ELSE
  EXECUTE format('INSERT INTO public.%I(id,name,active) VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,active=EXCLUDED.active',t) USING target,btrim(item->>'name'),(item->>'active')::boolean;
 END IF;
 RETURN target;
END; $$;
CREATE FUNCTION public.pilot_catalogue_check(kind text,items jsonb) RETURNS integer LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE item jsonb; BEGIN
 IF NOT private.active_actor() OR private.m02_role()<>'admin' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo administración'; END IF;
 IF jsonb_typeof(items) IS DISTINCT FROM 'array' OR jsonb_array_length(items) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Importa entre 1 y 500 filas'; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(items) LOOP PERFORM private.pilot_catalogue_item(kind,item); END LOOP;
 IF (SELECT count(*)<>count(DISTINCT value->>'id') FROM jsonb_array_elements(items)) OR (SELECT count(*)<>count(DISTINCT (lower(btrim(value->>'name')),coalesce(value->>'flavor_id',''),coalesce(value->>'presentation_id',''))) FROM jsonb_array_elements(items)) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='El archivo contiene filas duplicadas'; END IF;
 RETURN jsonb_array_length(items);
END; $$;
CREATE FUNCTION public.pilot_catalogue_import(kind text,items jsonb,operation_id uuid,source text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE n integer; item jsonb; previous private.pilot_catalogue_imports; digest text:=encode(extensions.digest(jsonb_build_object('kind',kind,'items',items,'source',source)::text,'sha256'),'hex'); BEGIN
 n:=public.pilot_catalogue_check(kind,items);
 IF operation_id IS NULL OR length(btrim(source)) NOT BETWEEN 3 AND 200 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Registra la fuente aprobada'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(operation_id::text,302));
 SELECT * INTO previous FROM private.pilot_catalogue_imports WHERE id=operation_id;
 IF FOUND THEN
  IF previous.actor_id<>private.actor_uid() OR previous.payload_hash<>digest THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Clave de importación con otro contenido'; END IF;
  RETURN jsonb_build_object('rows',previous.row_count,'replayed',true);
 END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(items) LOOP PERFORM public.pilot_catalogue_save(kind,item); END LOOP;
 INSERT INTO private.pilot_catalogue_imports(id,actor_id,kind,payload_hash,source,row_count) VALUES(operation_id,private.actor_uid(),kind,digest,btrim(source),n);
 RETURN jsonb_build_object('rows',n,'replayed',false);
END; $$;
GRANT CREATE ON SCHEMA public,private TO mapeo_commercial;
DO $$ DECLARE f record; BEGIN
 FOR f IN SELECT p.oid::regprocedure AS signature,n.nspname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('public','private') AND p.proname LIKE 'pilot_catalogue_%' LOOP
  EXECUTE format('ALTER FUNCTION %s OWNER TO mapeo_commercial',f.signature);EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',f.signature);
  IF f.nspname='public' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated',f.signature); END IF;
 END LOOP;
END; $$;
REVOKE CREATE ON SCHEMA public,private FROM mapeo_commercial;
GRANT mapeo_commercial TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
