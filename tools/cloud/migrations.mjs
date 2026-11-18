if(['/app-mapeo-2-admin-map-ux/','/app-mapeo-2-visual-refresh/'].some(name=>new URL(import.meta.url).pathname.includes(name)))throw Error('Herramientas cloud bloqueadas en esta rama de vista previa; se requiere revisión y autorización de publicación por separado.');
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
const root=resolve(new URL('../..',import.meta.url).pathname),runtime='/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110'
const ref=process.argv[2]
if(!/^[a-z]{20}$/.test(ref??'')||['lasizyfwmtnsvqxzobbw','tbbedmacirfjhrazvsyf'].includes(ref))throw Error('Referencia nueva explícita requerida; proyectos anteriores prohibidos.')
let sql=`-- APP MAPEO: only the NEW, EMPTY cloud pilot ${ref}. No users, passwords or commercial seed data.\nBEGIN;\nDO $guard$ BEGIN\n IF to_regnamespace('mapeo_cloud_guard') IS NULL THEN\n  IF to_regnamespace('private') IS NOT NULL OR EXISTS(SELECT 1 FROM auth.users) OR EXISTS(SELECT 1 FROM storage.objects) OR EXISTS(SELECT 1 FROM pg_tables WHERE schemaname='public') THEN RAISE EXCEPTION 'Cloud pilot must start EMPTY'; END IF;\n  CREATE SCHEMA mapeo_cloud_guard;\n  REVOKE ALL ON SCHEMA mapeo_cloud_guard FROM PUBLIC,anon,authenticated,service_role;\n  CREATE TABLE mapeo_cloud_guard.identity(project_ref text PRIMARY KEY,purpose text NOT NULL);\n  CREATE TABLE mapeo_cloud_guard.applied(name text PRIMARY KEY,sha256 text NOT NULL,applied_at timestamptz NOT NULL DEFAULT now());\n  REVOKE ALL ON ALL TABLES IN SCHEMA mapeo_cloud_guard FROM PUBLIC,anon,authenticated,service_role;\n  INSERT INTO mapeo_cloud_guard.identity VALUES('${ref}','APP_MAPEO_NEW_PRIVATE_CLOUD_PILOT');\n ELSE\n  IF NOT EXISTS(SELECT 1 FROM mapeo_cloud_guard.identity WHERE project_ref='${ref}' AND purpose='APP_MAPEO_NEW_PRIVATE_CLOUD_PILOT') THEN RAISE EXCEPTION 'Wrong pilot identity'; END IF;\n END IF;\nEND;$guard$;\nCOMMIT;\n`
const manifest=[]
for(const folder of ['supabase/migrations','supabase/storage'])for(const name of readdirSync(root+'/'+folder).filter(n=>n.endsWith('.sql')).sort()){
 const original=readFileSync(root+'/'+folder+'/'+name,'utf8'),hash=createHash('sha256').update(original).digest('hex'),key=folder+'/'+name
 const body=original.replace(/^BEGIN;\s*$/m,'').replace(/^COMMIT;\s*$/m,'')
 if(body.includes('$cloud_payload$'))throw Error('Unexpected SQL delimiter')
 sql+=`\n-- ${key}\nDO $apply$ DECLARE previous text; BEGIN\n SELECT sha256 INTO previous FROM mapeo_cloud_guard.applied WHERE name='${key}';\n IF previous IS NOT NULL AND previous<>'${hash}' THEN RAISE EXCEPTION 'Migration checksum mismatch: ${name}'; END IF;\n IF previous IS NULL THEN\n  EXECUTE $cloud_payload$${body}$cloud_payload$;\n  INSERT INTO mapeo_cloud_guard.applied(name,sha256) VALUES('${key}','${hash}');\n END IF;\nEND;$apply$;\n`
 manifest.push({name:key,sha256:hash})
}
sql+="\nNOTIFY pgrst,'reload schema';\nSELECT count(*) AS migrations_applied FROM mapeo_cloud_guard.applied;\n"
writeFileSync(runtime+'/install-new-cloud-pilot.sql',sql,{mode:0o600});writeFileSync(runtime+'/cloud-migrations.json',JSON.stringify({project_ref:ref,files:manifest,bundle_sha256:createHash('sha256').update(sql).digest('hex')},null,2)+'\n')
console.log(JSON.stringify({project_ref:ref,migrations:manifest.length,sql_bytes:Buffer.byteLength(sql),contains_fixture_data:false,path:runtime+'/install-new-cloud-pilot.sql'}))
