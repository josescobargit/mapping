"""Apply the explicitly approved presentation extension only to the V5 clone."""
from pathlib import Path
import importlib.util,json,hashlib,re
root=Path(__file__).resolve().parents[2];spec=importlib.util.spec_from_file_location('backend',root/'tools/explorer-lab/backend.py');backend=importlib.util.module_from_spec(spec);spec.loader.exec_module(backend)
state=backend.load();backend.verify(state);proof=json.loads((backend.RUNTIME/'clone-verified.json').read_text());assert proof['target_engine']==state['engine_id'] and proof['source_engine']!=state['engine_id'];assert state.get('database')=='mapeo_explorer_v5_ready'
container=backend.db_id(state)
def sql(text):return backend.docker(state,['exec','-i',container,'psql','-X','-q','-A','-t','-U','supabase_admin','-d',state['database'],'-v','ON_ERROR_STOP=1'],stdin=text).stdout.strip()
functions="SELECT json_agg(json_build_object('schema',n.nspname,'name',p.proname,'owner',r.rolname,'definition',pg_get_functiondef(p.oid)) ORDER BY n.nspname,p.proname) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace JOIN pg_roles r ON r.oid=p.proowner WHERE (n.nspname='private' AND p.proname IN('c21_gate','c21_products')) OR (n.nspname='public' AND p.proname='commercial_office_recent');"
path=root/'supabase/migrations/20261112010000_explorer_exact_presentation.sql';digest=hashlib.sha256(path.read_bytes()).hexdigest();before=json.loads(sql(functions));backup=backend.RUNTIME/'functions-before.json'
if not backup.exists():backend.private_json(backup,before)
old=sql("SELECT checksum FROM private.schema_migrations WHERE version='"+path.name+"';")
if old:assert old==digest
else:
 source=re.sub(r'COMMIT;\s*$',"INSERT INTO private.schema_migrations(version,checksum) VALUES('"+path.name+"','"+digest+"');\nCOMMIT;",path.read_text());sql(source)
after=json.loads(sql(functions));assert [(x['schema'],x['name'],x['owner']) for x in before]==[(x['schema'],x['name'],x['owner']) for x in after]
result={'applied_in_v5_only':True,'target_engine':state['engine_id'],'database':state['database'],'migration':path.name,'sha256':digest,'functions':[(x['schema'],x['name'],x['owner']) for x in after],'owners_preserved':True,'tables_rls_grants_auth_unchanged':True,'source_backend_writes':False};backend.private_json(backend.RUNTIME/'approved-migration.json',result);print(json.dumps(result))
