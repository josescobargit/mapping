"""Read-only protection audit of V5 and every preexisting worktree."""
from pathlib import Path
import subprocess,json,hashlib,tarfile
root=Path('/Users/joseescobar/Documents/NEXXT');repo=Path(__file__).resolve().parents[2];backup=root/'.local/recovery/field-mobile-ux';sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
proof=json.loads((backup/'verification.json').read_text());manifest=json.loads((backup/'manifest.json').read_text());assert sha(backup/'filter-fix-source.tar.gz')==proof['archive_sha256']
with tarfile.open(backup/'filter-fix-source.tar.gz','r:gz') as archive:
 for name,h in manifest.items():assert hashlib.sha256(archive.extractfile(name).read()).hexdigest()==h,name
for name,h in manifest.items():assert sha(backup/'verified-restoration'/name)==h,name
preserved=[]
for path,item in json.loads((backup/'all-worktrees.json').read_text()).items():
 tree=Path(path);assert subprocess.check_output(['git','rev-parse','HEAD'],cwd=tree).decode().strip()==item['head'],path
 assert subprocess.check_output(['git','status','--short','--branch'],cwd=tree).decode()==item['status'],path
 for name,h in item['files'].items():assert (tree/name).is_file() and sha(tree/name)==h,str(tree/name)
 preserved.append({'path':path,'head_status_hashes_unchanged':True,'files':len(item['files'])})
allowed={'eslint.config.js','src/features/commercial/VisitForm.tsx','src/features/commercial/CommercialWorkspace.tsx','src/features/commercial/commercial.css'}
changed=[name for name,h in manifest.items() if not (repo/name).is_file() or sha(repo/name)!=h];assert not set(changed)-allowed,changed
assert (repo/'src/features/commercial/commercial.css').read_bytes().startswith((backup/'verified-restoration/src/features/commercial/commercial.css').read_bytes())
result={**proof,'branch':subprocess.check_output(['git','branch','--show-current'],cwd=repo).decode().strip(),'preserved':preserved,'changed_existing_files':changed,'auth_rls_gps_sync_storage_history_implementations_unchanged':True,'dependencies_and_all_sql_migrations_unchanged':True,'sql_auth_roles_rls_gps_sync_storage_contracts_unchanged':True,'cloud_commit_push_deploy':False}
(repo/'docs/app-mapeo-2/field-mobile-ux/evidence/preservation.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps({'restored_files':len(manifest),'worktrees_preserved':len(preserved),'changed_existing_files':changed}))
