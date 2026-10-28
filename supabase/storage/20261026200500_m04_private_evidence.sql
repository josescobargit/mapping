-- Se aplica como propietario Storage existente, sin cambiar roles globales ni escribir objetos a mano.
BEGIN;
CREATE POLICY m04_private_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='mapeo-evidence' AND private.m04_storage(name,false));
CREATE POLICY m04_private_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='mapeo-evidence' AND private.m04_storage(name,true));
CREATE POLICY m04_private_delete_pending ON storage.objects FOR DELETE TO authenticated USING(bucket_id='mapeo-evidence' AND EXISTS(SELECT 1 FROM public.evidence e JOIN public.activity_executions a ON a.id=e.activity_id WHERE e.object_path=name AND e.uploaded_by=private.actor_uid() AND e.state IN('pending','failed') AND private.m04_write(a.visit_id)));
GRANT USAGE ON SCHEMA storage TO mapeo_executor;
GRANT SELECT ON storage.objects TO mapeo_executor;
CREATE POLICY m04_metadata_read ON storage.objects FOR SELECT TO mapeo_executor USING(bucket_id='mapeo-evidence');
COMMIT;
