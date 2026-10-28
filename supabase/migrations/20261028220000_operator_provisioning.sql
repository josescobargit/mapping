-- Aprovisionamiento de prueba: sin cambiar sesiones ni RPC M01 existentes.
BEGIN;
SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='60s';
GRANT mapeo_identity_admin,mapeo_audit_writer TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE TABLE private.operator_operations(
 id uuid PRIMARY KEY,requested_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
 kind text NOT NULL CHECK(kind IN('create','code','city','zone','access','supervision','revoke-supervision','recover-global')),
 payload jsonb NOT NULL CHECK(jsonb_typeof(payload)='object'),reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 500),
 expected_user uuid, state text NOT NULL CHECK(state IN('pending','completed','cancelled')),
 result jsonb NOT NULL DEFAULT '{}'::jsonb,completed_by uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT statement_timestamp(),finished_at timestamptz,
 CHECK((kind='recover-global')=(requested_by IS NULL)),CHECK((state='pending')=(finished_at IS NULL))
);
CREATE INDEX operator_operations_actor_idx ON private.operator_operations(requested_by,created_at DESC);
ALTER TABLE private.operator_operations ENABLE ROW LEVEL SECURITY; ALTER TABLE private.operator_operations FORCE ROW LEVEL SECURITY;
REVOKE ALL ON private.operator_operations FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT,UPDATE ON private.operator_operations TO mapeo_identity_admin;
CREATE POLICY operator_manager ON private.operator_operations TO mapeo_identity_admin USING(true) WITH CHECK(true);
GRANT INSERT ON public.cities,public.zones TO mapeo_identity_admin;
GRANT UPDATE(full_name) ON public.profiles TO mapeo_identity_admin;
CREATE POLICY operator_city_insert ON public.cities FOR INSERT TO mapeo_identity_admin WITH CHECK(true);
CREATE POLICY operator_zone_insert ON public.zones FOR INSERT TO mapeo_identity_admin WITH CHECK(true);
CREATE POLICY operator_profile_label ON public.profiles FOR UPDATE TO mapeo_identity_admin USING(true) WITH CHECK(true);
-- Ampliar sólo el dominio existente de auditoría, sin quitar ninguna entidad.
DO $audit$ DECLARE definition text; BEGIN
 SELECT pg_get_constraintdef(oid) INTO definition FROM pg_constraint WHERE conrelid='private.audit_events'::regclass AND conname='audit_events_entity_name_check';
 IF definition IS NULL THEN RAISE EXCEPTION 'Falta constraint de auditoría'; END IF;
 ALTER TABLE private.audit_events DROP CONSTRAINT audit_events_entity_name_check;
 EXECUTE 'ALTER TABLE private.audit_events ADD CONSTRAINT audit_events_entity_name_check '||replace(definition,'''profiles''::text','''operator_operations''::text, ''profiles''::text');
END;$audit$;
CREATE TRIGGER operator_audit AFTER INSERT OR UPDATE ON private.operator_operations FOR EACH ROW EXECUTE FUNCTION private.capture_m01_audit();
CREATE FUNCTION private.operator_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $f$
BEGIN
 IF (NEW.id,NEW.requested_by,NEW.kind,NEW.payload,NEW.reason,NEW.expected_user,NEW.created_at) IS DISTINCT FROM (OLD.id,OLD.requested_by,OLD.kind,OLD.payload,OLD.reason,OLD.expected_user,OLD.created_at)
 OR OLD.state<>'pending' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='Operación administrativa inmutable'; END IF;
 RETURN NEW;
END;$f$;
REVOKE ALL ON FUNCTION private.operator_immutable() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER operator_immutable BEFORE UPDATE ON private.operator_operations FOR EACH ROW EXECUTE FUNCTION private.operator_immutable();
-- Frontera mínima de lectura Auth, como los helpers M01 existentes. Sin directorio público.
CREATE FUNCTION private.operator_auth_matches(target uuid,alias text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $f$
 SELECT EXISTS(SELECT 1 FROM auth.users WHERE id=target AND email=alias AND deleted_at IS NULL AND NOT is_anonymous);
$f$;
REVOKE ALL ON FUNCTION private.operator_auth_matches(uuid,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.operator_auth_matches(uuid,text) TO mapeo_identity_admin;

CREATE FUNCTION public.operator_apply(kind text,payload jsonb,operation_key uuid,reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE op private.operator_operations; target uuid; value jsonb:='{}'; prior uuid; BEGIN
 PERFORM private.require_global_admin(reason);
 IF operation_key IS NULL OR payload IS NULL OR jsonb_typeof(payload)<>'object' OR octet_length(payload::text)>8192 OR kind IS NULL OR kind NOT IN('create','code','city','zone','access','supervision','revoke-supervision') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Operación inválida'; END IF;
 SELECT * INTO op FROM private.operator_operations WHERE id=operation_key;
 IF FOUND THEN
  IF op.kind<>kind OR op.payload<>payload OR op.reason<>btrim(reason) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='UUID reutilizado con otro contenido'; END IF;
  IF kind='code' AND NOT EXISTS(SELECT 1 FROM private.user_access WHERE user_id=op.expected_user AND active AND role_code IS NOT NULL) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Identidad inactiva'; END IF;
  RETURN jsonb_build_object('id',op.id,'state',op.state,'user',op.expected_user,'result',op.result,'replayed',true);
 END IF;
 IF kind IN('create','code') THEN
  IF payload-(CASE WHEN kind='create' THEN ARRAY['alias'] ELSE ARRAY['alias','user'] END)<>'{}' OR coalesce(payload->>'alias','') !~ '^[a-z0-9][a-z0-9._+-]{0,79}@[a-z0-9.-]+\.(invalid|test)$' OR length(payload->>'alias')>180 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Sólo alias ficticios explícitos .invalid/.test'; END IF;
  IF kind='create' THEN target:=gen_random_uuid();
  ELSE target:=(payload->>'user')::uuid;
   IF NOT private.operator_auth_matches(target,payload->>'alias') OR NOT EXISTS(SELECT 1 FROM private.user_access WHERE user_id=target AND active AND role_code IS NOT NULL) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Identidad no habilitada para código'; END IF;
  END IF;
  INSERT INTO private.operator_operations(id,requested_by,kind,payload,reason,expected_user,state) VALUES(operation_key,private.actor_uid(),kind,payload,btrim(reason),target,'pending');
  RETURN jsonb_build_object('id',operation_key,'state','pending','user',target,'replayed',false);
 ELSIF kind='city' THEN
  IF payload-ARRAY['code','name']<>'{}' OR coalesce(payload->>'code','') !~ '^[A-Z0-9][A-Z0-9_-]{0,31}$' OR length(btrim(coalesce(payload->>'name',''))) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Ciudad inválida'; END IF;
  SELECT id INTO target FROM public.cities WHERE code=payload->>'code' AND name=btrim(payload->>'name') AND active;
  IF target IS NULL THEN INSERT INTO public.cities(code,name) VALUES(payload->>'code',btrim(payload->>'name')) RETURNING id INTO target; END IF;
 ELSIF kind='zone' THEN
  IF payload-ARRAY['city','code','name']<>'{}' OR coalesce(payload->>'code','') !~ '^[A-Z0-9][A-Z0-9_-]{0,31}$' OR length(btrim(coalesce(payload->>'name',''))) NOT BETWEEN 1 AND 120 OR NOT EXISTS(SELECT 1 FROM public.cities WHERE id=(payload->>'city')::uuid AND active) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Zona/ciudad inválida'; END IF;
  SELECT id INTO target FROM public.zones WHERE city_id=(payload->>'city')::uuid AND code=payload->>'code' AND name=btrim(payload->>'name') AND active;
  IF target IS NULL THEN INSERT INTO public.zones(city_id,code,name) VALUES((payload->>'city')::uuid,payload->>'code',btrim(payload->>'name')) RETURNING id INTO target; END IF;
 ELSIF kind='access' THEN
  IF payload-ARRAY['user','role','scope','active','zones','confirm_global']<>'{}' OR jsonb_typeof(payload->'zones') IS DISTINCT FROM 'array' OR jsonb_typeof(payload->'active') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Acceso inválido'; END IF;
  IF payload->>'role'='admin' AND payload->>'scope'='global' AND payload->'active'='true' AND payload->'confirm_global' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Promoción global requiere confirmación explícita'; END IF;
  target:=(payload->>'user')::uuid;
  PERFORM public.admin_set_user_access(target,payload->>'role',payload->>'scope',(payload->>'active')::boolean,ARRAY(SELECT jsonb_array_elements_text(payload->'zones'))::uuid[],reason);
 ELSIF kind='supervision' THEN
  IF payload-ARRAY['supervisor','worker']<>'{}' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Vínculo inválido'; END IF;
  target:=public.admin_assign_supervisor((payload->>'supervisor')::uuid,(payload->>'worker')::uuid,reason);
 ELSE
  IF payload-ARRAY['link']<>'{}' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Vínculo inválido'; END IF;
  target:=(payload->>'link')::uuid;
  PERFORM public.admin_revoke_supervision(target,reason);
 END IF;
 value:=jsonb_build_object('id',target);
 INSERT INTO private.operator_operations(id,requested_by,kind,payload,reason,state,result,completed_by,finished_at) VALUES(operation_key,private.actor_uid(),kind,payload,btrim(reason),'completed',value,private.actor_uid(),statement_timestamp());
 RETURN jsonb_build_object('id',operation_key,'state','completed','result',value,'replayed',false);
END;$f$;
CREATE FUNCTION public.operator_complete(operation_key uuid,reason text,cancel boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE op private.operator_operations; BEGIN
 PERFORM private.require_global_admin(reason); SELECT * INTO op FROM private.operator_operations WHERE id=operation_key;
 IF NOT FOUND OR op.kind NOT IN('create','code') OR cancel IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Operación no disponible'; END IF;
 IF op.state<>'pending' THEN RETURN jsonb_build_object('id',op.id,'state',op.state,'user',op.expected_user); END IF;
 IF NOT cancel THEN
  IF NOT private.operator_auth_matches(op.expected_user,op.payload->>'alias') THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='Auth no coincide; conservar operación pendiente'; END IF;
  IF op.kind='create' THEN
   IF NOT EXISTS(SELECT 1 FROM private.user_access WHERE user_id=op.expected_user AND NOT active AND role_code IS NULL) THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='Alta no es una identidad nueva inactiva'; END IF;
   UPDATE public.profiles SET full_name='Prueba '||split_part(op.payload->>'alias','@',1) WHERE id=op.expected_user;
  ELSIF NOT EXISTS(SELECT 1 FROM private.user_access WHERE user_id=op.expected_user AND active AND role_code IS NOT NULL) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Identidad desactivada; no entregar código'; END IF;
 END IF;
 UPDATE private.operator_operations SET state=CASE WHEN cancel THEN 'cancelled' ELSE 'completed' END,completed_by=private.actor_uid(),finished_at=statement_timestamp() WHERE id=op.id;
 RETURN jsonb_build_object('id',op.id,'state',CASE WHEN cancel THEN 'cancelled' ELSE 'completed' END,'user',op.expected_user);
END;$f$;
CREATE FUNCTION public.operator_status() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF NOT private.global_admin() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sólo global vigente'; END IF;
 RETURN jsonb_build_object(
 'users',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.user_id,'label',p.full_name,'role',a.role_code,'scope',a.scope_mode,'active',a.active,'zones',(SELECT coalesce(jsonb_agg(zone_id ORDER BY zone_id),'[]') FROM private.user_zones WHERE user_id=a.user_id)) ORDER BY a.user_id),'[]') FROM private.user_access a JOIN public.profiles p ON p.id=a.user_id),
 'cities',(SELECT coalesce(jsonb_agg(c ORDER BY code),'[]') FROM public.cities c),
 'zones',(SELECT coalesce(jsonb_agg(z ORDER BY city_id,code),'[]') FROM public.zones z),
 'supervision',(SELECT coalesce(jsonb_agg(s ORDER BY assigned_at),'[]') FROM private.supervisor_workers s),
 'operations',(SELECT coalesce(jsonb_agg(x ORDER BY created_at DESC),'[]') FROM(SELECT id,requested_by,kind,payload,reason,expected_user,state,completed_by,created_at,finished_at FROM private.operator_operations ORDER BY created_at DESC LIMIT 200)x),
 'issues',(SELECT coalesce(jsonb_agg(a.user_id),'[]') FROM private.user_access a WHERE a.active AND a.scope_mode='zones' AND NOT EXISTS(SELECT 1 FROM private.user_zones u JOIN public.zones z ON z.id=u.zone_id AND z.active JOIN public.cities c ON c.id=z.city_id AND c.active WHERE u.user_id=a.user_id)));
END;$f$;
GRANT CREATE ON SCHEMA public TO mapeo_identity_admin;
ALTER FUNCTION public.operator_apply(text,jsonb,uuid,text) OWNER TO mapeo_identity_admin;
ALTER FUNCTION public.operator_complete(uuid,text,boolean) OWNER TO mapeo_identity_admin;
ALTER FUNCTION public.operator_status() OWNER TO mapeo_identity_admin;
REVOKE CREATE ON SCHEMA public FROM mapeo_identity_admin;
REVOKE ALL ON FUNCTION public.operator_apply(text,jsonb,uuid,text),public.operator_complete(uuid,text,boolean),public.operator_status() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.operator_apply(text,jsonb,uuid,text),public.operator_complete(uuid,text,boolean),public.operator_status() TO authenticated;

-- Recuperación de ingreso del global existente por mantenimiento LOCAL.
-- No crea cuentas, no cambia roles/accesos, no revive sesiones ni concede EXECUTE al cliente.
CREATE FUNCTION private.operator_recover_global(alias text,operation_key uuid,reason text,complete boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE target uuid;op private.operator_operations;BEGIN
 PERFORM pg_advisory_xact_lock(741923,1);
 IF alias IS NULL OR alias !~ '^[a-z0-9][a-z0-9._+-]{0,79}@[a-z0-9.-]+\.(invalid|test)$' OR operation_key IS NULL OR reason IS NULL OR length(btrim(reason)) NOT BETWEEN 1 AND 500 OR complete IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Recuperación explícita inválida'; END IF;
 SELECT a.user_id INTO target FROM private.user_access a JOIN auth.users u ON u.id=a.user_id WHERE u.email=alias AND a.active AND a.role_code='admin' AND a.scope_mode='global' AND u.deleted_at IS NULL AND NOT u.is_anonymous;
 IF target IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='No existe global activo para recuperar'; END IF;
 PERFORM set_config('app.audit_reason',btrim(reason),true);
 SELECT * INTO op FROM private.operator_operations WHERE id=operation_key;
 IF FOUND THEN
  IF op.kind<>'recover-global' OR op.payload<>jsonb_build_object('alias',alias) OR op.reason<>btrim(reason) OR op.expected_user<>target THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='Operación distinta'; END IF;
 ELSE
  IF complete THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Falta intención de recuperación'; END IF;
  INSERT INTO private.operator_operations(id,kind,payload,reason,expected_user,state) VALUES(operation_key,'recover-global',jsonb_build_object('alias',alias),btrim(reason),target,'pending') RETURNING * INTO op;
  RETURN jsonb_build_object('id',op.id,'state',op.state,'user',target,'replayed',false);
 END IF;
 IF complete AND op.state='pending' THEN UPDATE private.operator_operations SET state='completed',finished_at=statement_timestamp() WHERE id=op.id; END IF;
 RETURN jsonb_build_object('id',op.id,'state',CASE WHEN complete THEN 'completed' ELSE op.state END,'user',target,'replayed',true);
END;$f$;
REVOKE ALL ON FUNCTION private.operator_recover_global(text,uuid,text,boolean) FROM PUBLIC,anon,authenticated,service_role;
GRANT mapeo_identity_admin,mapeo_audit_writer TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
