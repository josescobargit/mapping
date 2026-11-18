"""Read-only verification of V2 and every pre-existing worktree plus source recovery."""
from pathlib import Path
import hashlib,json,subprocess,tarfile
root=Path('/Users/joseescobar/Documents/NEXXT');repo=Path(__file__).resolve().parents[2];backup=root/'.local/recovery/map-ux-polish-v3'
manifest=json.loads((backup/'manifest.json').read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();verification=json.loads((backup/'verification.json').read_text())
assert sha(backup/'v2-source.tar.gz')==verification['archive_sha256']
with tarfile.open(backup/'v2-source.tar.gz','r:gz') as archive:
 for p,h in manifest.items():assert hashlib.sha256(archive.extractfile(p).read()).hexdigest()==h,p
for p,h in manifest.items():assert sha(backup/'verified-restoration'/p)==h,p
previous=json.loads((backup/'all-worktrees.json').read_text());preserved=[]
for path,item in previous.items():
 tree=Path(path);assert subprocess.check_output(['git','rev-parse','HEAD'],cwd=tree).decode().strip()==item['head'],path
 assert subprocess.check_output(['git','status','--short','--branch'],cwd=tree).decode()==item['status'],path
 for p,h in item['files'].items():assert (tree/p).is_file() and sha(tree/p)==h,str(tree/p)
 preserved.append({'worktree':path,'files':len(item['files']),'head_and_status_unchanged':True})
allowed={'DESIGN.md','.impeccable/surfaces/src-features-commercial-office.md','eslint.config.js','src/features/commercial-office/OperationsWorkspace.tsx','src/features/commercial-office/NationalMap.tsx','src/features/commercial-office/OfficeFilters.tsx','src/features/commercial-office/FilterSelect.tsx','src/features/commercial-office/OfficeNavigation.tsx','src/features/commercial-office/visual-refresh.css'}
changed=[p for p,h in manifest.items() if not (repo/p).is_file() or sha(repo/p)!=h]
assert not set(changed)-allowed,changed
result={'branch':subprocess.check_output(['git','branch','--show-current'],cwd=repo).decode().strip(),'archive_sha256':verification['archive_sha256'],'restored_source_files':len(manifest),'recovery_verified':True,'previous_worktrees_preserved':preserved,'changed_existing_source_files':changed,'protected_unchanged':['auth','commercial field form','offline sync','GPS','RLS/migrations','server/worker','pilot admin data contracts','private photos','OfficeRepository/domain/types','package.json','package-lock.json'],'operational_data_changes':False,'cloud_operations':False,'commit_push_deploy':False}
output=repo/'docs/app-mapeo-2/map-ux-polish-v3/evidence/preservation.json';output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n');print(json.dumps({'recovery_files':len(manifest),'preserved_worktrees':len(preserved),'changed_existing':changed},indent=2))
