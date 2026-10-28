-- UPDATE del radio recompone las columnas generadas normalizadas del PDV.
BEGIN;
GRANT EXECUTE ON FUNCTION private.m02_norm(text) TO mapeo_executor;
COMMIT;
