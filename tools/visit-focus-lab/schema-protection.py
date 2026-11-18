from pathlib import Path
import importlib.util,json,hashlib,sys
sys.dont_write_bytecode=True
repo=Path(__file__).resolve().parents[2]
def module(name,path):
 spec=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
source=module('source',Path('/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-geographic-explorer-v5/tools/explorer-lab/backend.py'));target=module('target',Path('/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-field-mobile-ux/tools/field-mobile-lab/backend.py'));s=source.load();t=target.load();source.verify(s);target.verify(t)
assert s['engine_id']=='c3eedec3-ad26-4f04-8198-d2cfaba2680b' and t['engine_id']=='d3affaa6-5ed3-4fb4-ad1b-200254141d81'
query="""SELECT jsonb_build_object('functions',(SELECT jsonb_agg(jsonb_build_object('name',p.oid::regprocedure::text,'body',md5(pg_get_functiondef(p.oid)),'owner',pg_get_userbyid(p.proowner),'acl',p.proacl::text) ORDER BY p.oid::regprocedure::text) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN ('public','private','auth','storage') AND p.prokind='f'),'policies',(SELECT jsonb_agg(to_jsonb(p) ORDER BY schemaname,tablename,policyname) FROM pg_policies p),'tables',(SELECT jsonb_agg(jsonb_build_object('name',n.nspname||'.'||c.relname,'owner',pg_get_userbyid(c.relowner),'acl',c.relacl::text,'rls',c.relrowsecurity,'force',c.relforcerowsecurity) ORDER BY n.nspname,c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('public','private','auth','storage') AND c.relkind='r'));"""
def read(control,state):return json.loads(control.docker(state,['exec','-i',control.db_id(state),'psql','-X','-q','-A','-t','-U','supabase_admin','-d',state['database'],'-v','ON_ERROR_STOP=1'],stdin=query).stdout.strip())
a=read(source,s);b=read(target,t);assert a==b,'Schema/security differs from approved V5 source'
result={'read_only':True,'distinct_engines':True,'source_engine':s['engine_id'],'target_engine':t['engine_id'],'functions_bodies_owners_acls_identical':len(a['functions']),'policies_identical':len(a['policies']),'table_owners_acls_rls_identical':len(a['tables']),'schema_fingerprint_sha256':hashlib.sha256(json.dumps(a,sort_keys=True).encode()).hexdigest()}
(repo/'docs/app-mapeo-2/field-visit-refinement/evidence/schema-protection.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))
