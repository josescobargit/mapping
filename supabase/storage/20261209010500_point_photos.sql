-- Fotos de visitas marcadas en campo: carpeta puntos/<usuario>/<operación>/<n>.<ext> del bucket privado.
BEGIN;
CREATE POLICY point_photos_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='mapeo-evidence' AND name LIKE 'puntos/%' AND private.point_photo_access(name,false));
CREATE POLICY point_photos_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='mapeo-evidence' AND name LIKE 'puntos/%' AND private.point_photo_access(name,true));
COMMIT;
