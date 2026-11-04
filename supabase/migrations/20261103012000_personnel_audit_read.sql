-- Bounded projection of existing identity audit events. No policy or business data changes.
BEGIN;
SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='60s';
CREATE FUNCTION public.m08_personnel_audit() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 IF NOT private.global_admin() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Sólo global vigente';END IF;
 RETURN coalesce((SELECT jsonb_agg(e ORDER BY occurred_at DESC,id DESC) FROM(
  SELECT a.id,a.actor_id,a.entity_name,a.entity_id,a.action,a.reason,a.occurred_at,p.full_name AS actor_name
  FROM private.audit_events a LEFT JOIN public.profiles p ON p.id=a.actor_id
  WHERE a.entity_name IN('profiles','user_access','user_zones','supervisor_workers','cities','zones')
  ORDER BY a.occurred_at DESC,a.id DESC LIMIT 100
 )e),'[]');
END;$f$;
-- Like the existing tiny Auth metadata helpers, this read-only projection is owned by
-- maintenance postgres to keep existing audit RLS policies/grants entirely unchanged.
REVOKE ALL ON FUNCTION public.m08_personnel_audit() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.m08_personnel_audit() TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
