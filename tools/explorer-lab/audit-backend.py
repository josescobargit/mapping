"""Read-only verification that V4's backend remains unchanged by V5."""
from pathlib import Path
import importlib.util,json,hashlib,re
root=Path(__file__).resolve().parents[2]
def module(name,path):
 spec=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
source=module('source',Path('/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-visual-refresh/tools/visual-lab/control.py'));target=module('target',root/'tools/explorer-lab/backend.py');s=source.load();t=target.load();source.verify(s);target.verify(t);assert s['engine_id']!=t['engine_id']
proof=json.loads((target.RUNTIME/'clone-verified.json').read_text());before=json.loads((target.RUNTIME/'functions-before.json').read_text())
functions="SELECT json_agg(json_build_object('schema',n.nspname,'name',p.proname,'owner',r.rolname,'definition',pg_get_functiondef(p.oid)) ORDER BY n.nspname,p.proname) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace JOIN pg_roles r ON r.oid=p.proowner WHERE (n.nspname='private' AND p.proname IN('c21_gate','c21_products')) OR (n.nspname='public' AND p.proname='commercial_office_recent');"
assert json.loads(source.sql(s,functions))==before,'V4 function definitions changed'
parts=[]
for name,original in proof['source_tables'].items():
 if not name.startswith('public.commercial_'):continue
 schema,table=name.split('.');assert re.match(r'^[a-z_]+$',table)
 parts.append("SELECT '"+name+"' AS name,count(*) AS rows,md5(coalesce(string_agg(md5(to_jsonb(x)::text),'' ORDER BY md5(to_jsonb(x)::text)),'')) AS hash FROM \""+schema+'"."'+table+'" x')
current=json.loads(source.sql(s,"SELECT json_object_agg(name,json_build_object('rows',rows,'hash',hash)) FROM ("+' UNION ALL '.join(parts)+') q;'))
for name,value in current.items():assert value==proof['source_tables'][name],name
policies="SELECT coalesce(json_agg(json_build_object('schema',n.nspname,'table',c.relname,'name',p.polname,'permissive',p.polpermissive,'cmd',p.polcmd,'roles',(SELECT array_agg(coalesce(r.rolname,'public') ORDER BY r.rolname) FROM unnest(p.polroles) x LEFT JOIN pg_roles r ON r.oid=x),'using',pg_get_expr(p.polqual,p.polrelid),'check',pg_get_expr(p.polwithcheck,p.polrelid)) ORDER BY n.nspname,c.relname,p.polname),'[]') FROM pg_policy p JOIN pg_class c ON c.oid=p.polrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('public','private','auth','storage');"
a=json.loads(source.sql(s,policies));b=json.loads(target.sql(t,policies));assert a==b,'RLS differs from source'
result={'distinct_engines':True,'clone_tables_initially_verified':proof['tables_verified'],'v4_business_tables_rows_and_hashes_unchanged':len(current),'v4_original_functions_unchanged':True,'rls_policies_identical':len(a),'v5_migration':json.loads((target.RUNTIME/'approved-migration.json').read_text()),'source_backend_mutations':False}
output=root/'docs/app-mapeo-2/geographic-explorer-v5/evidence/backend-preservation.json';output.write_text(json.dumps(result,indent=2)+'\n');print(json.dumps({k:v for k,v in result.items() if k!='v5_migration'}))
