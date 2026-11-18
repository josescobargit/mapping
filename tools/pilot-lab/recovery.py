#!/usr/bin/env python3
"""Backup source and restore once into a verified empty second Phase 3 engine."""
import datetime,hashlib,importlib.util,io,json,os,tarfile,sys
sys.dont_write_bytecode=True
from pathlib import Path
ROOT=Path('/Users/joseescobar/Documents/NEXXT/.local/l3-20261109')
REPO=Path(__file__).resolve().parents[2]
def module(target):
 previous=os.environ.get('MAPEO_PILOT_TARGET');os.environ['MAPEO_PILOT_TARGET']=target
 spec=importlib.util.spec_from_file_location('recovery_'+target,REPO/'tools/pilot-lab/control.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
 if previous is None:os.environ.pop('MAPEO_PILOT_TARGET',None)
 else:os.environ['MAPEO_PILOT_TARGET']=previous
 return m,m.load()
def sha(data):return hashlib.sha256(data).hexdigest()
def super_sql(m,s,source,database='postgres'):
 return m.docker(s,['exec','-i',m.db_id(s),'psql','-X','-q','-At','-U','supabase_admin','-d',database,'-v','ON_ERROR_STOP=1'],source).stdout.strip()
def snapshot(m,s,database):
 tables=json.loads(super_sql(m,s,"SELECT coalesce(json_agg(quote_ident(schemaname)||'.'||quote_ident(tablename) ORDER BY schemaname,tablename),'[]') FROM pg_tables WHERE schemaname IN('public','private','auth','storage');",database))
 result={}
 for table in tables:
  query="SELECT json_build_object('rows',count(*),'sha256',encode(extensions.digest(coalesce(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text)::text,'[]'),'sha256'),'hex')) FROM "+table+' t;'
  result[table]=json.loads(super_sql(m,s,query,database))
 return result
resume=len(sys.argv)==3 and sys.argv[1]=='--resume-objects'
source,src=module('source');dest,dst=module('restore');source.verify(src);dest.verify(dst)
assert src['engine_id']!=dst['engine_id'] and src['docker_host']!=dst['docker_host'] and src['project']!=dst['project']
assert all(src['secrets'][k]!=dst['secrets'][k] for k in src['secrets'])
assert not dst.get('database'),'A restore was already bound; never overwrite it'
if not resume:
 assert super_sql(dest,dst,"SELECT count(*)=0 FROM auth.users;")=='t'
 assert super_sql(dest,dst,"SELECT to_regnamespace('private') IS NULL;")=='t'
 assert super_sql(dest,dst,"SELECT NOT EXISTS(SELECT 1 FROM pg_database WHERE datname='mapeo_recovery');")=='t'
 assert super_sql(dest,dst,"SELECT NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname LIKE 'mapeo_%');")=='t'
 # Safety receipt remains outside the disposable destination. No cloud credentials or old lab access.
 folder=ROOT/'backups'/datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ');folder.mkdir(parents=True,mode=0o700)
 roles=json.loads(super_sql(source,src,"SELECT json_agg(json_build_object('name',rolname,'inherit',rolinherit,'safe',NOT rolcanlogin AND NOT rolsuper AND NOT rolbypassrls AND NOT rolcreatedb AND NOT rolcreaterole AND NOT rolreplication)) FROM pg_roles WHERE rolname LIKE 'mapeo_%';"))
 assert roles and all(r['safe'] for r in roles)
 members=json.loads(super_sql(source,src,"SELECT coalesce(json_agg(json_build_object('role',r.rolname,'member',u.rolname,'admin',a.admin_option,'inherit',a.inherit_option,'set',a.set_option)),'[]') FROM pg_auth_members a JOIN pg_roles r ON r.oid=a.roleid JOIN pg_roles u ON u.oid=a.member WHERE r.rolname LIKE 'mapeo_%' OR u.rolname LIKE 'mapeo_%';"))
 # Source is read-only throughout: dump is a consistent PostgreSQL snapshot. No tests may run concurrently.
 expected=snapshot(source,src,'postgres')
 dump=source.docker(src,['exec',source.db_id(src),'pg_dump','-U','supabase_admin','-d','postgres','-Fc','--compress=6'],binary=True).stdout
 storage=source.compose(src,['ps','-q','storage']).stdout.strip()
 objects=source.docker(src,['exec',storage,'tar','-cf','-','-C','/var/lib/storage','.'],binary=True).stdout
 for name,value in [('database.dump',dump),('objects.tar',objects)]:p=folder/name;p.write_bytes(value);p.chmod(0o600)
 source.private_json(folder/'roles.json',{'roles':roles,'memberships':members})
 source.private_json(folder/'tables.json',expected)
 assert snapshot(source,src,'postgres')==expected,'Source changed during snapshot; repeat backup in a quiet window'
else:
 folder=Path(sys.argv[2]).resolve();assert folder.parent==(ROOT/'backups').resolve()
 expected=json.loads((folder/'tables.json').read_text());roles_data=json.loads((folder/'roles.json').read_text());roles=roles_data['roles'];members=roles_data['memberships']
 dump=(folder/'database.dump').read_bytes();objects=(folder/'objects.tar').read_bytes()
 assert snapshot(dest,dst,'mapeo_recovery')==expected,'Resume may not overwrite differing database rows'
# Only the fresh target DB is created. Its bootstrap database and its own passwords remain intact.
quote=lambda s:'"'+s.replace('"','""')+'"'
if not resume:
 statements=[]
 for r in roles:statements.append('CREATE ROLE '+quote(r['name'])+' NOLOGIN '+('INHERIT' if r['inherit'] else 'NOINHERIT')+' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;')
 for r in members:statements.append('GRANT '+quote(r['role'])+' TO '+quote(r['member'])+' WITH ADMIN '+str(r['admin']).upper()+', INHERIT '+str(r['inherit']).upper()+', SET '+str(r['set']).upper()+';')
 super_sql(dest,dst,'\n'.join(statements))
 super_sql(dest,dst,'CREATE DATABASE mapeo_recovery OWNER postgres TEMPLATE template0;')
 container=dest.db_id(dst)
 # Standard input is the private archive, never printed. --exit-on-error is mandatory.
 result=dest.docker(dst,['exec','-i',container,'pg_restore','-U','supabase_admin','-d','mapeo_recovery','--exit-on-error'],dump,binary=True)
actual=snapshot(dest,dst,'mapeo_recovery');assert actual==expected,'Restored rows differ from the backup'
policy_query="SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY schemaname,tablename,policyname),'[]') FROM pg_policies p WHERE schemaname IN('public','private','storage');"
assert super_sql(source,src,policy_query)==super_sql(dest,dst,policy_query,'mapeo_recovery'),'RLS policies differ'
owner_query="SELECT coalesce(jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,'owner',pg_get_userbyid(c.relowner),'rls',c.relrowsecurity,'force',c.relforcerowsecurity) ORDER BY n.nspname,c.relname),'[]') FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('public','private','storage') AND c.relkind='r';"
assert super_sql(source,src,owner_query)==super_sql(dest,dst,owner_query,'mapeo_recovery'),'Owners or RLS flags differ'
# Object paths contain the file backend tenant and global bucket. Both are fresh in the destination.
rewritten=io.BytesIO();files={}
with tarfile.open(fileobj=io.BytesIO(objects),mode='r:') as archive,tarfile.open(fileobj=rewritten,mode='w:') as output:
 for entry in archive.getmembers():
  parts=Path(entry.name).parts
  assert not entry.name.startswith('/') and '..' not in parts and not entry.issym() and not entry.islnk()
  parts=list(parts)
  if parts and parts[0]==src['project']:parts[0]=dst['project']
  if len(parts)>1 and parts[1]==src['project']:parts[1]=dst['project']
  entry.name='/'.join(parts) or '.'
  content=archive.extractfile(entry).read() if entry.isfile() else None
  if content is not None:files['/'.join(parts[2:])]=sha(content)
  output.addfile(entry,io.BytesIO(content) if content is not None else None)
# Storage is stopped only in the empty recovery environment, never in source or prior phases.
dest.compose(dst,['stop','auth','rest','storage'])
target_storage=dest.compose(dst,['ps','--all','-q','storage']).stdout.strip()
assert target_storage
# exec needs a running container; use the DB container with the target's labeled object volume mounted read/write via a one-shot helper.
info=json.loads(dest.docker(dst,['inspect',target_storage]).stdout)[0]
volume=next(v['Name'] for v in info['Mounts'] if v['Destination']=='/var/lib/storage')
assert json.loads(dest.docker(dst,['volume','inspect',volume]).stdout)[0]['Labels']['com.docker.compose.project']==dst['project']
image=info['Config']['Image']
args=['run','--rm','-i','--network','none','--entrypoint','sh','-v',volume+':/restore',image,'-c','test -z "$(find /restore -type f -print -quit)" && tar -xf - -C /restore']
dest.docker(dst,args,rewritten.getvalue(),binary=True)
check=dest.docker(dst,['run','--rm','--network','none','--entrypoint','tar','-v',volume+':/restore:ro',image,'-cf','-','-C','/restore','.'],binary=True).stdout
with tarfile.open(fileobj=io.BytesIO(check),mode='r:') as archive:
 verified={'/'.join(Path(e.name).parts[2:]):sha(archive.extractfile(e).read()) for e in archive.getmembers() if e.isfile()}
assert verified==files,'Restored object bytes differ'
# Snapshot integrity was checked before deliberate environment rebinding and session invalidation.
cut="UPDATE private.user_access SET tokens_valid_after=statement_timestamp(); UPDATE private.browser_sessions SET ended_at=coalesce(ended_at,statement_timestamp()); UPDATE auth.sessions SET not_after=statement_timestamp(); UPDATE mapeo_lab_guard.identity SET run_id='"+dst['run_id']+"'; UPDATE private.commercial_lab_identity SET run_id='"+dst['run_id']+"';"
super_sql(dest,dst,cut,'mapeo_recovery')
manifest=json.loads((ROOT/'restore/compose.json').read_text())
for name in ['auth','rest','storage']:
 for key,value in manifest['services'][name]['environment'].items():
  if key in ['GOTRUE_DB_DATABASE_URL','PGRST_DB_URI','DATABASE_URL']:manifest['services'][name]['environment'][key]=value.removesuffix('/postgres')+'/mapeo_recovery'
dest.private_json(ROOT/'restore/compose.json',manifest)
dst['database']='mapeo_recovery';dst['restored_from_backup']=str(folder);dest.private_json(ROOT/'restore/lab.json',dst)
dest.compose(dst,['up','-d','--wait','--wait-timeout','240'])
# Only non-secret fictional identity metadata is copied. Auth passwords remain bcrypt hashes.
fixtures=json.loads((ROOT/'source/fixtures.json').read_text());dest.private_json(ROOT/'restore/fixtures.json',fixtures)
if (ROOT/'source/office-fixtures.json').is_file():dest.private_json(ROOT/'restore/office-fixtures.json',json.loads((ROOT/'source/office-fixtures.json').read_text()))
result={'at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'source_engine':src['engine_id'],'target_engine':dst['engine_id'],'target_database':'mapeo_recovery','empty_target_guard_passed':True,'new_engine_secrets':True,'tables_verified':len(expected),'rows':{k:v['rows'] for k,v in expected.items()},'row_hashes_equal_before_rebinding':True,'rls_policies_equal':True,'owners_rls_flags_equal':True,'private_object_files_verified':len(files),'private_objects_sha256_equal':True,'sessions_invalidated_in_restored_environment':True,'backup_sha256':{'database.dump':sha(dump),'objects.tar':sha(objects)},'source_unchanged':snapshot(source,src,'postgres')==expected,'physical_mobile_tests':False}
source.private_json(ROOT/'recovery-result.json',result);source.private_json(folder/'manifest.json',result)
print(json.dumps(result,indent=2))
