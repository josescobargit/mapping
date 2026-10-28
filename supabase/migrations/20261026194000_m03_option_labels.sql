-- Nombres territoriales autorizados para filtros operativos, sin directorio general.
BEGIN;
GRANT mapeo_planner TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE OR REPLACE FUNCTION public.m03_options() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF NOT private.active_actor() OR private.m02_role() NOT IN('admin','supervisor') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Planificación no autorizada';END IF;
 RETURN jsonb_build_object('pairs',coalesce((SELECT jsonb_agg(jsonb_build_object('worker',p.id,'worker_name',p.full_name,'store',s.id,'store_name',s.name,'zone',s.zone_id,'zone_name',z.name,'city_name',c.name,'permanent',private.m03_permanent(p.id,s.id))) FROM public.profiles p CROSS JOIN public.stores s JOIN public.zones z ON z.id=s.zone_id JOIN public.cities c ON c.id=z.city_id WHERE s.active AND private.m03_worker_zone(p.id,s.id) AND private.m03_manage(p.id,s.id)),'[]'::jsonb));
END;$f$;
GRANT mapeo_planner TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
