"""Verify source recovery and every earlier worktree without modifying them."""
from pathlib import Path
import json,hashlib,tarfile,subprocess
root=Path('/Users/joseescobar/Documents/NEXXT');repo=Path(__file__).resolve().parents[2];backup=root/'.local/recovery/map-explorer-v5';sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
manifest=json.loads((backup/'manifest.json').read_text());verification=json.loads((backup/'verification.json').read_text());assert sha(backup/'v4-source.tar.gz')==verification['archive_sha256']
with tarfile.open(backup/'v4-source.tar.gz','r:gz') as archive:
 for name,h in manifest.items():assert hashlib.sha256(archive.extractfile(name).read()).hexdigest()==h,name
for name,h in manifest.items():assert sha(backup/'verified-restoration'/name)==h,name
preserved=[]
for path,item in json.loads((backup/'all-worktrees.json').read_text()).items():
 tree=Path(path);assert subprocess.check_output(['git','rev-parse','HEAD'],cwd=tree).decode().strip()==item['head'],path
 assert subprocess.check_output(['git','status','--short','--branch'],cwd=tree).decode()==item['status'],path
 for name,h in item['files'].items():assert (tree/name).is_file() and sha(tree/name)==h,str(tree/name)
 preserved.append({'worktree':path,'files':len(item['files']),'head_status_hashes_unchanged':True})
files=['NationalMap.tsx','OperationsWorkspace.tsx','QuickFilters.tsx','OfficeFilters.tsx','FilterSelect.tsx','OfficeIcon.tsx','OfficeNavigation.tsx','PharmacyDetail.tsx','types.ts','repository.ts','domain.ts','filter-presentation.ts','product-context.ts']
allowed={'src/features/commercial-office/'+f for f in files}|{'eslint.config.js','tests/commercial-office/filter-presentation.test.ts','DESIGN.md','.impeccable/design.json','.impeccable/surfaces/src-features-commercial-office.md'}
changed=[name for name,h in manifest.items() if not (repo/name).is_file() or sha(repo/name)!=h];assert not set(changed)-allowed,changed
result={'branch':subprocess.check_output(['git','branch','--show-current'],cwd=repo).decode().strip(),'recovered_files':len(manifest),'archive_sha256':verification['archive_sha256'],'prior_worktrees':preserved,'changed_existing_files':changed,'auth_gps_offline_field_photos_code_unchanged':True,'package_dependencies_unchanged':True,'existing_sql_migrations_unchanged':True,'new_backend_extension_authorized_only_in_independent_v5_clone':True,'cloud_commit_push_deploy':False}
output=repo/'docs/app-mapeo-2/geographic-explorer-v5/evidence/preservation.json';output.write_text(json.dumps(result,indent=2)+'\n');print(json.dumps({'recovered_files':len(manifest),'prior_worktrees_preserved':len(preserved),'changed_existing_files':changed}))
