#!/usr/bin/env python3
"""Export an explicit evidence allowlist; never lab config, vault, tokens or database dumps."""
from pathlib import Path
import hashlib
import json
import re
import shutil

repo = Path(__file__).resolve().parents[2]
runtime = Path('/Users/joseescobar/Documents/NEXXT/.local/l3-20261109')
out = repo / 'docs/app-mapeo-2/fase-3/evidencias'
out.mkdir(parents=True, exist_ok=True)
allowed = {
    'final-state.json': 'estado-final.json',
    'preservation-result.json': 'preservacion.json',
    'security-scan.json': 'escaneo-seguridad.json',
    'recovery-result.json': 'restauracion-integridad.json',
    'recovery-functional.json': 'restauracion-funcional.json',
    'source/api-evidence.json': 'api-comercial.json',
    'source/office-api-evidence.json': 'api-oficina.json',
    'source/pilot-api-evidence.json': 'api-identidad-catalogos.json',
    'source/browser-evidence.json': 'navegador-comercial.json',
    'source/taste-inspect/report.json': 'inspector-visual.json',
    'detect.json': 'detector-avisos-originales.json',
    'finish-review.md': 'revision-visual-independiente.md',
    'design-lint.log': 'diseno-lint.txt',
    'inspect.log': 'diseno-inspector.txt',
    'source/unit-tests.log': 'pruebas-unitarias.txt',
    'source/api-tests.log': 'pruebas-api.txt',
    'source/browser-tests.log': 'pruebas-navegador.txt',
    'source/browser-fix.log': 'regresion-aviso-sincronizacion.txt',
    'source/lint.log': 'lint.txt',
    'source/build.log': 'build-base.txt',
    'source/build-auth.log': 'build-auth.txt',
    'source/build-commercial-preview.log': 'build-commercial-preview.txt',
    'source/build-operational.log': 'build-operational.txt',
    'source/build-pilot.log': 'build-pilot.txt',
    'restore/build.log': 'build-restauracion.txt',
    'restore/browser.log': 'navegador-restauracion.txt',
    'restore/functional.log': 'funcional-restauracion.txt',
    'recovery-resume.log': 'restauracion-ejecucion.txt',
}
for source, target in allowed.items():
    path = runtime / source
    assert path.is_file(), 'Missing required evidence: ' + source
    text = path.read_text()
    assert not re.search(r'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+', text), source
    text = re.sub(r'\x1b\[[0-9;]*m', '', text)
    (out / target).write_text(text)
captures = out / 'capturas'
captures.mkdir(exist_ok=True)
for path in sorted((runtime / 'source/evidence').glob('*.png')):
    shutil.copyfile(path, captures / path.name)
shutil.copyfile(runtime / 'restore/evidence/pilot-recovery-private-photo.png', captures / 'restauracion-foto-privada.png')
inspector = out / 'inspector'
inspector.mkdir(exist_ok=True)
for path in sorted((runtime / 'source/taste-inspect').glob('*.jpg')):
    shutil.copyfile(path, inspector / path.name)
manifest = {str(path.relative_to(out)): hashlib.sha256(path.read_bytes()).hexdigest()
            for path in sorted(out.rglob('*')) if path.is_file() and path.name != 'SHA256.json'}
(out / 'SHA256.json').write_text(json.dumps(manifest, indent=2) + '\n')
print(json.dumps({'exported_files': len(manifest), 'path': str(out), 'secrets_or_backups_exported': False}))
