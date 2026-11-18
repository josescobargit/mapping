"""Guarded local rollback. Default only checks; --apply restores this round's files."""
from pathlib import Path
import json,hashlib,subprocess,sys
repo=Path(__file__).resolve().parents[2];root=Path('/Users/joseescobar/Documents/NEXXT');backup=root/'.local/recovery/field-visit-refinement';runtime=root/'.local/field-visit-refinement'
assert repo==root/'.local/git-delivery/app-mapeo-2-field-visit-refinement'
assert subprocess.check_output(['git','branch','--show-current'],cwd=repo).decode().strip()=='codex/app-mapeo-2-field-visit-refinement'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();manifest=json.loads((backup/'manifest.json').read_text());release=json.loads((runtime/'release-code.json').read_text())
restored=['eslint.config.js','tests/commercial/domain.test.tsx','src/features/commercial/CommercialWorkspace.tsx','src/features/commercial/VisitForm.tsx','src/features/commercial/VisitReview.tsx','src/features/commercial/commercial.css'];added=['src/features/commercial/FieldIcon.tsx','src/features/commercial/PharmacyIdentifier.tsx']
assert set(release)==set(restored+added)
for name,h in release.items():
 assert sha(repo/name)==h,'Later edits found; refusing overwrite: '+name
 if name in restored:assert sha(backup/'verified-restoration'/name)==manifest[name]
if '--apply' in sys.argv:
 for name in restored:(repo/name).write_bytes((backup/'verified-restoration'/name).read_bytes())
 for name in added:(repo/name).unlink()
 subprocess.run(['node','tools/visit-focus-lab/build.mjs'],cwd=repo,check=True)
 print(json.dumps({'ui_restored':True,'origin_preserved':'https://127.0.0.1:5485','sql_auth_pending_records_photos_untouched':True,'pwa_update':'Reload only after pending sync is confirmed; no forced activation.'}))
else:print(json.dumps({'read_only_check':True,'restorable_files':restored,'new_ui_files_removed_only_with_apply':added,'no_changes_made':True}))
