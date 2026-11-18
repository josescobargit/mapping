from pathlib import Path
import hashlib,json,subprocess,datetime
root=Path('/Users/joseescobar/Documents/NEXXT');out=root/'.local/visual-refresh-20261110';baseline=json.loads((out/'source-baseline.json').read_text());source=Path(baseline['source']);repo=Path(__file__).resolve().parents[2]
def git(p,*args):return subprocess.check_output(['git',*args],cwd=p,text=True).strip()
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
assert git(source,'branch','--show-current')==baseline['branch'] and git(source,'rev-parse','HEAD')==baseline['head']
for n,h in baseline['files'].items():assert (source/n).is_file() and digest(source/n)==h,n
allowed={'eslint.config.js','src/features/auth/environment.ts','tests/environment.test.tsx','src/features/commercial-office/OperationsWorkspace.tsx','src/features/commercial-office/NationalMap.tsx','src/features/commercial-office/PharmacyDetail.tsx','tools/cloud/prepare.mjs','tools/cloud/migrations.mjs','tools/cloud/secrets.mjs','DESIGN.md','.impeccable/design.json','.impeccable/surfaces/src-features-commercial-office.md'}
changes=[];protected=0
for n,h in baseline['files'].items():
 assert (repo/n).is_file(),n
 if digest(repo/n)!=h:
  assert n in allowed or n.startswith('.taste-skill/'),f'Unexpected edit: {n}'
  changes.append(n)
 else:protected+=1
prior=[]
for item in baseline['worktrees']:
 p=Path(item['path']);assert git(p,'rev-parse','HEAD')==item['head'] and git(p,'branch','--show-current')==item['branch'];assert git(p,'status','--porcelain')==item['status'],str(p)
 prior.append({'name':p.name,'head_unchanged':True,'git_state_unchanged':True})
assert git(repo,'branch','--show-current')=='codex/app-mapeo-2-visual-refresh' and git(repo,'rev-parse','HEAD')==baseline['head']
archive=out/'admin-map-ux-recovery.tar.gz';assert digest(archive)==baseline['archive_sha256']
result={'at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'base_source_files_preserved':len(baseline['files']),'inherited_files_unchanged_in_new_branch':protected,'intentional_changed_paths':changes,'field_offline_server_sql_api_unchanged':True,'prior_worktrees':prior,'recovery_sha256':baseline['archive_sha256'],'cloud_writes':False,'cloud_deployments':False,'commits_created':False,'push_performed':False}
(out/'preservation-result.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))
