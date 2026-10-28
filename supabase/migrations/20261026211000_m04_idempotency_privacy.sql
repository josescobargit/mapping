-- El registro de reintentos conserva una huella, no una segunda copia de GPS/respuestas personales.
BEGIN;
CREATE OR REPLACE FUNCTION private.m04_replay(key uuid,payload jsonb) RETURNS jsonb LANGUAGE plpgsql SET search_path='' AS $f$
DECLARE op private.execution_operations;fingerprint jsonb;BEGIN
 IF key IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Falta clave de operación';END IF;
 fingerprint:=jsonb_build_object('sha256',encode(sha256(convert_to(payload::text,'UTF8')),'hex'));
 SELECT * INTO op FROM private.execution_operations WHERE actor_id=private.actor_uid() AND operation_key=key;
 IF FOUND THEN IF op.payload<>fingerprint AND op.payload<>payload THEN RAISE EXCEPTION USING ERRCODE='PT409',MESSAGE='La operación ya se utilizó con otros datos';END IF;RETURN op.result;END IF;RETURN NULL;
END;$f$;
CREATE OR REPLACE FUNCTION private.m04_remember(key uuid,payload jsonb,result jsonb) RETURNS void LANGUAGE sql SET search_path='' AS $f$
 INSERT INTO private.execution_operations VALUES(private.actor_uid(),key,jsonb_build_object('sha256',encode(sha256(convert_to(payload::text,'UTF8')),'hex')),result);
$f$;
-- Convertir únicamente metadatos del propio M04; los hechos y archivos canónicos permanecen intactos.
UPDATE private.execution_operations SET payload=jsonb_build_object('sha256',encode(sha256(convert_to(payload::text,'UTF8')),'hex')) WHERE NOT(payload?'sha256');
COMMIT;
