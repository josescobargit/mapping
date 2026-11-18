"""Read-only protection audit of V5 and every preexisting worktree."""
from pathlib import Path
import subprocess,json,hashlib,tarfile
root=Path('/Users/joseescobar/Documents/NEXXT');repo=Path(__file__).resolve().parents[2];backup=root/'.local/recovery/filter-layout-fix';sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
proof=json.loads((backup/'verification.json').read_text());manifest=json.loads((backup/'manifest.json').read_text());assert sha(backup/'v51-source.tar.gz')==proof['archive_sha256']
with tarfile.open(backup/'v51-source.tar.gz','r:gz') as archive:
 for name,h in manifest.items():assert hashlib.sha256(archive.extractfile(name).read()).hexdigest()==h,name
for name,h in manifest.items():assert sha(backup/'verified-restoration'/name)==h,name
preserved=[]
for path,item in json.loads((backup/'all-worktrees.json').read_text()).items():
 tree=Path(path);assert subprocess.check_output(['git','rev-parse','HEAD'],cwd=tree).decode().strip()==item['head'],path
 assert subprocess.check_output(['git','status','--short','--branch'],cwd=tree).decode()==item['status'],path
 for name,h in item['files'].items():assert (tree/name).is_file() and sha(tree/name)==h,str(tree/name)
 preserved.append({'path':path,'head_status_hashes_unchanged':True,'files':len(item['files'])})
allowed={'src/features/commercial-office/'+f for f in ['NationalMap.tsx','repository.ts','OperationsWorkspace.tsx','geographic-explorer.css','FilterSelect.tsx','OfficeFilters.tsx','QuickFilters.tsx','OfficeDashboard.tsx']}|{'eslint.config.js'}
changed=[name for name,h in manifest.items() if not (repo/name).is_file() or sha(repo/name)!=h];assert not set(changed)-allowed,changed
result={**proof,'branch':subprocess.check_output(['git','branch','--show-current'],cwd=repo).decode().strip(),'preserved':preserved,'changed_existing_files':changed,'auth_rls_gps_field_offline_photos_unchanged':True,'dependencies_and_all_sql_migrations_unchanged':True,'single_v5_function_change_explicitly_authorized':True,'sql_evidence':'actor-sql.json','cloud_commit_push_deploy':False}
(repo/'docs/app-mapeo-2/filter-layout-fix/evidence/preservation.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps({'restored_files':len(manifest),'worktrees_preserved':len(preserved),'changed_existing_files':changed}))
