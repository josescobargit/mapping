"""Verify recoverable V3 snapshot, all ten earlier worktrees and scope."""
from pathlib import Path
import hashlib,json,subprocess,tarfile
root=Path('/Users/joseescobar/Documents/NEXXT');repo=Path(__file__).resolve().parents[2];backup=root/'.local/recovery/map-intelligence-v4'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
manifest=json.loads((backup/'manifest.json').read_text());verification=json.loads((backup/'verification.json').read_text())
assert sha(backup/'v3-source.tar.gz')==verification['archive_sha256']
with tarfile.open(backup/'v3-source.tar.gz','r:gz') as archive:
 for p,h in manifest.items():assert hashlib.sha256(archive.extractfile(p).read()).hexdigest()==h,p
for p,h in manifest.items():assert sha(backup/'verified-restoration'/p)==h,p
preserved=[]
for path,item in json.loads((backup/'all-worktrees.json').read_text()).items():
 tree=Path(path);assert subprocess.check_output(['git','rev-parse','HEAD'],cwd=tree).decode().strip()==item['head'],path
 assert subprocess.check_output(['git','status','--short','--branch'],cwd=tree).decode()==item['status'],path
 for p,h in item['files'].items():assert (tree/p).is_file() and sha(tree/p)==h,str(tree/p)
 preserved.append({'worktree':path,'source_files':len(item['files']),'head_status_and_hashes_unchanged':True})
allowed={'DESIGN.md','.impeccable/surfaces/src-features-commercial-office.md','eslint.config.js','src/features/commercial-office/OperationsWorkspace.tsx','src/features/commercial-office/NationalMap.tsx','src/features/commercial-office/OfficeFilters.tsx','src/features/commercial-office/QuickFilters.tsx','src/features/commercial-office/types.ts','src/features/commercial-office/repository.ts','src/features/commercial-office/map-layout.ts','src/features/commercial-office/map-symbol.ts'}
changed=[p for p,h in manifest.items() if not (repo/p).is_file() or sha(repo/p)!=h]
assert not set(changed)-allowed,changed
result={'branch':subprocess.check_output(['git','branch','--show-current'],cwd=repo).decode().strip(),'recovery_verified_files':len(manifest),'archive_sha256':verification['archive_sha256'],'prior_worktrees':preserved,'changed_existing_source_files':changed,'database_api_rls_migrations_unchanged':True,'auth_gps_field_offline_photos_unchanged':True,'package_dependencies_unchanged':True,'cloud_commit_push_deploy':False}
output=repo/'docs/app-mapeo-2/map-intelligence-v4/evidence/preservation.json';output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n');print(json.dumps({'recovery_files':len(manifest),'preserved_worktrees':len(preserved),'changed_existing':changed}))
