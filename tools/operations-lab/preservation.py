from pathlib import Path
import hashlib,json,subprocess,datetime
root=Path('/Users/joseescobar/Documents/NEXXT');out=root/'.local/admin-map-ux-20261110';baseline=json.loads((out/'source-baseline.json').read_text());source=Path(baseline['source']);repo=Path(__file__).resolve().parents[2]
def git(p,*args):return subprocess.check_output(['git',*args],cwd=p,text=True).strip()
assert git(source,'branch','--show-current')==baseline['branch'] and git(source,'rev-parse','HEAD')==baseline['head']
assert all((source/n).is_file() and hashlib.sha256((source/n).read_bytes()).hexdigest()==h for n,h in baseline['files'].items())
field=[n for n in baseline['files'] if n.startswith(('src/features/commercial/','src/features/offline/')) or n in ['src/features/auth/controller.ts','src/features/auth/client.ts']]
assert all(hashlib.sha256((repo/n).read_bytes()).hexdigest()==baseline['files'][n] for n in field)
checks=[]
for path,head in [(root,'44ea862cdca5f5dd78646b9a62933f55fd75c4ef'),(root/'.local/git-delivery/app-mapeo-functional-rc2','1e208e7e4fb5e273274bb129d126c92a5a95ce55')]:
 assert git(path,'rev-parse','HEAD')==head and git(path,'status','--porcelain')=='';checks.append({'worktree':path.name,'head':head,'clean':True})
archive=out/'online-pilot-recovery.tar.gz';assert hashlib.sha256(archive.read_bytes()).hexdigest()==baseline['archive_sha256']
assert git(repo,'branch','--show-current')=='codex/app-mapeo-2-admin-map-ux' and git(repo,'rev-parse','HEAD')==baseline['head']
r={'at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'online_source_files_unchanged':len(baseline['files']),'field_offline_files_unchanged':len(field),'prior_checkouts':checks,'archive_sha256':baseline['archive_sha256'],'cloud_writes':False,'cloud_deployments':False,'commits_created':False,'push_performed':False}
(out/'preservation-result.json').write_text(json.dumps(r,indent=2)+'\n');print(json.dumps(r))
