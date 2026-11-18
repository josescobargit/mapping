#!/usr/bin/env python3
"""Read-only final state from the two guarded Phase 3 engines; no secrets exported."""
import datetime
import importlib.util
import json
import os
from pathlib import Path
import ssl
import subprocess
import urllib.request

repo = Path(__file__).resolve().parents[2]
runtime = Path('/Users/joseescobar/Documents/NEXXT/.local/l3-20261109')
targets = {}
query = """SELECT json_build_object(
 'users',(SELECT count(*) FROM auth.users),
 'ready_accounts',(SELECT count(*) FROM private.pilot_accounts WHERE state='ready'),
 'pharmacies',(SELECT count(*) FROM public.commercial_pharmacies),
 'visits',(SELECT count(*) FROM public.commercial_visits),
 'reviews',(SELECT count(*) FROM public.commercial_reviews),
 'photos',(SELECT count(*) FROM public.commercial_photos),
 'storage_objects',(SELECT count(*) FROM storage.objects),
 'application_migrations',(SELECT count(*) FROM private.schema_migrations),
 'storage_migrations',(SELECT count(*) FROM private.m04_storage_migrations),
 'private_bucket',(SELECT bool_and(NOT public) FROM storage.buckets));"""
for name, port in [('source', 5443), ('restore', 5444)]:
    os.environ['MAPEO_PILOT_TARGET'] = name
    spec = importlib.util.spec_from_file_location('phase3_' + name, repo / 'tools/pilot-lab/control.py')
    lab = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(lab)
    state = lab.load()
    lab.verify(state)
    services = [json.loads(line) for line in lab.compose(state, ['ps', '--format', 'json']).stdout.splitlines() if line.strip()]
    assert len(services) == 5 and all(s['State'] == 'running' and s['Health'] == 'healthy' for s in services)
    context = ssl.create_default_context(cafile=str(runtime / name / 'tls/ca.crt'))
    https = 'https://127.0.0.1:' + str(port)
    with urllib.request.urlopen(https, context=context, timeout=10) as response:
        assert response.status == 200
    # Only these gateway listeners; API/database ports are also explicitly loopback-bound by Compose.
    listeners = subprocess.check_output(['lsof', '-nP', '-iTCP:' + str(port), '-sTCP:LISTEN'], text=True)
    assert '127.0.0.1:' + str(port) in listeners and '*:' + str(port) not in listeners
    targets[name] = {
        'engine_id': state['engine_id'], 'project': state['project'],
        'database': state.get('database', 'postgres'),
        'origin': state['origin'], 'https_loopback': https,
        'healthy_services': [s['Service'] for s in services],
        'counts': json.loads(lab.sql(state, query)),
        'https_chain_verified_with_private_ca': True, 'lan_listener_enabled': False,
    }
assert targets['source']['engine_id'] != targets['restore']['engine_id']
result = {'at': datetime.datetime.now(datetime.timezone.utc).isoformat(),
          'targets': targets, 'physical_android_accepted': False,
          'git_branch': subprocess.check_output(['git', 'branch', '--show-current'], cwd=repo, text=True).strip(),
          'head': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=repo, text=True).strip()}
(runtime / 'final-state.json').write_text(json.dumps(result, indent=2) + '\n')
print(json.dumps(result))
