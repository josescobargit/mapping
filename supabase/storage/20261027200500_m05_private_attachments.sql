-- Extensión del bucket privado existente para presentaciones M05, sin cambiar evidencias M04.
BEGIN;
CREATE POLICY m05_private_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='mapeo-evidence' AND private.m05_storage(name,'read'));
CREATE POLICY m05_private_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='mapeo-evidence' AND private.m05_storage(name,'write'));
CREATE POLICY m05_private_delete_pending ON storage.objects FOR DELETE TO authenticated USING(bucket_id='mapeo-evidence' AND private.m05_storage(name,'delete'));
GRANT USAGE ON SCHEMA storage TO mapeo_reviewer;
GRANT SELECT ON storage.objects TO mapeo_reviewer;
CREATE POLICY m05_metadata_read ON storage.objects FOR SELECT TO mapeo_reviewer USING(bucket_id='mapeo-evidence');
COMMIT;
