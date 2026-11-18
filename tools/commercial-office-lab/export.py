#!/usr/bin/env python3
"""Export an explicit allowlist of fictitious/sanitized acceptance evidence."""
import hashlib
import json
from pathlib import Path
import re
import shutil

REPO = Path(__file__).resolve().parents[2]
RUNTIME = Path('/Users/joseescobar/Documents/NEXXT/.local/l2-20261108')
OUT = REPO / 'docs/app-mapeo-2/fase-2'
state = json.loads((RUNTIME / 'lab.json').read_text())
assert state['purpose'] == 'APP_MAPEO_PHASE_2_DISPOSABLE' and state['repo'] == str(REPO)
assert state['origin'] == 'http://127.0.0.1:5221'
def sanitize(text):
    for value in state['secrets'].values():
        text = text.replace(value, '[REDACTED]')
    return re.sub(r'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+', '[JWT REDACTED]', text)
for folder in ['evidencias', 'resultados']:
    (OUT / folder).mkdir(parents=True, exist_ok=True)
shots = [
 'office-desktop-map.png', 'office-desktop-dashboard.png', 'office-empty-filters.png',
 'office-field-denied.png', 'office-filtered-state.png', 'office-galapagos-detail.png',
 'office-mobile-map.png', 'office-mobile-filters.png', 'office-mobile-detail.png',
 'office-mobile-tooltip.png', 'office-width-320-map.png', 'office-width-768-map.png',
 'office-private-photo-desktop.png', 'office-query-error.png',
 'office-live-563-top.jpg', 'office-live-563-map.jpg',
 'online-history-private-photo.png', 'offline-pending.png', 'offline-after-reload.png',
]
for name in shots:
    source = RUNTIME / 'evidence' / name
    if source.is_file():
        shutil.copyfile(source, OUT / 'evidencias' / name)
logs = ['unit-tests', 'api-tests', 'browser-tests', 'lint', 'build-main', 'build-auth',
        'build-commercial-preview', 'build-operational', 'build-lab', 'performance',
        'preservation', 'taste-lint', 'taste-inspect', 'tooltip-regression', 'recovery-start', 'recovery-services']
for name in logs:
    source = RUNTIME / (name + '.log')
    assert source.is_file(), 'Missing result: ' + name
    (OUT / 'resultados' / (name + '.txt')).write_text(sanitize(source.read_text()))
for name in ['performance-result.json', 'performance-before-result.json', 'preservation-result.json',
             'office-api-evidence.json', 'impeccable-detect.json', 'live-osm-evidence.json', 'backup-result.json']:
    (OUT / 'resultados' / name).write_text(sanitize((RUNTIME / name).read_text()))
(OUT / 'resultados/taste-direction.json').write_text((REPO / '.taste-skill/direction.json').read_text())
(OUT / 'FINISH_REVIEW.md').write_text(sanitize((RUNTIME / 'finish-review.md').read_text()))
if (RUNTIME / 'finish-verdict.md').is_file():
    (OUT / 'FINISH_VERDICT.md').write_text(sanitize((RUNTIME / 'finish-verdict.md').read_text()))
final = json.loads((RUNTIME / 'final-state.json').read_text())
final['automated_evidence'] = {
 'unit_tests': {'passed': 273, 'files': 17, 'log': 'resultados/unit-tests.txt'},
 'real_http_tests': {'passed': 35, 'files': 2, 'log': 'resultados/api-tests.txt'},
 'browser_tests': {'passed': 9, 'log': 'resultados/browser-tests.txt'},
 'osm_automated_tiles_blocked': True, 'real_osm_verified_in_native_browser': True,
 'physical_gps_camera_accepted': False,
}
assert '273 passed' in (RUNTIME / 'unit-tests.log').read_text()
assert '35 passed' in (RUNTIME / 'api-tests.log').read_text()
assert '9 passed' in (RUNTIME / 'browser-tests.log').read_text()
(OUT / 'VERIFICACION.json').write_text(json.dumps(final, indent=2) + '\n')
manifest = {}
for path in sorted(OUT.rglob('*')):
    if path.is_file() and path.name != 'EVIDENCIAS_SHA256.json':
        content = path.read_bytes()
        assert not any(value.encode() in content for value in state['secrets'].values())
        manifest[str(path.relative_to(OUT))] = {'bytes': len(content), 'sha256': hashlib.sha256(content).hexdigest()}
(OUT / 'EVIDENCIAS_SHA256.json').write_text(json.dumps(manifest, indent=2) + '\n')
print(json.dumps({'exported_files': len(manifest), 'directory': str(OUT), 'credentials_exported': False}))
