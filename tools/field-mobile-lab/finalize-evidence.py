from pathlib import Path
import json,hashlib,shutil,re
repo=Path(__file__).resolve().parents[2];root=Path('/Users/joseescobar/Documents/NEXXT');runtime=root/'.local/field-mobile-ux';backup=root/'.local/recovery/field-mobile-ux';out=repo/'docs/app-mapeo-2/field-mobile-ux';e=out/'evidence';sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert '34 passed' in Path('/tmp/mapeo-field-browser-complete.txt').read_text()
assert '2 passed' in Path('/tmp/mapeo-field-offline-photo-final.txt').read_text()
assert '317 passed' in Path('/tmp/mapeo-field-unit.txt').read_text()
assert not Path('/tmp/mapeo-field-typecheck.txt').read_text().strip()
assert 'error' not in Path('/tmp/mapeo-field-lint.txt').read_text().lower()
for name in ['audit-before','selection-audit','baseline-functional','unit','typecheck','lint','build','browser-complete','offline-photo-final','review-focus','security','schema','preservation','rollback-check']:
 p=Path('/tmp/mapeo-field-'+name+'.txt')
 if p.exists():shutil.copy2(p,e/(name+'.txt'))
shutil.copy2('/tmp/mapeo-field-detector.json',e/'design-detector.json')
shutil.copy2(runtime/'browser-results.json',e/'offline-photo-browser-results.json')
clone=json.loads((runtime/'backend/clone-verified.json').read_text());(e/'clone-summary.json').write_text(json.dumps({k:v for k,v in clone.items() if k!='source_tables'},indent=2)+'\n')
validation={'unit_tests_passed':317,'unique_browser_cases_passed':34,'complete_run':'browser-complete.txt','enhanced_offline_photo_rerun_passed':2,'enhanced_rerun_counts_as_same_cases':True,'widths':[320,375,390,430,768],'keyboard_validation':'Reduced layout viewport and synthetic visualViewport; no physical keyboard','physical_phones_tested':False,'security_checks':len(json.loads((e/'security.json').read_text())['checks']),'admin_png_comparisons':json.loads((e/'admin-visual.json').read_text()),'schema_protection':json.loads((e/'schema-protection.json').read_text()),'preserved_worktrees':14,'backup_files':1979,'user_design_approval_pending':True,'commit_push_deploy_or_cloud_changes':False}
(e/'validation.json').write_text(json.dumps(validation,indent=2)+'\n')
manifest=json.loads((backup/'manifest.json').read_text());changed=[name for name,h in manifest.items() if not (repo/name).is_file() or sha(repo/name)!=h]
allowed={'eslint.config.js','src/features/commercial/CommercialWorkspace.tsx','src/features/commercial/VisitForm.tsx','src/features/commercial/commercial.css'};assert set(changed)==allowed,changed
new=[str(p.relative_to(repo)) for folder in ['src/features/commercial','tools/field-mobile-lab','docs/app-mapeo-2/field-mobile-ux','.impeccable/surfaces'] for p in (repo/folder).rglob('*') if p.is_file() and str(p.relative_to(repo)) not in manifest]
items={name:{'kind':'modified','sha256':sha(repo/name)} for name in changed};items.update({name:{'kind':'new','sha256':sha(repo/name)} for name in sorted(set(new)) if Path(name).name not in ['ARCHIVOS.md','changes.json','artifacts-sha256.json']})
(e/'changes.json').write_text(json.dumps(items,indent=2)+'\n')
lines=['# Archivos de esta ronda','','Base: respaldo íntegro de1979archivos de `codex/app-mapeo-2-filter-layout-fix`. Solo3archivos UI existentes y configuración de herramientas modificados. No es la comparación contra el HEAD heredado.','','## Existentes modificados','']+['- `'+name+'`' for name in changed]+['','## Nuevos','']+['- `'+name+'`' for name in sorted(set(new))]+['','La propia lista y los manifiestos de evidencia se regeneran al finalizar. `evidence/changes.json` contiene hashes de código y documentos, con exclusión de los manifiestos que se referencian a sí mismos.']
(out/'ARCHIVOS.md').write_text('\n'.join(lines)+'\n')
# Reviewable source/evidence must never contain privileged lab secret values.
lab=json.loads((runtime/'backend/lab.json').read_text());private=[v.encode() for k,v in lab['secrets'].items() if k!='anon_key' and isinstance(v,str) and len(v)>12]
for name in set(new)|set(changed):
 p=repo/name
 assert not any(value in p.read_bytes() for value in private),'Private lab secret in '+name
(e/'artifacts-sha256.json').write_text(json.dumps({str(p.relative_to(e)):sha(p) for p in e.rglob('*') if p.is_file() and p.name!='artifacts-sha256.json'},indent=2)+'\n')
print(json.dumps({'modified_existing':changed,'new_files':len(set(new)),'unit_tests':317,'browser_cases':34,'offline_photo_rerun':2,'private_secrets_absent':True}))
