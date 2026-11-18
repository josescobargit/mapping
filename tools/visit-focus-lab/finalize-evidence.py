from pathlib import Path
import hashlib,json,re,shutil,subprocess
repo=Path(__file__).resolve().parents[2];runtime=Path('/Users/joseescobar/Documents/NEXXT/.local/field-visit-refinement');out=repo/'docs/app-mapeo-2/field-visit-refinement/evidence'
report=json.loads((runtime/'browser-results.json').read_text());stats=report['stats'];assert stats['expected']==42 and stats['unexpected']==0 and stats['flaky']==0 and stats['skipped']==0,stats
cases=[]
def walk(suite):
 for spec in suite.get('specs',[]):
  for test in spec['tests']:
   assert test['status']=='expected'
   cases.append({'name':spec['title'],'project':test['projectName'],'results':[{'status':r['status'],'duration_ms':r['duration']} for r in test['results']]})
 for child in suite.get('suites',[]):walk(child)
for suite in report['suites']:walk(suite)
(out/'browser-results.json').write_text(json.dumps({'stats':stats,'tests':cases},indent=2)+'\n')
units=Path('/tmp/mapeo-visit-unit.txt').read_text();assert re.search(r'Tests\s+317 passed',units)
assert Path('/tmp/mapeo-visit-typecheck.txt').read_text()==''
lint=Path('/tmp/mapeo-visit-lint.txt').read_text();assert 'problems' not in lint and 'warning' not in lint
visual=json.loads((out/'visual-qa.json').read_text());assert len(visual)==10
for item in visual:
 assert item['lastReviewTextReachable'] and not item['horizontalOverflow'] and item['fieldFont']=='16px' and item['reviewMentionsAttachedPhoto']
 assert all(v['height']>=44 for v in item['controlBoxes']) and item['save']['height']>=44 and item['hoverContrast']['ratio']>=4.5
admin=json.loads((out/'admin-visual.json').read_text());assert len(admin)==2 and all(i['identicalPng'] and i['newCommercialQueryInAfter']==0 for i in admin)
security=json.loads((out/'security.json').read_text());assert security['complete'] and len(security['checks'])==18
schema=json.loads((out/'schema-protection.json').read_text());assert schema['functions_bodies_owners_acls_identical']==221 and schema['policies_identical']==203 and schema['table_owners_acls_rls_identical']==99
protection=json.loads((out/'preservation.json').read_text());assert len(protection['preserved'])==15 and protection['restored_files']==2042
rollback=json.loads(Path('/tmp/mapeo-visit-rollback.txt').read_text());assert rollback['no_changes_made']
(out/'rollback-check.json').write_text(json.dumps(rollback,indent=2)+'\n')
for name in ['unit','lint','typecheck','final-build','final-browser']:
 shutil.copyfile('/tmp/mapeo-visit-'+name+'.txt',out/(name+'.txt'))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assets={str(p.relative_to(repo/'.local/dist-visit-refinement')):sha(p) for p in (repo/'.local/dist-visit-refinement').rglob('*') if p.is_file()}
(out/'release-build.json').write_text(json.dumps({'origin':'https://127.0.0.1:5485','files':assets},indent=2)+'\n')
branch=subprocess.check_output(['git','branch','--show-current'],cwd=repo).decode().strip();head=subprocess.check_output(['git','rev-parse','HEAD'],cwd=repo).decode().strip();assert branch=='codex/app-mapeo-2-field-visit-refinement' and head=='c7787e0ec415e6d357f1d3a8d4936f53378b618e'
(out/'VALIDACION.md').write_text('''# Validación final

Resultado: **317/317 pruebas unitarias y 42/42 recorridos de navegador aprobados**, sin omisiones ni reintentos flaky. TypeScript, ESLint y build terminan correctamente. El build conserva avisos heredados de tamaño de bundle e importación dinámica; no afectan esta reorganización y no se cambió la división de módulos administrativos.

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Unitarias | 25 archivos, 317 pruebas | unit.txt |
| Navegadores | 21 recorridos por motor, 42 total | browser-results.json, final-browser.txt |
| Tamaños | 320/375/390/430/768 × Chromium/WebKit | visual-qa.json, review-layout-*.json |
| Scroll y acciones | Final del resumen alcanzable; Guardar de 44 px visible | visual-qa.json |
| Selectores | 50 px reales en ambos motores, campos a 16 px | visual-qa.json |
| Contraste primario hover | 9.53:1 | visual-qa.json |
| Identificación | 31 UUID accesibles, hasta tres coincidencias, sin saltos 25/3 | identification-*.json |
| Repetición de visita | Dos UUID/fechas/GPS distintos, misma farmacia, maestro intacto | repeat-visit-*.json |
| Offline y fotos | Pendientes/bytes sobreviven recarga y cierre; reintento deja un UUID servidor; SHA privado idéntico | offline-reopen-*.json |
| Administración | PNG idénticos en 1440/390, sin consultas comerciales adicionales | admin-visual.json |
| Permisos/fotos | 18 controles de acceso y privacidad | security.json |
| SQL/RLS/ACL | 221 funciones, 203 políticas, 99 tablas idénticas al V5 | schema-protection.json |
| Respaldo | 2042 archivos restaurados y verificados | preservation.json |
| Otros worktrees | 15 HEAD/estados/hashes intactos | preservation.json |
| Reversión | Verificación sin ejecutar restauración | rollback-check.json |
| Cambio revisable | Diff respecto del respaldo de esta ronda | ui-changes.patch |
| Entrega | Hashes del código y del paquete servido | release-code.json, release-build.json |

## Reproducción

Desde el worktree de esta ronda, con el backend móvil existente en 5255 y ambos servidores locales activos:

```sh
npx tsc -b
npm run lint
npm test
node tools/visit-focus-lab/build.mjs
PLAYWRIGHT_BROWSERS_PATH=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/browsers npx playwright test --config tools/visit-focus-lab/playwright.config.ts
PLAYWRIGHT_BROWSERS_PATH=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/browsers node tools/visit-focus-lab/inspect.mjs
node tools/visit-focus-lab/admin-visual.mjs
node tools/visit-focus-lab/security.mjs
python3 tools/visit-focus-lab/schema-protection.py
python3 tools/visit-focus-lab/preservation.py
python3 tools/visit-focus-lab/rollback-ui.py
```

No reconstruir mientras se prueba recuperación PWA: terminar el paquete antes de ejecutar los recorridos. Las pruebas escriben exclusivamente registros ficticios en el backend móvil 5255; no usan Cloud ni el backend administrativo 5253. No reinstalan dependencias.

## Límites

WebKit/iPhone y Chromium/Android son emulaciones. GPS y fotos de prueba son ficticios. No se verificaron cámara/GPS real, teclado físico, VoiceOver/TalkBack ni operación de calle. El cierre de pestaña conserva IndexedDB pero requiere reingreso online; Auth no se alteró. No hubo commit, push, publicación ni cambios de SQL.
''')
print(json.dumps({'unit':317,'browser':stats['expected'],'visual_scenarios':len(visual),'security':len(security['checks']),'protected_worktrees':len(protection['preserved']),'build_files':len(assets),'complete':True}))
