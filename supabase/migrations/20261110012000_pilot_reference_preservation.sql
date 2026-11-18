BEGIN;
GRANT mapeo_commercial,mapeo_identity_admin TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE OR REPLACE FUNCTION public.pilot_catalogue_save(kind text,item jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE t text; flavor text:=''; presentation text:=''; target uuid; BEGIN
 IF NOT private.active_actor() OR private.m02_role()<>'admin' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo administración'; END IF;
 PERFORM private.pilot_catalogue_item(kind,item); t:=private.pilot_catalogue_table(kind);target:=(item->>'id')::uuid;
 IF kind='products' THEN
  SELECT name INTO flavor FROM public.commercial_flavors WHERE id=(item->>'flavor_id')::uuid;
  SELECT name INTO presentation FROM public.commercial_presentations WHERE id=(item->>'presentation_id')::uuid;
  INSERT INTO public.commercial_products(id,name,variant,presentation,active,flavor_id,presentation_id) VALUES(target,btrim(item->>'name'),coalesce(flavor,''),coalesce(presentation,''),(item->>'active')::boolean,(item->>'flavor_id')::uuid,(item->>'presentation_id')::uuid)
  ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,variant=CASE WHEN item?'flavor_id' THEN EXCLUDED.variant ELSE commercial_products.variant END,presentation=CASE WHEN item?'presentation_id' THEN EXCLUDED.presentation ELSE commercial_products.presentation END,active=EXCLUDED.active,flavor_id=CASE WHEN item?'flavor_id' THEN EXCLUDED.flavor_id ELSE commercial_products.flavor_id END,presentation_id=CASE WHEN item?'presentation_id' THEN EXCLUDED.presentation_id ELSE commercial_products.presentation_id END;
 ELSE
  EXECUTE format('INSERT INTO public.%I(id,name,active) VALUES($1,$2,$3) ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,active=EXCLUDED.active',t) USING target,btrim(item->>'name'),(item->>'active')::boolean;
 END IF;
 RETURN target;
END; $$;

CREATE OR REPLACE FUNCTION public.pilot_resolve_login(username text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('id',p.user_id,'email',p.username||'@mapeo.invalid','eligible_after',ceil(extract(epoch FROM a.tokens_valid_after))) FROM private.pilot_accounts p JOIN private.user_access a ON a.user_id=p.user_id
 WHERE p.username=lower(btrim(pilot_resolve_login.username)) AND p.state='ready' AND a.active;
$$;
GRANT mapeo_commercial,mapeo_identity_admin TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
