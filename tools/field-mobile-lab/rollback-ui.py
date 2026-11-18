"""Reviewable rollback of the three UI files only; never SQL/Auth/queue data."""
from pathlib import Path
import json,hashlib,subprocess,sys
repo=Path(__file__).resolve().parents[2];root=Path('/Users/joseescobar/Documents/NEXXT');backup=root/'.local/recovery/field-mobile-ux';runtime=root/'.local/field-mobile-ux'
assert str(repo)==str(root/'.local/git-delivery/app-mapeo-2-field-mobile-ux')
assert subprocess.check_output(['git','branch','--show-current'],cwd=repo).decode().strip()=='codex/app-mapeo-2-field-mobile-ux'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();manifest=json.loads((backup/'manifest.json').read_text());release=json.loads((runtime/'release-code.json').read_text())
for name,expected in release.items():
 assert name in ['src/features/commercial/CommercialWorkspace.tsx','src/features/commercial/VisitForm.tsx','src/features/commercial/commercial.css']
 assert sha(repo/name)==expected,'Current UI has later edits; do not overwrite: '+name
 assert sha(backup/'verified-restoration'/name)==manifest[name]
if '--apply' in sys.argv:
 for name in release:(repo/name).write_bytes((backup/'verified-restoration'/name).read_bytes())
 subprocess.run(['node','tools/field-mobile-lab/build.mjs'],cwd=repo,check=True)
 print(json.dumps({'ui_reverted':True,'origin_preserved':'https://127.0.0.1:5481','authentication_sql_sync_and_pending_data_touched':False}))
else:print(json.dumps({'read_only_check':True,'restorable_files':list(release),'apply_requires_explicit_flag':'--apply','no_changes_made':True}))
