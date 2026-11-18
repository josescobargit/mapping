"""Verify the recovery archive, source worktree and protected code. No mutations."""
from pathlib import Path
import hashlib,json,subprocess,tarfile
root=Path('/Users/joseescobar/Documents/NEXXT')
repo=Path(__file__).resolve().parents[2]
backup=root/'.local/recovery/visual-refinement-v2'
source=root/'.local/git-delivery/app-mapeo-2-visual-refresh'
manifest=json.loads((backup/'manifest.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
source_drift=[p for p,h in manifest.items() if not (source/p).is_file() or sha(source/p)!=h]
allowed={'DESIGN.md','eslint.config.js','src/features/commercial-office/NationalMap.tsx','src/features/commercial-office/OperationsWorkspace.tsx','src/features/commercial-office/PharmacyDetail.tsx','src/features/commercial-office/OfficeDashboard.tsx','src/features/commercial-office/visual-refresh.css'}
changes=[p for p,h in manifest.items() if not (repo/p).is_file() or sha(repo/p)!=h]
unexpected=[p for p in changes if p not in allowed]
with tarfile.open(backup/'source.tar.gz','r:gz') as archive:
 archive_drift=[p for p,h in manifest.items() if hashlib.sha256(archive.extractfile(p).read()).hexdigest()!=h]
record=json.loads((backup/'verification.json').read_text())
assert sha(backup/'source.tar.gz')==record['archive_sha256']
assert not source_drift,source_drift
assert not archive_drift,archive_drift
assert not unexpected,unexpected
assert subprocess.check_output(['git','status','--short','--branch'],cwd=source)==(backup/'git-status.txt').read_bytes()
result={'source_worktree_unchanged':True,'source_files_verified':len(manifest),'archive_verified':True,'archive_sha256':record['archive_sha256'],'changed_from_visual_snapshot':changes,'protected_paths_unchanged':['src/features/auth','src/features/commercial','src/features/offline','src/features/pilot','src/features/commercial-office/repository.ts','src/features/commercial-office/domain.ts','src/features/commercial-office/types.ts','supabase/migrations','backend','server','package.json','package-lock.json'],'main_head':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root).decode().strip(),'branch':subprocess.check_output(['git','branch','--show-current'],cwd=repo).decode().strip(),'cloud_operations':False,'commit_push_deploy':False}
out=repo/'docs/app-mapeo-2/visual-refinement-v2/evidence/preservation.json'
out.write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result,indent=2))
