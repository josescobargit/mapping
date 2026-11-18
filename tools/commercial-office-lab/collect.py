#!/usr/bin/env python3
"""Collect sanitized, read-only acceptance state from this exact Phase 2 lab."""
import datetime
import hashlib
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import urllib.request

sys.dont_write_bytecode = True
REPO = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('office_lab', REPO / 'tools/commercial-office-lab/control.py')
lab = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lab)
state = lab.load()
lab.verify(state)
counts = json.loads(lab.sql(state, """
SELECT json_build_object(
 'pharmacies',(SELECT count(*) FROM public.commercial_pharmacies),
 'located',(SELECT count(*) FROM public.commercial_pharmacies WHERE latitude IS NOT NULL AND longitude IS NOT NULL),
 'visits',(SELECT count(*) FROM public.commercial_visits),
 'reviews',(SELECT count(*) FROM public.commercial_reviews),
 'photos',(SELECT count(*) FROM public.commercial_photos),
 'auth_users',(SELECT count(*) FROM auth.users),
 'core_migrations',(SELECT count(*) FROM private.schema_migrations),
 'storage_migrations',(SELECT count(*) FROM private.m04_storage_migrations)
);
"""))
services = [json.loads(line) for line in lab.compose(state, ['ps', '--format', 'json']).stdout.splitlines() if line]
assert len(services) == 5 and all(row['State'] == 'running' and row['Health'] == 'healthy' for row in services)
assert urllib.request.urlopen(state['origin'], timeout=5).status == 200
baseline = json.loads((lab.RUNTIME / 'phase1-1-baseline.json').read_text())
original = REPO.parent / 'app-mapeo-2-fase-1'
assert all((original / name).is_file() and hashlib.sha256((original / name).read_bytes()).hexdigest() == digest
           for name, digest in baseline['files'].items())
def git(path, *args):
    return subprocess.check_output(['git', *args], cwd=path, text=True).strip()
main = Path('/Users/joseescobar/Documents/NEXXT')
rc2 = REPO.parent / 'app-mapeo-functional-rc2'
assert git(main, 'status', '--porcelain') == '' and git(rc2, 'status', '--porcelain') == ''
assert git(original, 'rev-parse', 'HEAD') == baseline['head']
result = {
 'recorded_at': datetime.datetime.now(datetime.timezone.utc).isoformat(),
 'purpose': state['purpose'], 'run_id': state['run_id'], 'origin': state['origin'],
 'engine_id': state['engine_id'], 'project': state['project'],
 'branch': git(REPO, 'branch', '--show-current'), 'head': git(REPO, 'rev-parse', 'HEAD'),
 'counts': counts, 'services': [{k: row.get(k) for k in ['Service', 'State', 'Health', 'Ports']} for row in services],
 'gateway_http': 200, 'original_files_unchanged': len(baseline['files']),
 'main_head': git(main, 'rev-parse', 'HEAD'), 'main_clean': True,
 'rc2_head': git(rc2, 'rev-parse', 'HEAD'), 'rc2_clean': True,
 'phase1_1_head_unchanged': True, 'no_commit_push_deployment': True,
 'private_backup_available': (lab.RUNTIME / 'backup-result.json').is_file(),
 'production_ready': False, 'field_ready': False,
}
lab.private_json(lab.RUNTIME / 'final-state.json', result)
print(json.dumps(result, indent=2))
