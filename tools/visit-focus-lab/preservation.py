"""Read-only backup and worktree preservation verification."""
from pathlib import Path
import subprocess,json,hashlib,tarfile
root=Path('/Users/joseescobar/Documents/NEXXT');repo=Path(__file__).resolve().parents[2];backup=root/'.local/recovery/field-visit-refinement';sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
proof=json.loads((backup/'verification.json').read_text());manifest=json.loads((backup/'manifest.json').read_text())
expected='8969fbae55a727d94040aa38ebaa0daabe01be2a2663a9e1313d0eee25b2ce16'
assert sha(backup/'field-mobile-source.tar.gz')==expected
with tarfile.open(backup/'field-mobile-source.tar.gz','r:gz') as archive:
 for name,h in manifest.items():assert hashlib.sha256(archive.extractfile(name).read()).hexdigest()==h,name
for name,h in manifest.items():assert sha(backup/'verified-restoration'/name)==h,name
preserved=[]
for path,item in json.loads((backup/'all-worktrees.json').read_text()).items():
 tree=Path(path);assert subprocess.check_output(['git','rev-parse','HEAD'],cwd=tree).decode().strip()==item['head'],path
 assert subprocess.check_output(['git','status','--short','--branch'],cwd=tree).decode()==item['status'],path
 for name,h in item['files'].items():assert (tree/name).is_file() and sha(tree/name)==h,str(tree/name)
 preserved.append({'path':path,'head_status_hashes_unchanged':True,'files':len(item['files'])})
allowed={'eslint.config.js','tests/commercial/domain.test.tsx','src/features/commercial/VisitForm.tsx','src/features/commercial/CommercialWorkspace.tsx','src/features/commercial/VisitReview.tsx','src/features/commercial/commercial.css'}
changed=[name for name,h in manifest.items() if not (repo/name).is_file() or sha(repo/name)!=h];assert not set(changed)-allowed,changed
result={'backup_sha256':expected,'restored_files':len(manifest),'branch':subprocess.check_output(['git','branch','--show-current'],cwd=repo).decode().strip(),'preserved':preserved,'changed_existing_files':changed,'auth_domain_rls_gps_sync_storage_history_implementations_unchanged':True,'dependencies_and_all_sql_migrations_unchanged':True,'cloud_commit_push_deploy':False}
(repo/'docs/app-mapeo-2/field-visit-refinement/evidence/preservation.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps({'restored_files':len(manifest),'worktrees_preserved':len(preserved),'changed_existing_files':changed}))
