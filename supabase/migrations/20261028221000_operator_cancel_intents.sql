-- Cancelación explícita de intenciones Auth inciertas, incluida recuperación técnica.
-- No cancela cuentas/roles ni borra usuarios, códigos o historial.
BEGIN;
GRANT mapeo_identity_admin TO postgres WITH INHERIT TRUE,SET TRUE;
CREATE FUNCTION public.operator_cancel(operation_key uuid,reason text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE op private.operator_operations;BEGIN
 PERFORM private.require_global_admin(reason);
 SELECT * INTO op FROM private.operator_operations WHERE id=operation_key;
 IF NOT FOUND OR op.kind NOT IN('create','code','recover-global') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Intención Auth no disponible'; END IF;
 IF op.state='pending' THEN UPDATE private.operator_operations SET state='cancelled',completed_by=private.actor_uid(),finished_at=statement_timestamp() WHERE id=op.id;END IF;
 RETURN jsonb_build_object('id',op.id,'state',CASE WHEN op.state='pending' THEN 'cancelled' ELSE op.state END,'user',op.expected_user);
END;$f$;
GRANT CREATE ON SCHEMA public TO mapeo_identity_admin;
ALTER FUNCTION public.operator_cancel(uuid,text) OWNER TO mapeo_identity_admin;
REVOKE CREATE ON SCHEMA public FROM mapeo_identity_admin;
REVOKE ALL ON FUNCTION public.operator_cancel(uuid,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.operator_cancel(uuid,text) TO authenticated;
GRANT mapeo_identity_admin TO postgres WITH INHERIT FALSE,SET FALSE;
NOTIFY pgrst,'reload schema';
COMMIT;
