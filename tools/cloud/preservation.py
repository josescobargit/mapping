#!/usr/bin/env python3
"""Read-only source checks. Never contact or write to previous labs."""
from pathlib import Path
import datetime, hashlib, json, subprocess
root = Path('/Users/joseescobar/Documents/NEXXT')
runtime = root / '.local/online-pilot-20261110'
def git(path, *args):
    return subprocess.check_output(['git', *args], cwd=path, text=True).strip()
checks = []
for name, manifest in [
    ('app-mapeo-2-fase-3', runtime / 'phase3-baseline.json'),
    ('app-mapeo-2-fase-2', root / '.local/l3-20261109/phase2-baseline.json'),
    ('app-mapeo-2-fase-1', root / '.local/l2-20261108/phase1-1-baseline.json')]:
    path = root / '.local/git-delivery' / name
    baseline = json.loads(manifest.read_text())
    assert git(path, 'rev-parse', 'HEAD') == baseline['head']
    assert git(path, 'branch', '--show-current') == baseline['branch']
    assert all((path / file).is_file() and hashlib.sha256((path / file).read_bytes()).hexdigest() == digest for file, digest in baseline['files'].items())
    checks.append({'worktree': name, 'branch': baseline['branch'], 'head': baseline['head'], 'unchanged_files': len(baseline['files'])})
for path, head in [(root, '44ea862cdca5f5dd78646b9a62933f55fd75c4ef'), (root / '.local/git-delivery/app-mapeo-functional-rc2', '1e208e7e4fb5e273274bb129d126c92a5a95ce55')]:
    assert git(path, 'rev-parse', 'HEAD') == head and git(path, 'status', '--porcelain') == ''
    checks.append({'worktree': path.name, 'head': head, 'clean': True})
archive = runtime / 'phase3-source-recovery.tar.gz'
assert hashlib.sha256(archive.read_bytes()).hexdigest() == '907462983eb6f91afe24bae5d149a8723461c4f161f1949d07e328e613e9d65d'
pilot = root / '.local/git-delivery/app-mapeo-2-online-pilot'
assert git(pilot, 'branch', '--show-current') == 'codex/app-mapeo-2-online-pilot'
assert git(pilot, 'rev-parse', 'HEAD') == 'c7787e0ec415e6d357f1d3a8d4936f53378b618e'
result = {'at': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'prior_worktrees': checks, 'archive_sha256': hashlib.sha256(archive.read_bytes()).hexdigest(), 'prior_databases_contacted': False, 'prior_volumes_modified': False, 'commits_created': False, 'push_performed': False, 'deployment_scope': 'new app-mapeo-2-piloto Worker and pscextlnnehrzrzycijy Supabase only'}
(runtime / 'preservation-result.json').write_text(json.dumps(result, indent=2) + '\n')
print(json.dumps(result))
