-- Corrección demostrada por el test real start_session: el invoker actor_uid()
-- necesita jwt_claims() bajo el nuevo rol técnico. No cambia políticas RLS.
BEGIN;
GRANT EXECUTE ON FUNCTION private.jwt_claims() TO mapeo_session_manager;
COMMIT;
