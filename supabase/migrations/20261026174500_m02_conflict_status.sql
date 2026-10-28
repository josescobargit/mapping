-- Conflictos funcionales: PT409 evita reintentos de serialización en PostgREST.
BEGIN;
SET LOCAL lock_timeout='5s';
GRANT mapeo_catalog_writer TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE OR REPLACE FUNCTION public.m02_save_chain(target uuid,chain_name text,enabled boolean,expected_version bigint,operation_key uuid,reason text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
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
  IF expected_version IS DISTINCT FROM existing.row_version THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La cadena cambió; vuelve a cargar'; END IF;
  UPDATE public.chains SET name=btrim(chain_name),active=enabled WHERE id=target;result:=target;
 END IF;RETURN result;
END;$fn$;

CREATE OR REPLACE FUNCTION public.m02_save_store(target uuid,zone uuid,chain uuid,data jsonb,enabled boolean,expected_version bigint,operation_key uuid,reason text,duplicate_reason text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE existing public.stores;payload jsonb;result uuid;
BEGIN
 PERFORM private.m02_context(reason,'admin');payload:=private.m02_payload(data);
 IF enabled IS NULL OR NOT private.m02_admin_zone(zone) OR NOT EXISTS(SELECT 1 FROM public.zones z JOIN public.cities c ON c.id=z.city_id WHERE z.id=zone AND z.active AND c.active) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Zona no autorizada o inactiva'; END IF;
 IF target IS NOT NULL THEN
  SELECT * INTO existing FROM public.stores WHERE id=target FOR UPDATE;
  IF NOT FOUND OR NOT private.m02_admin_zone(existing.zone_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PDV no disponible'; END IF;
  IF existing.row_version IS DISTINCT FROM expected_version THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='El PDV cambió; vuelve a cargar';END IF;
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

CREATE OR REPLACE FUNCTION public.m02_decide_request(request uuid,decision text,reason text,existing_store uuid,operation_key uuid,duplicate_reason text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE item public.store_requests;result uuid;decision_data jsonb;
BEGIN
 PERFORM private.m02_context(reason,'admin');
 SELECT * INTO item FROM public.store_requests WHERE id=request FOR UPDATE;
 IF NOT FOUND OR NOT private.m02_admin_zone(item.zone_id) OR item.requested_by=private.actor_uid() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solicitud no autorizada para decisión';END IF;
 IF decision NOT IN ('approved','rejected') OR decision IS NULL OR operation_key IS NULL OR (decision='rejected' AND existing_store IS NOT NULL) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Decisión inválida';END IF;
 decision_data:=jsonb_build_object('decision',decision,'reason',btrim(reason),'existing_store',existing_store,'duplicate_reason',duplicate_reason);
 IF item.status<>'pending' THEN
  IF item.decision_key=operation_key AND item.decision_payload=decision_data THEN RETURN item.store_id;END IF;
  RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La solicitud ya fue resuelta';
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
GRANT mapeo_catalog_writer TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
