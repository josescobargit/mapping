/* global console,fetch */
import{readFileSync,readdirSync}from'node:fs'
import{createHash}from'node:crypto'
import{verifyLocal,sql,docker,literal,container,api,localKeys}from'./local-db.mjs'
verifyLocal()
if(sql("SELECT to_regclass('private.m04_storage_migrations') IS NOT NULL").trim()!=='t')throw Error('Aplicar primero migraciones de aplicación.')
const password=readFileSync('infra/supabase/.env','utf8').split('\n').find(x=>x.startsWith('POSTGRES_PASSWORD=')).slice('POSTGRES_PASSWORD='.length)
for(const file of readdirSync('supabase/storage').filter(f=>/^\d{14}_.*\.sql$/.test(f)).sort()){
 const source=readFileSync('supabase/storage/'+file,'utf8'),hash=createHash('sha256').update(source).digest('hex'),old=sql(`SELECT checksum FROM private.m04_storage_migrations WHERE version=${literal(file)}`).trim()
 if(old){if(old!==hash)throw Error('Migración Storage aplicada modificada');console.log(file+': checksum correcto');continue}
 const transaction=source.replace(/COMMIT;\s*$/,`INSERT INTO private.m04_storage_migrations(version,checksum) VALUES(${literal(file)},${literal(hash)});COMMIT;`)
 docker(['exec','-i',container,'sh','-c','IFS= read -r PGPASSWORD; export PGPASSWORD; exec psql -X -q -A -t -h 127.0.0.1 -U supabase_storage_admin -d postgres -v ON_ERROR_STOP=1'],password+'\n'+transaction);console.log(file+': aplicada con propietario Storage local')
}
const keys=localKeys(),headers={apikey:keys.service,Authorization:`Bearer ${keys.service}`,'Content-Type':'application/json'}
const existing=await fetch(api+'/storage/v1/bucket/mapeo-evidence',{headers});
if(existing.status===404||existing.status===400){const r=await fetch(api+'/storage/v1/bucket',{method:'POST',headers,body:JSON.stringify({id:'mapeo-evidence',name:'mapeo-evidence',public:false,file_size_limit:10485760,allowed_mime_types:['image/jpeg','image/png','image/webp']})});if(!r.ok)throw Error('Storage rechazó crear bucket privado local: '+r.status)}else if(!existing.ok)throw Error('No se pudo comprobar bucket local')
const bucket=await(await fetch(api+'/storage/v1/bucket/mapeo-evidence',{headers})).json();if(bucket.public!==false||Number(bucket.file_size_limit)!==10485760||JSON.stringify([...bucket.allowed_mime_types].sort())!==JSON.stringify(['image/jpeg','image/png','image/webp'].sort()))throw Error('El bucket existente no coincide; revisar sin sobrescribirlo.')
console.log('Bucket local privado verificado, MIME restringido y máximo 10 MiB. No se imprimen secretos.')
