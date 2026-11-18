"""Approved single-function change in the explicitly verified disposable V5 engine."""
from pathlib import Path
import importlib.util,json,hashlib,sys,re
ROOT=Path('/Users/joseescobar/Documents/NEXXT');REPO=Path(__file__).resolve().parents[2]
RUNTIME=ROOT/'.local/filter-layout-fix';OUT=REPO/'docs/app-mapeo-2/filter-layout-fix/evidence';STORE=RUNTIME/'actor-sql-backup';STORE.mkdir(exist_ok=True,mode=0o700)
sys.dont_write_bytecode=True
source=ROOT/'.local/git-delivery/app-mapeo-2-geographic-explorer-v5/tools/explorer-lab/backend.py'
spec=importlib.util.spec_from_file_location('verified_v5_backend',source);lab=importlib.util.module_from_spec(spec);spec.loader.exec_module(lab)
state=lab.load();lab.verify(state)
assert state['engine_id']=='c3eedec3-ad26-4f04-8198-d2cfaba2680b'
assert state['purpose']=='APP_MAPEO_EXPLORER_V5' and state['database']=='mapeo_explorer_v5_ready'
assert state['origin']=='http://127.0.0.1:5253'
container=lab.db_id(state)
def sql(s):return lab.docker(state,['exec','-i',container,'psql','-X','-q','-A','-t','-U','supabase_admin','-d',state['database'],'-v','ON_ERROR_STOP=1'],stdin=s).stdout.strip()
assert sql('SELECT current_database();')==state['database']
sha=lambda s:hashlib.sha256(s.encode()).hexdigest()
def snapshot():
 return json.loads(sql("""SELECT jsonb_build_object('definition',pg_get_functiondef('private.c21_base(jsonb,jsonb)'::regprocedure),'body',(SELECT prosrc FROM pg_proc WHERE oid='private.c21_base(jsonb,jsonb)'::regprocedure),'functions',(SELECT jsonb_agg(jsonb_build_object('name',p.oid::regprocedure::text,'definition_hash',md5(pg_get_functiondef(p.oid)),'owner',pg_get_userbyid(p.proowner),'acl',p.proacl::text) ORDER BY p.oid::regprocedure::text) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN ('public','private') AND p.prokind='f'),'policies',(SELECT jsonb_agg(to_jsonb(p) ORDER BY schemaname,tablename,policyname) FROM pg_policies p),'rls',(SELECT jsonb_agg(jsonb_build_object('table',n.nspname||'.'||c.relname,'rls',c.relrowsecurity,'force',c.relforcerowsecurity) ORDER BY n.nspname,c.relname) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN ('public','auth','storage') AND c.relkind='r'));"""))
mode=sys.argv[1] if len(sys.argv)>1 else '--inspect';before=snapshot()
if mode=='--reference':
 data=json.loads(sql("SELECT jsonb_build_object('pharmacies',(SELECT jsonb_agg(jsonb_build_object('id',id,'created_by',created_by,'latitude',latitude,'longitude',longitude)) FROM public.commercial_pharmacies),'visits',(SELECT jsonb_agg(jsonb_build_object('id',id,'pharmacy_id',pharmacy_id,'field_user_id',field_user_id)) FROM public.commercial_visits));"))
 original=json.loads((STORE/'before.json').read_text())['body'];compatibility=[]
 for filters in [{},{'visibility':'all'},{'city':'Quito','chain':'independent','visibility':'all'},{'from':'2099-01-01','to':'2099-01-02','visibility':'all'},{'from':'2099-01-01','to':'2099-01-02','visibility':'activity'}]:
  def ids(body):
   arg=json.dumps(filters).replace("'","''");return json.loads(sql("WITH inputs AS (SELECT '"+arg+"'::jsonb f,NULL::jsonb b) SELECT coalesce(jsonb_agg(p.id ORDER BY p.id),'[]') FROM inputs CROSS JOIN LATERAL ("+body.strip().rstrip(';')+") p;"))
  old=ids(original);new=ids(before['body']);assert old==new;compatibility.append({'filters':filters,'total':len(new),'identical_before_after':True})
 data['no_actor_compatibility']=compatibility;(RUNTIME/'actor-reference.json').write_text(json.dumps(data,indent=2)+'\n');(OUT/'no-actor-compatibility.json').write_text(json.dumps(compatibility,indent=2)+'\n');print(json.dumps({'independent_reference_exported':True,'compatibility':compatibility}));sys.exit()
if mode=='--inspect':
 (STORE/'inspection.json').write_text(json.dumps(before,indent=2)+'\n');print(json.dumps({'purpose':state['purpose'],'engine':state['engine_id'],'database':state['database'],'body_sha256':sha(before['body']),'read_only':True}));sys.exit()
if mode=='--apply':
 assert not (STORE/'applied.json').exists(),'Already applied; refuse overwrite of rollback proof'
 proposal=(REPO/'docs/app-mapeo-2/filter-layout-fix/PROPUESTA_IMPULSADOR.sql').read_text();candidate=proposal.split('$$')[1]
 clause=" AND (NOT f ? 'actor' OR p.created_by=(f->>'actor')::uuid OR EXISTS(SELECT 1 FROM public.commercial_visits actor_visit WHERE actor_visit.pharmacy_id=p.id AND actor_visit.field_user_id=(f->>'actor')::uuid))\n"
 assert candidate.count(clause)==1
 assert re.sub(r'\s+',' ',candidate.replace(clause,'')).strip()==re.sub(r'\s+',' ',before['body']).strip(),'Actual function differs from the reviewed proposal; abort'
 assert '$function$' not in candidate
 definition=before['definition'];assert definition.count(before['body'])==1
 updated=definition.replace(before['body'],candidate)
 (STORE/'original.sql').write_text(definition);(STORE/'before.json').write_text(json.dumps(before,indent=2)+'\n')
 sql('BEGIN;\n'+updated+';\nCOMMIT;');after=snapshot()
 assert re.sub(r'\s+',' ',after['body']).strip()==re.sub(r'\s+',' ',candidate).strip()
 assert before['policies']==after['policies'] and before['rls']==after['rls']
 def other(s):return [f for f in s['functions'] if f['name']!='private.c21_base(jsonb,jsonb)']
 assert other(before)==other(after),'Another function changed'
 b=next(f for f in before['functions'] if f['name']=='private.c21_base(jsonb,jsonb)');a=next(f for f in after['functions'] if f['name']==b['name'])
 assert (a['owner'],a['acl'])==(b['owner'],b['acl'])
 result={'authorization':'User explicitly authorized only V5 laboratory in this chat,2026-11-17','purpose':state['purpose'],'engine':state['engine_id'],'database':state['database'],'original_sha256':sha(definition),'applied_sha256':sha(after['definition']),'policies_rls_grants_owner_and_other_functions_unchanged':True,'changed_function':'private.c21_base(jsonb,jsonb)','cloud_v4_other_engines_touched':False,'api_verification_pending':True}
 (STORE/'applied.json').write_text(json.dumps(result,indent=2)+'\n');(OUT/'actor-sql.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))
elif mode=='--rollback':
 applied=json.loads((STORE/'applied.json').read_text());assert sha(before['definition'])==applied['applied_sha256'],'Current function changed since apply; refuse overwrite'
 original=(STORE/'original.sql').read_text();assert sha(original)==applied['original_sha256'];sql('BEGIN;\n'+original+';\nCOMMIT;');assert sha(snapshot()['definition'])==sha(original)
 (RUNTIME/'actor-fix-approved.json').unlink(missing_ok=True);print(json.dumps({'restored_original_function':True,'rebuild_frontend_required':True}))
else:raise ValueError(mode)
