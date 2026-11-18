"""Clone fictitious V5 data into the verified empty independent field mobile engine."""
from pathlib import Path
import importlib.util,json,hashlib,subprocess,os,re,sys
sys.dont_write_bytecode=True
REPO=Path(__file__).resolve().parents[2]
def module(name,path):
 spec=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
source=module('source_control',Path('/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-geographic-explorer-v5/tools/explorer-lab/backend.py'))
target=module('target_control',REPO/'tools/field-mobile-lab/backend.py')
s=source.load();source.verify(s)
if not target.STATE.exists():target.create()
t=target.load();target.verify(t)
# Supabase's postgres role is intentionally limited; restore ownership with
# its local administrative role, exclusively inside the new verified engine.
def restore_sql(state,text,storage_owner=False):
 return target.docker(state,['exec','-i',target.db_id(state),'psql','-X','-q','-A','-t','-U','supabase_admin','-d',state.get('database','postgres'),'-v','ON_ERROR_STOP=1'],stdin=text).stdout.strip()
target.sql=restore_sql
assert s['engine_id']!=t['engine_id'] and s['docker_host']!=t['docker_host']
assert not (target.RUNTIME/'clone-verified.json').exists(),'Already cloned; do not overwrite'
manifest=json.loads((target.RUNTIME/'compose.json').read_text());images=sorted(set(x['image'] for x in manifest['services'].values()))
env={k:v for k,v in os.environ.items() if k not in ['DOCKER_HOST','DOCKER_CONTEXT']}
if target.docker(t,['image','inspect']+images,check=False).returncode:
 save=subprocess.Popen(['docker','--config',str(source.RUNTIME/'docker-cli'),'--host',s['docker_host'],'image','save']+images,stdout=subprocess.PIPE,stderr=subprocess.PIPE,env=env)
 load=subprocess.run(['docker','--config',str(target.RUNTIME/'docker-cli'),'--host',t['docker_host'],'image','load'],stdin=save.stdout,capture_output=True,env=env);save.stdout.close();err=save.stderr.read();assert save.wait()==0,source.clean_error(err.decode(),s);assert load.returncode==0,target.clean_error(load.stderr.decode(),t)
print('Copied pinned cached images to independent field mobile engine.',flush=True)
target.compose(t,['up','-d','--wait','--wait-timeout','240'])
print('Empty field mobile services initialized.',flush=True)
def table_fingerprints(control,state):
 tables=json.loads(control.sql(state,"SELECT json_agg(json_build_array(schemaname,tablename) ORDER BY schemaname,tablename) FROM pg_tables WHERE schemaname IN('public','private','auth','storage','mapeo_lab_guard');"))
 parts=[]
 for schema,name in tables:
  assert re.match(r'^[a-zA-Z_][a-zA-Z_0-9]*$',schema) and re.match(r'^[a-zA-Z_][a-zA-Z_0-9]*$',name)
  parts.append("SELECT '"+schema+'.'+name+"' AS name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(x)::text),'' ORDER BY md5(to_jsonb(x)::text)),'')) AS sha FROM \""+schema+'"."'+name+'" x')
 return json.loads(control.sql(state,"SELECT json_object_agg(name,json_build_object('rows',rows,'hash',sha)) FROM ("+' UNION ALL '.join(parts)+') q;'))
before=table_fingerprints(source,s)
dump=source.docker(s,['exec',source.db_id(s),'pg_dump','-U','postgres','-d',s.get('database','postgres'),'--no-publications','--no-subscriptions']).stdout
private=target.RUNTIME/'source-snapshot.sql';private.write_text(dump);private.chmod(0o600)
assert before==table_fingerprints(source,s),'Source changed during snapshot; inspect before retry'
roles=json.loads(source.sql(s,"SELECT json_agg(json_build_object('name',rolname,'inherit',rolinherit,'login',rolcanlogin,'bypass',rolbypassrls)) FROM pg_roles WHERE rolname LIKE 'mapeo_%';"))
for role in roles:
 assert re.match(r'^mapeo_[a-z0-9_]+$',role['name']) and not role['login'] and not role['bypass']
 if target.sql(t,"SELECT count(*) FROM pg_roles WHERE rolname='"+role['name']+"';")=='0':target.sql(t,'CREATE ROLE '+role['name']+' NOLOGIN NOBYPASSRLS '+('INHERIT' if role['inherit'] else 'NOINHERIT')+';')
target.sql(t,'CREATE DATABASE mapeo_field_mobile_ready TEMPLATE template0;');t['database']='mapeo_field_mobile_ready'
target.sql(t,dump)
# Preserve the source's limited application-role memberships, not passwords.
edges=json.loads(source.sql(s,"SELECT coalesce(json_agg(json_build_array(r.rolname,m.rolname,a.admin_option,a.inherit_option,a.set_option)),'[]') FROM pg_auth_members a JOIN pg_roles r ON r.oid=a.roleid JOIN pg_roles m ON m.oid=a.member WHERE r.rolname LIKE 'mapeo_%' OR m.rolname LIKE 'mapeo_%';"))
for role,member,admin,inherit,can_set in edges:
 assert re.match(r'^[a-z_][a-z0-9_]*$',role) and re.match(r'^[a-z_][a-z0-9_]*$',member)
 target.sql(t,'GRANT '+role+' TO '+member+' WITH ADMIN '+str(admin).upper()+', INHERIT '+str(inherit).upper()+', SET '+str(can_set).upper()+';')
restored=table_fingerprints(target,t);assert before==restored,'Clone table rows/hashes mismatch'
source_storage=source.compose(s,['ps','-q','storage']).stdout.strip();target_storage=target.compose(t,['ps','-q','storage']).stdout.strip()
objects=source.docker(s,['exec',source_storage,'tar','-cf','-','-C','/var/lib/storage','.'],binary=True).stdout
(target.RUNTIME/'source-objects.tar').write_bytes(objects);(target.RUNTIME/'source-objects.tar').chmod(0o600)
target.docker(t,['exec','-i',target_storage,'tar','-xf','-','-C','/var/lib/storage'],stdin=objects,binary=True)
# File paths retain the source tenant name solely inside this separate volume.
source_manifest=json.loads((source.RUNTIME/'compose.json').read_text())
for key in ['TENANT_ID','GLOBAL_S3_BUCKET']:manifest['services']['storage']['environment'][key]=source_manifest['services']['storage']['environment'][key]
for service,key in [('auth','GOTRUE_DB_DATABASE_URL'),('rest','PGRST_DB_URI'),('storage','DATABASE_URL')]:
 value=manifest['services'][service]['environment'][key];assert value.endswith('/postgres');manifest['services'][service]['environment'][key]=value[:-len('/postgres')]+'/mapeo_field_mobile_ready'
target.private_json(target.RUNTIME/'compose.json',manifest);target.private_json(target.STATE,t)
# Guard identities describe the clone; business/authorization rows remain copied.
target.sql(t,"UPDATE mapeo_lab_guard.identity SET run_id='"+t['run_id']+"'; UPDATE private.commercial_lab_identity SET run_id='"+t['run_id']+"';")
target.compose(t,['up','-d','--wait','--wait-timeout','240','auth','rest','storage'])
assert before==table_fingerprints(source,s),'Source changed; no source mutation was issued'
result={'source_engine':s['engine_id'],'target_engine':t['engine_id'],'distinct_engines':True,'source_data_unchanged':True,'tables_verified':len(before),'copied_rows_and_hashes_match':True,'database':'mapeo_field_mobile_ready','source_snapshot_sha256':hashlib.sha256(dump.encode()).hexdigest(),'objects_archive_sha256':hashlib.sha256(objects).hexdigest(),'source_tables':before}
target.private_json(target.RUNTIME/'clone-verified.json',result)
print(json.dumps({k:v for k,v in result.items() if k!='source_tables'}),flush=True)
