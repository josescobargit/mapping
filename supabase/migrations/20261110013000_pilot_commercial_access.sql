-- Commercial access must not reintroduce RC2 territory assignment requirements.
BEGIN;
GRANT mapeo_identity_admin,mapeo_commercial TO postgres WITH INHERIT TRUE,SET TRUE;
GRANT USAGE ON SCHEMA extensions TO mapeo_commercial;
CREATE OR REPLACE FUNCTION public.pilot_set_account_active(target uuid,enabled boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a private.user_access; BEGIN
 IF NOT private.global_admin() THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='Solo administración'; END IF;
 SELECT * INTO a FROM private.user_access WHERE user_id=target FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM private.pilot_accounts WHERE user_id=target AND state='ready') OR target=private.actor_uid() OR enabled IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='No se puede cambiar esta cuenta'; END IF;
 UPDATE private.user_access SET active=enabled WHERE user_id=target;
 UPDATE private.browser_sessions SET ended_at=coalesce(ended_at,statement_timestamp()) WHERE user_id=target;
 INSERT INTO private.pilot_account_events(actor_id,target_id,action) VALUES(private.actor_uid(),target,'access_changed');
END; $$;
GRANT mapeo_identity_admin,mapeo_commercial TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
