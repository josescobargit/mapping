#!/usr/bin/env python3
"""Verify the original worktrees and Phase 1.1 data without writing to them."""
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import re
import subprocess
import sys
import tarfile

sys.dont_write_bytecode = True
ROOT = Path('/Users/joseescobar/Documents/NEXXT')
RUNTIME = ROOT / '.local/l2-20261108'
ORIGINAL = ROOT / '.local/git-delivery/app-mapeo-2-fase-1'
OLD_RUNTIME = ROOT / '.local/l11-20261108'
REPO = Path(__file__).resolve().parents[2]


def sha(data):
    return hashlib.sha256(data).hexdigest()


def git(path, *args):
    return subprocess.check_output(['git', *args], cwd=path, text=True).strip()


def copy_blocks(source):
    pattern = r'^COPY ((?:public|private)\.commercial_\w+) \(([^\n]+)\) FROM stdin;\n(.*?)^\\\.\n'
    result = {}
    for table, columns, rows in re.findall(pattern, source, re.M | re.S):
        lines = sorted(rows.rstrip('\n').splitlines())
        result[table] = {'rows': len(lines), 'sha256': sha((columns + '\n' + '\n'.join(lines)).encode())}
    assert len(result) >= 11, 'Respaldo comercial incompleto'
    return result


def object_hashes(data):
    with tarfile.open(fileobj=io.BytesIO(data), mode='r:') as archive:
        return {member.name: sha(archive.extractfile(member).read()) for member in archive.getmembers() if member.isfile()}


def main():
    baseline = json.loads((RUNTIME / 'phase1-1-baseline.json').read_text())
    assert git(ORIGINAL, 'rev-parse', 'HEAD') == baseline['head']
    assert git(ORIGINAL, 'branch', '--show-current') == baseline['branch']
    changed = [name for name, digest in baseline['files'].items() if not (ORIGINAL / name).is_file() or sha((ORIGINAL / name).read_bytes()) != digest]
    assert not changed, 'Archivos originales cambiaron: ' + ', '.join(changed)
    assert git(ROOT, 'rev-parse', 'HEAD') == '44ea862cdca5f5dd78646b9a62933f55fd75c4ef'
    assert git(ROOT, 'status', '--porcelain') == ''
    rc2 = ROOT / '.local/git-delivery/app-mapeo-functional-rc2'
    assert git(rc2, 'rev-parse', 'HEAD') == '1e208e7e4fb5e273274bb129d126c92a5a95ce55'
    assert git(rc2, 'status', '--porcelain') == ''
    assert git(REPO, 'branch', '--show-current') == 'codex/app-mapeo-2-fase-2'
    spec = importlib.util.spec_from_file_location('original_lab_read_only', ORIGINAL / 'tools/commercial-lab/control.py')
    original = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(original)
    state = original.load()
    original.verify(state)
    assert state['engine_id'] == '4abbac66-f601-4383-addf-724b9fa8e712'
    new = json.loads((RUNTIME / 'lab.json').read_text())
    assert new['engine_id'] != state['engine_id'] and new['docker_host'] != state['docker_host']
    # pg_dump is read-only. No Auth login, migrations, UPDATE, backup rotation or
    # volume operation is performed against the original environment.
    current = original.docker(state, ['exec', original.db_id(state), 'pg_dump', '-U', 'postgres', '-d', 'postgres', '--data-only', '-t', 'public.commercial_*', '-t', 'private.commercial_*']).stdout
    expected = copy_blocks((OLD_RUNTIME / 'accepted-lab-backup.sql').read_text())
    live = copy_blocks(current)
    assert live == expected, 'Los datos comerciales originales no coinciden con su respaldo validado'
    storage_id = original.compose(state, ['ps', '-q', 'storage']).stdout.strip()
    info = json.loads(original.docker(state, ['inspect', storage_id]).stdout)[0]
    assert info['Config']['Labels']['com.docker.compose.project'] == state['project']
    archive = original.docker(state, ['exec', storage_id, 'tar', '-cf', '-', '-C', '/var/lib/storage', '.'], binary=True).stdout
    old_files = object_hashes((OLD_RUNTIME / 'accepted-lab-objects.tar').read_bytes())
    actual_files = object_hashes(archive)
    assert actual_files == old_files, 'Los archivos originales no coinciden con el respaldo validado'
    old_users = json.loads((OLD_RUNTIME / 'fixtures.json').read_text())['users']
    new_users = json.loads((RUNTIME / 'fixtures.json').read_text())['users']
    assert {u['id'] for u in old_users.values()}.isdisjoint({u['id'] for u in new_users.values()})
    result = {'original_files_verified': len(baseline['files']), 'original_branch_head_unchanged': True,
              'main_clean': True, 'rc2_clean': True, 'original_commercial_tables': live,
              'original_storage_file_count': len(actual_files), 'original_storage_content_unchanged': True,
              'original_checks_are_read_only': True, 'separate_engines': True, 'disjoint_test_accounts': True}
    target = RUNTIME / 'preservation-result.json'
    original.private_json(target, result)
    print(json.dumps({'original_files_verified': len(baseline['files']), 'commercial_tables_unchanged': len(live),
                      'storage_files_unchanged': len(actual_files), 'main_rc2_preserved': True, 'separate_engines_accounts': True}))


if __name__ == '__main__':
    main()
