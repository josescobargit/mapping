-- Proyección explícita para idempotencia M02 al añadir configuración GPS al PDV.
BEGIN;
GRANT mapeo_catalog_writer TO postgres WITH INHERIT TRUE,SET TRUE;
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
   IF existing.zone_id IS DISTINCT FROM zone OR existing.chain_id IS DISTINCT FROM chain OR existing.active<>enabled OR jsonb_build_object('name',existing.name,'address',existing.address,'business_reference',existing.business_reference,'latitude',existing.latitude,'longitude',existing.longitude)<>payload THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='La operación ya se usó con otros datos'; END IF;RETURN existing.id;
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
GRANT mapeo_catalog_writer TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
