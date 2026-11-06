-- Ejecutar como propietario de Storage, SOLO en Supabase aislado después de la migración comercial.
BEGIN;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('mapeo-commercial','mapeo-commercial',false,5242880,ARRAY['image/jpeg','image/png','image/webp']);
GRANT USAGE ON SCHEMA storage TO mapeo_commercial;
GRANT SELECT ON storage.objects TO mapeo_commercial;
CREATE POLICY c20_metadata ON storage.objects FOR SELECT TO mapeo_commercial USING(bucket_id='mapeo-commercial');
CREATE POLICY c20_photo_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='mapeo-commercial' AND private.c20_object_allowed(name,false));
CREATE POLICY c20_photo_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='mapeo-commercial' AND private.c20_object_allowed(name,true));
-- No UPDATE/upsert/DELETE grants or policies: field cannot replace a synchronized photograph.
COMMIT;
