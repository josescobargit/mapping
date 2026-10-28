-- M02 local: cadenas, PDV, responsabilidades explícitas y solicitudes.
-- No incluye marcas/productos ni entidades de visitas/rutas/reportes.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='60s';
GRANT mapeo_authz,mapeo_audit_writer TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE FUNCTION private.m02_norm(value text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path='' AS $fn$
 SELECT lower(regexp_replace(btrim(coalesce(value,'')),'[[:space:]]+',' ','g'));
$fn$;
CREATE FUNCTION private.m02_valid_payload(data jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $fn$
BEGIN
 IF jsonb_typeof(data) IS DISTINCT FROM 'object' OR data-ARRAY['name','address','business_reference','latitude','longitude'] <> '{}'::jsonb
  OR jsonb_typeof(data->'name') IS DISTINCT FROM 'string' OR length(btrim(data->>'name')) NOT BETWEEN 1 AND 160
  OR jsonb_typeof(data->'address') IS DISTINCT FROM 'string' OR length(btrim(data->>'address')) NOT BETWEEN 1 AND 500 THEN RETURN false; END IF;
 IF data->>'business_reference' IS NOT NULL AND (jsonb_typeof(data->'business_reference')<>'string' OR length(data->>'business_reference')>64) THEN RETURN false; END IF;
 IF (data->>'latitude' IS NULL) <> (data->>'longitude' IS NULL) THEN RETURN false; END IF;
 IF data->>'latitude' IS NOT NULL THEN
  IF jsonb_typeof(data->'latitude')<>'number' OR jsonb_typeof(data->'longitude')<>'number' THEN RETURN false; END IF;
  IF NOT ((data->>'latitude')::double precision BETWEEN -90 AND 90 AND (data->>'longitude')::double precision BETWEEN -180 AND 180) THEN RETURN false; END IF;
 END IF;
 RETURN true;
END;
$fn$;
CREATE FUNCTION private.m02_payload(data jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $fn$
BEGIN
 IF NOT private.m02_valid_payload(data) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Nombre, dirección o coordenadas inválidos'; END IF;
 RETURN jsonb_build_object('name',btrim(data->>'name'),'address',btrim(data->>'address'),'business_reference',nullif(btrim(data->>'business_reference'),''),
  'latitude',(data->>'latitude')::double precision,'longitude',(data->>'longitude')::double precision);
END;
$fn$;
CREATE TABLE public.chains (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL CHECK(length(btrim(name)) BETWEEN 1 AND 160),
 normalized_name text GENERATED ALWAYS AS(private.m02_norm(name)) STORED UNIQUE,
 active boolean NOT NULL DEFAULT true, row_version bigint NOT NULL DEFAULT 1 CHECK(row_version>0),
 created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT, creation_key uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT statement_timestamp(),updated_at timestamptz NOT NULL DEFAULT statement_timestamp(), UNIQUE(created_by,creation_key)
);
CREATE TABLE public.stores (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE DEFAULT ('PDV-'||upper(replace(gen_random_uuid()::text,'-',''))),
 zone_id uuid NOT NULL REFERENCES public.zones(id) ON DELETE RESTRICT,chain_id uuid REFERENCES public.chains(id) ON DELETE RESTRICT,
 name text NOT NULL CHECK(length(btrim(name)) BETWEEN 1 AND 160),address text NOT NULL CHECK(length(btrim(address)) BETWEEN 1 AND 500),
 normalized_name text GENERATED ALWAYS AS(private.m02_norm(name)) STORED,normalized_address text GENERATED ALWAYS AS(private.m02_norm(address)) STORED,
 business_reference text CHECK(length(business_reference) BETWEEN 1 AND 64),latitude double precision,longitude double precision,
 active boolean NOT NULL DEFAULT true,row_version bigint NOT NULL DEFAULT 1 CHECK(row_version>0),
 created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,creation_key uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT statement_timestamp(),updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),UNIQUE(created_by,creation_key),
 CHECK((latitude IS NULL AND longitude IS NULL) OR (latitude IS NOT NULL AND longitude IS NOT NULL AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180))
);
CREATE INDEX stores_zone_active_idx ON public.stores(zone_id,active);
CREATE INDEX stores_chain_idx ON public.stores(chain_id);
CREATE INDEX stores_name_address_idx ON public.stores(zone_id,normalized_name,normalized_address);
CREATE TABLE private.supervisor_stores (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),supervisor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
 store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE RESTRICT,reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 250),
 granted_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
 assigned_at timestamptz NOT NULL DEFAULT statement_timestamp(),revoked_at timestamptz,CHECK(revoked_at IS NULL OR revoked_at>=assigned_at)
);
CREATE UNIQUE INDEX supervisor_stores_current_idx ON private.supervisor_stores(supervisor_id,store_id) WHERE revoked_at IS NULL;
CREATE INDEX supervisor_stores_store_idx ON private.supervisor_stores(store_id,assigned_at DESC);
CREATE INDEX supervisor_stores_granted_by_idx ON private.supervisor_stores(granted_by);
CREATE TABLE private.store_access_grants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
 store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE RESTRICT,reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 250),
 granted_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
 assigned_at timestamptz NOT NULL DEFAULT statement_timestamp(),expires_at timestamptz,revoked_at timestamptz,
 CHECK(expires_at IS NULL OR expires_at>assigned_at),CHECK(revoked_at IS NULL OR revoked_at>=assigned_at)
);
CREATE UNIQUE INDEX store_grants_current_idx ON private.store_access_grants(user_id,store_id) WHERE revoked_at IS NULL;
CREATE INDEX store_grants_store_idx ON private.store_access_grants(store_id,assigned_at DESC);
CREATE INDEX store_grants_granted_by_idx ON private.store_access_grants(granted_by);
CREATE TABLE public.store_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),requested_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
 zone_id uuid NOT NULL REFERENCES public.zones(id) ON DELETE RESTRICT,chain_id uuid REFERENCES public.chains(id) ON DELETE RESTRICT,
 proposed_fields jsonb NOT NULL CHECK(private.m02_valid_payload(proposed_fields)),status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
 reviewed_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,reviewed_at timestamptz,reason text,store_id uuid REFERENCES public.stores(id) ON DELETE RESTRICT,
 idempotency_key uuid NOT NULL,decision_key uuid,decision_payload jsonb,created_at timestamptz NOT NULL DEFAULT statement_timestamp(),
 UNIQUE(requested_by,idempotency_key),CHECK(reviewed_by IS NULL OR reviewed_by<>requested_by),
 CHECK((status='pending' AND reviewed_by IS NULL AND reviewed_at IS NULL AND reason IS NULL AND store_id IS NULL AND decision_key IS NULL AND decision_payload IS NULL)
  OR (status<>'pending' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND length(btrim(reason)) BETWEEN 1 AND 250 AND decision_key IS NOT NULL AND decision_payload IS NOT NULL AND ((status='approved' AND store_id IS NOT NULL) OR(status='rejected' AND store_id IS NULL))))
);
CREATE INDEX store_requests_zone_status_idx ON public.store_requests(zone_id,status,created_at DESC);
CREATE INDEX store_requests_author_idx ON public.store_requests(requested_by,created_at DESC);
CREATE INDEX store_requests_chain_idx ON public.store_requests(chain_id);
CREATE INDEX store_requests_store_idx ON public.store_requests(store_id);
CREATE INDEX store_requests_reviewer_idx ON public.store_requests(reviewed_by);

ALTER TABLE private.audit_events DROP CONSTRAINT audit_events_entity_name_check;
ALTER TABLE private.audit_events ADD CONSTRAINT audit_events_entity_name_check CHECK(entity_name IN ('profiles','roles','user_access','cities','zones','user_zones','supervisor_workers','chains','stores','supervisor_stores','store_access_grants','store_requests'));
CREATE FUNCTION private.m02_version() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $fn$
BEGIN
 IF (NEW.id,NEW.created_by,NEW.creation_key,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.created_by,OLD.creation_key,OLD.created_at) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Identidad histórica inmutable'; END IF;
 IF TG_TABLE_NAME='stores' THEN IF NEW.code IS DISTINCT FROM OLD.code THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Código inmutable'; END IF; END IF;
 NEW.row_version:=OLD.row_version+1;NEW.updated_at:=statement_timestamp();RETURN NEW;
END;
$fn$;
CREATE TRIGGER stores_version BEFORE UPDATE ON public.stores FOR EACH ROW EXECUTE FUNCTION private.m02_version();
CREATE TRIGGER chains_version BEFORE UPDATE ON public.chains FOR EACH ROW EXECUTE FUNCTION private.m02_version();
CREATE TRIGGER stores_audit AFTER INSERT OR UPDATE OR DELETE ON public.stores FOR EACH ROW EXECUTE FUNCTION private.capture_m01_audit();
CREATE TRIGGER chains_audit AFTER INSERT OR UPDATE OR DELETE ON public.chains FOR EACH ROW EXECUTE FUNCTION private.capture_m01_audit();
CREATE TRIGGER requests_audit AFTER INSERT OR UPDATE OR DELETE ON public.store_requests FOR EACH ROW EXECUTE FUNCTION private.capture_m01_audit();
CREATE TRIGGER supervisor_stores_audit AFTER INSERT OR UPDATE OR DELETE ON private.supervisor_stores FOR EACH ROW EXECUTE FUNCTION private.capture_m01_audit();
CREATE TRIGGER grants_audit AFTER INSERT OR UPDATE OR DELETE ON private.store_access_grants FOR EACH ROW EXECUTE FUNCTION private.capture_m01_audit();

CREATE ROLE mapeo_catalog_writer NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT mapeo_catalog_writer TO postgres WITH INHERIT TRUE,SET TRUE;
GRANT USAGE ON SCHEMA public,private TO mapeo_catalog_writer;
GRANT SELECT ON private.user_access,private.user_zones,public.profiles,public.zones,public.cities,private.audit_events TO mapeo_catalog_writer;
CREATE POLICY m02_access_read ON private.user_access FOR SELECT TO mapeo_catalog_writer USING(true);
CREATE POLICY m02_zones_read ON private.user_zones FOR SELECT TO mapeo_catalog_writer USING(true);
CREATE POLICY m02_profiles_read ON public.profiles FOR SELECT TO mapeo_catalog_writer USING(true);
CREATE POLICY m02_territory_read ON public.zones FOR SELECT TO mapeo_catalog_writer USING(true);
CREATE POLICY m02_cities_read ON public.cities FOR SELECT TO mapeo_catalog_writer USING(true);
CREATE POLICY m02_audit_read ON private.audit_events FOR SELECT TO mapeo_catalog_writer USING(true);
GRANT EXECUTE ON FUNCTION private.active_actor(),private.global_admin(),private.actor_uid(),private.jwt_claims(),private.zone_allowed(uuid) TO mapeo_catalog_writer;

DO $ddl$ DECLARE table_name text;BEGIN
 FOREACH table_name IN ARRAY ARRAY['public.chains','public.stores','public.store_requests','private.supervisor_stores','private.store_access_grants'] LOOP
  EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY',table_name);
  EXECUTE format('ALTER TABLE %s FORCE ROW LEVEL SECURITY',table_name);
  EXECUTE format('REVOKE ALL ON %s FROM PUBLIC,anon,authenticated,service_role',table_name);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE ON %s TO mapeo_catalog_writer',table_name);
  EXECUTE format('GRANT SELECT ON %s TO mapeo_authz',table_name);
  EXECUTE format('CREATE POLICY m02_writer ON %s FOR ALL TO mapeo_catalog_writer USING(true) WITH CHECK(true)',table_name);
  EXECUTE format('CREATE POLICY m02_reader ON %s FOR SELECT TO mapeo_authz USING(true)',table_name);
 END LOOP;
END;$ddl$;
CREATE FUNCTION private.m02_role() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fn$
 SELECT role_code FROM private.user_access WHERE user_id=private.actor_uid() AND private.active_actor();
$fn$;
CREATE FUNCTION private.m02_admin_zone(zone uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fn$
 SELECT private.active_actor() AND private.m02_role()='admin' AND (private.global_admin() OR private.zone_allowed(zone));
$fn$;
CREATE FUNCTION private.m02_can_read_store(store uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fn$
 SELECT private.active_actor() AND EXISTS(SELECT 1 FROM public.stores s WHERE s.id=store AND (
  private.m02_admin_zone(s.zone_id) OR (private.zone_allowed(s.zone_id) AND (
   (private.m02_role()='supervisor' AND EXISTS(SELECT 1 FROM private.supervisor_stores r WHERE r.store_id=s.id AND r.supervisor_id=private.actor_uid() AND r.revoked_at IS NULL)) OR
   (private.m02_role()='field' AND EXISTS(SELECT 1 FROM private.store_access_grants g WHERE g.store_id=s.id AND g.user_id=private.actor_uid() AND g.revoked_at IS NULL AND (g.expires_at IS NULL OR g.expires_at>statement_timestamp())))
  ))));
$fn$;
GRANT CREATE ON SCHEMA private TO mapeo_authz;
ALTER FUNCTION private.m02_role() OWNER TO mapeo_authz;
ALTER FUNCTION private.m02_admin_zone(uuid) OWNER TO mapeo_authz;
ALTER FUNCTION private.m02_can_read_store(uuid) OWNER TO mapeo_authz;
REVOKE CREATE ON SCHEMA private FROM mapeo_authz;
REVOKE ALL ON FUNCTION private.m02_role(),private.m02_admin_zone(uuid),private.m02_can_read_store(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.m02_role(),private.m02_admin_zone(uuid),private.m02_can_read_store(uuid) TO authenticated,mapeo_catalog_writer;
GRANT SELECT ON public.chains,public.stores,public.store_requests TO authenticated;
CREATE POLICY stores_read ON public.stores FOR SELECT TO authenticated USING(private.m02_can_read_store(id));
CREATE POLICY chains_read ON public.chains FOR SELECT TO authenticated USING(private.active_actor() AND (active OR private.m02_role()='admin' OR EXISTS(SELECT 1 FROM public.stores s WHERE s.chain_id=chains.id)));
CREATE POLICY requests_read ON public.store_requests FOR SELECT TO authenticated USING(private.active_actor() AND (private.m02_admin_zone(zone_id) OR (requested_by=private.actor_uid() AND private.zone_allowed(zone_id))));

CREATE FUNCTION private.m02_context(reason text,mode text) RETURNS void LANGUAGE plpgsql SET search_path='' AS $fn$
BEGIN
 IF NOT private.active_actor() OR (mode='admin' AND private.m02_role()<>'admin') OR (mode='global' AND NOT private.global_admin()) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operación no autorizada'; END IF;
 PERFORM pg_advisory_xact_lock(741923,1);PERFORM pg_advisory_xact_lock(741923,2);
 IF NOT private.active_actor() OR (mode='admin' AND private.m02_role()<>'admin') OR (mode='global' AND NOT private.global_admin()) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operación no autorizada'; END IF;
 IF reason IS NULL OR length(btrim(reason)) NOT BETWEEN 1 AND 250 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Indica un motivo de 1 a 250 caracteres'; END IF;
 PERFORM set_config('app.audit_reason',btrim(reason),true);
END;
$fn$;
CREATE FUNCTION private.m02_duplicate(zone uuid,data jsonb,excluding uuid) RETURNS boolean LANGUAGE sql STABLE SET search_path='' AS $fn$
 SELECT EXISTS(SELECT 1 FROM public.stores s WHERE s.zone_id=zone AND s.id IS DISTINCT FROM excluding AND (
  (s.normalized_name=private.m02_norm(data->>'name') AND s.normalized_address=private.m02_norm(data->>'address')) OR
  (nullif(private.m02_norm(data->>'business_reference'),'') IS NOT NULL AND private.m02_norm(s.business_reference)=private.m02_norm(data->>'business_reference') AND s.normalized_address=private.m02_norm(data->>'address')) OR
  (s.latitude=(data->>'latitude')::double precision AND s.longitude=(data->>'longitude')::double precision AND s.normalized_name=private.m02_norm(data->>'name'))
 ));
$fn$;
CREATE FUNCTION public.m02_save_chain(target uuid,chain_name text,enabled boolean,expected_version bigint,operation_key uuid,reason text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE existing public.chains;result uuid;
BEGIN
 PERFORM private.m02_context(reason,'global');
 IF chain_name IS NULL OR length(btrim(chain_name)) NOT BETWEEN 1 AND 160 OR enabled IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Nombre o estado de cadena inválido'; END IF;
 IF target IS NULL THEN
  IF operation_key IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Falta identificador de operación';END IF;
  SELECT * INTO existing FROM public.chains WHERE created_by=private.actor_uid() AND creation_key=operation_key;
  IF FOUND THEN
   IF existing.name<>btrim(chain_name) OR existing.active<>enabled THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='La operación ya se usó con otros datos';END IF;RETURN existing.id;
  END IF;
  INSERT INTO public.chains(name,active,created_by,creation_key) VALUES(btrim(chain_name),enabled,private.actor_uid(),operation_key) RETURNING id INTO result;
 ELSE
  SELECT * INTO existing FROM public.chains WHERE id=target FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Cadena no disponible'; END IF;
  IF expected_version IS DISTINCT FROM existing.row_version THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='La cadena cambió; vuelve a cargar'; END IF;
  UPDATE public.chains SET name=btrim(chain_name),active=enabled WHERE id=target;result:=target;
 END IF;RETURN result;
END;$fn$;
CREATE FUNCTION public.m02_save_store(target uuid,zone uuid,chain uuid,data jsonb,enabled boolean,expected_version bigint,operation_key uuid,reason text,duplicate_reason text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE existing public.stores;payload jsonb;result uuid;
BEGIN
 PERFORM private.m02_context(reason,'admin');payload:=private.m02_payload(data);
 IF enabled IS NULL OR NOT private.m02_admin_zone(zone) OR NOT EXISTS(SELECT 1 FROM public.zones z JOIN public.cities c ON c.id=z.city_id WHERE z.id=zone AND z.active AND c.active) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Zona no autorizada o inactiva'; END IF;
 IF target IS NOT NULL THEN
  SELECT * INTO existing FROM public.stores WHERE id=target FOR UPDATE;
  IF NOT FOUND OR NOT private.m02_admin_zone(existing.zone_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PDV no disponible'; END IF;
  IF existing.row_version IS DISTINCT FROM expected_version THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='El PDV cambió; vuelve a cargar';END IF;
  IF zone<>existing.zone_id AND (EXISTS(SELECT 1 FROM private.supervisor_stores WHERE store_id=target AND revoked_at IS NULL) OR EXISTS(SELECT 1 FROM private.store_access_grants WHERE store_id=target AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at>statement_timestamp()))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Revoca las responsabilidades vigentes antes de cambiar zona'; END IF;
 ELSE
  IF operation_key IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Falta identificador de operación';END IF;
  SELECT * INTO existing FROM public.stores WHERE created_by=private.actor_uid() AND creation_key=operation_key;
  IF FOUND THEN
   IF existing.zone_id IS DISTINCT FROM zone OR existing.chain_id IS DISTINCT FROM chain OR existing.active<>enabled OR private.m02_payload(to_jsonb(existing)-ARRAY['id','code','zone_id','chain_id','normalized_name','normalized_address','active','row_version','created_by','creation_key','created_at','updated_at'])<>payload THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='La operación ya se usó con otros datos'; END IF;RETURN existing.id;
  END IF;
 END IF;
 IF chain IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.chains WHERE id=chain AND (active OR id=existing.chain_id)) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Selecciona una cadena activa';END IF;
 IF private.m02_duplicate(zone,payload,target) THEN
  IF duplicate_reason IS NULL OR length(btrim(duplicate_reason)) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='Posible duplicado: vincula el existente o justifica que es distinto';END IF;
  PERFORM set_config('app.audit_reason',btrim(reason)||' · Coincidencia revisada: '||btrim(duplicate_reason),true);
 END IF;
 IF target IS NULL THEN
  INSERT INTO public.stores(zone_id,chain_id,name,address,business_reference,latitude,longitude,active,created_by,creation_key)
  VALUES(zone,chain,payload->>'name',payload->>'address',payload->>'business_reference',(payload->>'latitude')::double precision,(payload->>'longitude')::double precision,enabled,private.actor_uid(),operation_key) RETURNING id INTO result;
 ELSE
  UPDATE public.stores SET zone_id=zone,chain_id=chain,name=payload->>'name',address=payload->>'address',business_reference=payload->>'business_reference',latitude=(payload->>'latitude')::double precision,longitude=(payload->>'longitude')::double precision,active=enabled WHERE id=target;result:=target;
 END IF;RETURN result;
END;$fn$;
CREATE FUNCTION public.m02_request_store(zone uuid,chain uuid,data jsonb,operation_key uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE payload jsonb;existing public.store_requests;result uuid;
BEGIN
 PERFORM private.m02_context('Solicitud de nuevo PDV','active');payload:=private.m02_payload(data);
 IF NOT private.zone_allowed(zone) OR operation_key IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Zona no autorizada';END IF;
 IF chain IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.chains WHERE id=chain AND active) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Cadena no disponible';END IF;
 SELECT * INTO existing FROM public.store_requests WHERE requested_by=private.actor_uid() AND idempotency_key=operation_key;
 IF FOUND THEN
  IF existing.zone_id IS DISTINCT FROM zone OR existing.chain_id IS DISTINCT FROM chain OR existing.proposed_fields<>payload THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='La operación ya se usó con otros datos';END IF;RETURN existing.id;
 END IF;
 INSERT INTO public.store_requests(requested_by,zone_id,chain_id,proposed_fields,idempotency_key) VALUES(private.actor_uid(),zone,chain,payload,operation_key) RETURNING id INTO result;RETURN result;
END;$fn$;
CREATE FUNCTION public.m02_decide_request(request uuid,decision text,reason text,existing_store uuid,operation_key uuid,duplicate_reason text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE item public.store_requests;result uuid;decision_data jsonb;
BEGIN
 PERFORM private.m02_context(reason,'admin');
 SELECT * INTO item FROM public.store_requests WHERE id=request FOR UPDATE;
 IF NOT FOUND OR NOT private.m02_admin_zone(item.zone_id) OR item.requested_by=private.actor_uid() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solicitud no autorizada para decisión';END IF;
 IF decision NOT IN ('approved','rejected') OR decision IS NULL OR operation_key IS NULL OR (decision='rejected' AND existing_store IS NOT NULL) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Decisión inválida';END IF;
 decision_data:=jsonb_build_object('decision',decision,'reason',btrim(reason),'existing_store',existing_store,'duplicate_reason',duplicate_reason);
 IF item.status<>'pending' THEN
  IF item.decision_key=operation_key AND item.decision_payload=decision_data THEN RETURN item.store_id;END IF;
  RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='La solicitud ya fue resuelta';
 END IF;
 IF decision='approved' THEN
  IF NOT EXISTS(SELECT 1 FROM public.zones z JOIN public.cities c ON c.id=z.city_id WHERE z.id=item.zone_id AND z.active AND c.active) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Zona de solicitud inactiva';END IF;
  IF existing_store IS NOT NULL THEN
   IF NOT EXISTS(SELECT 1 FROM public.stores WHERE id=existing_store AND zone_id=item.zone_id AND active) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PDV existente no disponible en esa zona';END IF;result:=existing_store;
  ELSE
   result:=public.m02_save_store(NULL,item.zone_id,item.chain_id,item.proposed_fields,true,NULL,item.id,reason,duplicate_reason);
  END IF;
 END IF;
 UPDATE public.store_requests SET status=decision,reviewed_by=private.actor_uid(),reviewed_at=statement_timestamp(),reason=btrim(m02_decide_request.reason),store_id=result,decision_key=operation_key,decision_payload=decision_data WHERE id=request;
 RETURN result;
END;$fn$;
CREATE FUNCTION public.m02_set_store_access(store uuid,target_user uuid,kind text,enabled boolean,reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE item public.stores;
BEGIN
 PERFORM private.m02_context(reason,'global');SELECT * INTO item FROM public.stores WHERE id=store FOR UPDATE;
 IF NOT FOUND OR kind IS NULL OR kind NOT IN ('supervisor','field') OR enabled IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Responsabilidad inválida'; END IF;
 IF enabled AND (NOT item.active OR NOT EXISTS(SELECT 1 FROM private.user_access a JOIN private.user_zones u ON u.user_id=a.user_id WHERE a.user_id=target_user AND a.active AND a.role_code=kind AND u.zone_id=item.zone_id) OR NOT private.zone_allowed(item.zone_id)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Usuario o territorio incompatible';END IF;
 IF kind='supervisor' THEN
  IF enabled THEN INSERT INTO private.supervisor_stores(supervisor_id,store_id,granted_by,reason) VALUES(target_user,store,private.actor_uid(),btrim(reason)) ON CONFLICT(supervisor_id,store_id) WHERE revoked_at IS NULL DO NOTHING;
  ELSE UPDATE private.supervisor_stores SET revoked_at=statement_timestamp() WHERE supervisor_id=target_user AND store_id=store AND revoked_at IS NULL;END IF;
 ELSE
  IF enabled THEN
   UPDATE private.store_access_grants SET revoked_at=statement_timestamp() WHERE user_id=target_user AND store_id=store AND revoked_at IS NULL AND expires_at<=statement_timestamp();
   INSERT INTO private.store_access_grants(user_id,store_id,granted_by,reason) VALUES(target_user,store,private.actor_uid(),btrim(reason)) ON CONFLICT(user_id,store_id) WHERE revoked_at IS NULL DO NOTHING;
  ELSE UPDATE private.store_access_grants SET revoked_at=statement_timestamp() WHERE user_id=target_user AND store_id=store AND revoked_at IS NULL;END IF;
 END IF;
END;$fn$;
CREATE FUNCTION public.m02_store_candidates(zone uuid,data jsonb,excluding uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE payload jsonb;result jsonb;
BEGIN
 IF NOT private.active_actor() OR NOT private.zone_allowed(zone) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Zona no autorizada';END IF;
 payload:=private.m02_payload(data);
 SELECT coalesce(jsonb_agg(to_jsonb(c)),'[]'::jsonb) INTO result FROM (
  SELECT id,code,name,address,active,latitude,longitude FROM public.stores s WHERE s.zone_id=zone AND s.id IS DISTINCT FROM excluding AND private.m02_can_read_store(s.id) AND (
   (length(private.m02_norm(payload->>'name'))>=3 AND s.normalized_name LIKE '%'||private.m02_norm(payload->>'name')||'%') OR s.normalized_address=private.m02_norm(payload->>'address') OR
   (nullif(private.m02_norm(payload->>'business_reference'),'') IS NOT NULL AND private.m02_norm(s.business_reference)=private.m02_norm(payload->>'business_reference')) OR
   (s.latitude=(payload->>'latitude')::double precision AND s.longitude=(payload->>'longitude')::double precision)
  ) ORDER BY s.name,s.id LIMIT 10
 ) c;RETURN result;
END;$fn$;
CREATE FUNCTION public.m02_assignment_candidates(zone uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE result jsonb;
BEGIN
 IF NOT private.global_admin() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operación no autorizada';END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(c)),'[]'::jsonb) INTO result FROM (SELECT p.id,p.full_name,a.role_code FROM public.profiles p JOIN private.user_access a ON a.user_id=p.id JOIN private.user_zones z ON z.user_id=p.id WHERE z.zone_id=zone AND a.active AND a.role_code IN ('supervisor','field') ORDER BY p.full_name,p.id) c;RETURN result;
END;$fn$;
CREATE FUNCTION public.m02_store_access_info(store uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE result jsonb;
BEGIN
 IF NOT private.global_admin() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Operación no autorizada';END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) INTO result FROM (
  SELECT r.id,r.supervisor_id AS user_id,p.full_name,'supervisor' AS kind,r.assigned_at,r.revoked_at,r.reason FROM private.supervisor_stores r JOIN public.profiles p ON p.id=r.supervisor_id WHERE r.store_id=store
  UNION ALL SELECT g.id,g.user_id,p.full_name,'field',g.assigned_at,g.revoked_at,g.reason FROM private.store_access_grants g JOIN public.profiles p ON p.id=g.user_id WHERE g.store_id=store
 ) x;RETURN result;
END;$fn$;
CREATE FUNCTION public.m02_store_history(store uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $fn$
DECLARE result jsonb;zone uuid;
BEGIN
 IF NOT private.m02_can_read_store(store) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PDV no disponible';END IF;
 SELECT zone_id INTO zone FROM public.stores WHERE id=store;
 SELECT coalesce(jsonb_agg(x.item),'[]'::jsonb) INTO result FROM (
  SELECT CASE WHEN private.m02_admin_zone(zone) THEN jsonb_build_object('at',occurred_at,'action',action,'reason',reason,'changes',changes-'created_by') ELSE jsonb_build_object('at',occurred_at,'action',action) END AS item
  FROM private.audit_events WHERE entity_name='stores' AND entity_id=store::text ORDER BY occurred_at DESC,id DESC LIMIT 50
 ) x;RETURN result;
END;$fn$;
CREATE FUNCTION public.m02_list_stores(search_text text,zone_filter uuid,chain_filter uuid,independent boolean,status_filter text,page integer) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path='' AS $fn$
DECLARE rows jsonb;total bigint;
BEGIN
 IF page IS NULL OR page<0 OR page>100000 OR length(coalesce(search_text,''))>160 OR status_filter IS NULL OR status_filter NOT IN ('all','active','inactive') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Filtro inválido';END IF;
 SELECT count(*) INTO total FROM public.stores s WHERE (zone_filter IS NULL OR s.zone_id=zone_filter) AND (chain_filter IS NULL OR s.chain_id=chain_filter) AND (NOT coalesce(independent,false) OR s.chain_id IS NULL)
  AND(status_filter='all' OR s.active=(status_filter='active')) AND (s.normalized_name LIKE '%'||private.m02_norm(search_text)||'%' OR s.normalized_address LIKE '%'||private.m02_norm(search_text)||'%' OR s.code ILIKE '%'||coalesce(search_text,'')||'%' OR coalesce(s.business_reference,'') ILIKE '%'||coalesce(search_text,'')||'%');
 SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) INTO rows FROM (SELECT s.* FROM public.stores s WHERE (zone_filter IS NULL OR s.zone_id=zone_filter) AND(chain_filter IS NULL OR s.chain_id=chain_filter) AND(NOT coalesce(independent,false) OR s.chain_id IS NULL)
  AND(status_filter='all' OR s.active=(status_filter='active')) AND(s.normalized_name LIKE '%'||private.m02_norm(search_text)||'%' OR s.normalized_address LIKE '%'||private.m02_norm(search_text)||'%' OR s.code ILIKE '%'||coalesce(search_text,'')||'%' OR coalesce(s.business_reference,'') ILIKE '%'||coalesce(search_text,'')||'%') ORDER BY s.normalized_name,s.id LIMIT 25 OFFSET page*25) x;
 RETURN jsonb_build_object('rows',rows,'total',total);
END;$fn$;

-- DDL sólo sobre funciones de este lote; ninguna RPC usa SQL dinámico.
GRANT CREATE ON SCHEMA private,public TO mapeo_catalog_writer;
DO $acl$ DECLARE f record;BEGIN
 FOR f IN SELECT p.oid::regprocedure AS signature,n.nspname,p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE (n.nspname='public' AND p.proname LIKE 'm02_%') OR(n.nspname='private' AND p.proname IN ('m02_context','m02_duplicate','m02_payload','m02_valid_payload','m02_norm','m02_version')) LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',f.signature);
  IF f.nspname='public' AND f.proname<>'m02_list_stores' THEN EXECUTE format('ALTER FUNCTION %s OWNER TO mapeo_catalog_writer',f.signature);END IF;
  EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO mapeo_catalog_writer',f.signature);
  IF f.nspname='public' OR f.proname='m02_norm' THEN EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated',f.signature);END IF;
 END LOOP;
END;$acl$;
GRANT EXECUTE ON FUNCTION private.m02_norm(text) TO mapeo_authz;
REVOKE CREATE ON SCHEMA private,public FROM mapeo_catalog_writer;
GRANT mapeo_authz,mapeo_catalog_writer,mapeo_audit_writer TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
