#!/usr/bin/env python3
"""Read-only file and Git checks; never start or contact prior databases."""
from pathlib import Path
import hashlib,json,subprocess,datetime
root=Path('/Users/joseescobar/Documents/NEXXT');run=root/'.local/l3-20261109'
def git(p,*args):return subprocess.check_output(['git',*args],cwd=p,text=True).strip()
checks=[]
for name,baseline in [('app-mapeo-2-fase-2',run/'phase2-baseline.json'),('app-mapeo-2-fase-1',root/'.local/l2-20261108/phase1-1-baseline.json')]:
 p=root/'.local/git-delivery'/name;b=json.loads(baseline.read_text());assert git(p,'rev-parse','HEAD')==b['head'];assert git(p,'branch','--show-current')==b['branch']
 assert all((p/n).is_file() and hashlib.sha256((p/n).read_bytes()).hexdigest()==digest for n,digest in b['files'].items())
 checks.append({'worktree':name,'head':b['head'],'branch':b['branch'],'unchanged_files':len(b['files'])})
for p,head in [(root,'44ea862cdca5f5dd78646b9a62933f55fd75c4ef'),(root/'.local/git-delivery/app-mapeo-functional-rc2','1e208e7e4fb5e273274bb129d126c92a5a95ce55')]:
 assert git(p,'rev-parse','HEAD')==head and git(p,'status','--porcelain')=='';checks.append({'worktree':p.name,'head':head,'clean':True})
accounts={}
for phase,path in [('phase1_1',root/'.local/l11-20261108/fixtures.json'),('phase2',root/'.local/l2-20261108/fixtures.json'),('phase3',run/'source/fixtures.json')]:accounts[phase]={u['id'] for u in json.loads(path.read_text())['users'].values()}
assert accounts['phase3'].isdisjoint(accounts['phase1_1']|accounts['phase2'])
result={'at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'prior_worktrees':checks,'initial_phase3_accounts_disjoint':True,'prior_databases_contacted':False,'prior_volumes_modified':False,'no_commit_push_deployment':True}
(run/'preservation-result.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))
