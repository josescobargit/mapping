#!/usr/bin/env python3
"""Respaldo lógico íntegro local y restauración en volúmenes NUEVOS, sin puertos.

No usa fixtures de la aplicación, no borra volúmenes y nunca restaura sobre el origen.
Los artefactos privados contienen secretos: no imprimirlos ni incorporarlos a Git.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tarfile
import time
import traceback
import uuid

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'app-mapeo-compose'
TAG = 'app-mapeo-preandroid-tecnico-v0.2.0'
EXPECTED_MIGRATIONS = (35, 2)
CREATED = []
ARCHIVES = {'db-config': ('db', '/etc/postgresql-custom'), 'storage-data': ('storage', '/var/lib/storage'),
            'studio-snippets': ('studio', '/app/snippets'), 'studio-functions': ('studio', '/app/edge-functions')}
os.umask(0o077)


def run(args, data=None, output=None):
    result = subprocess.run(args, input=data, stdout=output or subprocess.PIPE, stderr=subprocess.PIPE, cwd=ROOT)
    if result.returncode:
        # stderr podría contener SQL/datos/URLs; no propagar a terminal.
        folder = ROOT / 'supabase/.local'
        folder.mkdir(parents=True, exist_ok=True, mode=0o700)
        (folder / ('recovery-command-' + uuid.uuid4().hex[:10] + '.log')).write_bytes(result.stderr)
        raise RuntimeError('Comando local falló ({}); no se imprimen argumentos ni stderr sensibles.'.format(args[0]))
    return result.stdout if output is None else b''


def docker(*args, **kw):
    return run(['docker', *args], **kw)


def jsave(path, value):
    path.write_text(json.dumps(value, indent=2) + '\n')


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def boolean_expression(text):
    """Canonicaliza sólo asociación AND/OR; conserva precedencia, átomos y literales."""
    tokens = re.findall(r"'(?:''|[^'])*'|\"(?:\"\"|[^\"])*\"|[A-Za-z_][A-Za-z0-9_$]*|\d+|\S", text)
    def tree(parts):
        while parts and parts[0] == '(' and parts[-1] == ')':
            depth = 0
            for i, token in enumerate(parts):
                depth += 1 if token == '(' else -1 if token == ')' else 0
                if depth == 0:
                    break
            if i != len(parts) - 1:
                break
            parts = parts[1:-1]
        for operator in ['OR', 'AND']:
            depth = 0; starts = [0]; segments = []
            for i, token in enumerate(parts):
                if token in ['(', '[']:
                    depth += 1
                elif token in [')', ']']:
                    depth -= 1
                elif depth == 0 and token == operator:
                    segments.append(parts[starts[-1]:i]); starts.append(i+1)
            if segments:
                segments.append(parts[starts[-1]:]); children = []
                for segment in segments:
                    child = tree(segment)
                    children.extend(child[1:]) if child[0] == operator else children.append(child)
                return (operator, *children)
        return ('atom', *parts)
    return tree(tokens)


def normalize_schema(schema):
    lines = []
    for line in schema.decode().splitlines():
        if line.startswith(('\\restrict ', '\\unrestrict ')):
            continue
        match = re.fullmatch(r'(\s+CONSTRAINT \S+ CHECK )(.+?)(,?)', line)
        if match:
            line = match[1] + json.dumps(boolean_expression(match[2])) + match[3]
        lines.append(line)
    return '\n'.join(lines).encode()


def states(project):
    if os.environ.get('DOCKER_HOST') or os.environ.get('DOCKER_CONTEXT'):
        raise RuntimeError('No se admiten overrides Docker.')
    context = json.loads(docker('context', 'inspect'))[0]
    assert context['Endpoints']['docker']['Host'].startswith('unix://'), 'Motor no local'
    ids = docker('ps', '-aq', '--filter', 'label=com.docker.compose.project=' + project).decode().split()
    assert ids, 'Proyecto local no encontrado'
    result = {}
    for item in json.loads(docker('inspect', *ids)):
        assert item['Config']['Labels']['com.docker.compose.project'] == project
        result[item['Config']['Labels']['com.docker.compose.service']] = item
    assert len(result) == 8
    for item in result.values():
        assert item['State']['Running'] and item['State']['Health']['Status'] == 'healthy'
        ports = [x for values in item['NetworkSettings']['Ports'].values() for x in (values or [])]
        if project == SOURCE:
            assert all(x['HostIp'] == '127.0.0.1' for x in ports)
        else:
            assert project.startswith('mapeo-recovery-') and not ports
            assert not item['HostConfig'].get('PortBindings')
    if project != SOURCE:
        for item in result.values():
            for mount in item['Mounts']:
                if mount['Type'] == 'volume':
                    assert mount['Name'].startswith(project + '_')
        networks = {n for item in result.values() for n in item['NetworkSettings']['Networks']}
        assert all(n['Internal'] for n in json.loads(docker('network', 'inspect', *networks)))
    return result


def ensure_local():
    if os.environ.get('DOCKER_HOST') or os.environ.get('DOCKER_CONTEXT'):
        raise RuntimeError('No se admiten overrides Docker; operación exclusivamente local.')
    context = json.loads(run(['docker', 'context', 'inspect']))[0]
    assert context['Endpoints']['docker']['Host'].startswith('unix://'), 'Motor no local'


def database(s):
    if s.get('maintenance'):
        return 'postgres'
    return 'postgres' if s['db']['Config']['Labels']['com.docker.compose.project'] == SOURCE else 'mapeo_recovered'


def sql(s, query):
    return docker('exec', '-i', s['db']['Id'], 'psql', '-X', '-qAt', '-U', 'supabase_admin', '-d', database(s),
                  '-v', 'ON_ERROR_STOP=1', data=query.encode()).decode().strip()


def snapshot(s):
    tables = json.loads(sql(s, """SELECT coalesce(json_agg(x),'[]') FROM(
      SELECT n.nspname AS schema,c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE c.relkind='r' AND n.nspname NOT LIKE 'pg_%' AND n.nspname<>'information_schema' ORDER BY 1,2)x"""))
    for t in tables:
        q = '"{}"."{}"'.format(t['schema'].replace('"', '""'), t['name'].replace('"', '""'))
        row = json.loads(sql(s, "SELECT json_build_object('count',count(*),'hash',encode(sha256(convert_to(coalesce(string_agg(h,'' ORDER BY h),''),'UTF8')),'hex')) FROM (SELECT encode(sha256(convert_to(to_jsonb(t)::text,'UTF8')),'hex') h FROM " + q + ' t) r'))
        t.update(row)
    schema = docker('exec', s['db']['Id'], 'pg_dump', '-U', 'supabase_admin', '-d', database(s), '--schema-only')
    schema = normalize_schema(schema)
    roles = docker('exec', s['db']['Id'], 'pg_dumpall', '-U', 'supabase_admin', '--globals-only', '--no-role-passwords')
    roles = b'\n'.join(x for x in roles.splitlines() if not x.startswith((b'\\restrict ', b'\\unrestrict ')))
    sequences = json.loads(sql(s, "SELECT coalesce(json_agg(x),'[]') FROM(SELECT schemaname,sequencename,last_value FROM pg_sequences WHERE schemaname NOT LIKE 'pg_%' ORDER BY 1,2)x"))
    migrations = json.loads(sql(s, "SELECT json_build_object('application',(SELECT json_agg(x ORDER BY version) FROM private.schema_migrations x),'storage',(SELECT json_agg(x ORDER BY version) FROM private.m04_storage_migrations x))"))
    for folder, key in [('migrations', 'application'), ('storage', 'storage')]:
        for row in migrations[key]:
            assert digest(ROOT / 'supabase' / folder / row['version']) == row['checksum'], 'Checksum SQL distinto'
    role_passwords = sql(s, "SELECT encode(sha256(convert_to(string_agg(rolname||':'||coalesce(rolpassword,''),E'\\n' ORDER BY rolname),'UTF8')),'hex') FROM pg_authid")
    settings = json.loads(sql(s, """SELECT json_build_object('owner',pg_get_userbyid(datdba),'acl',(
      SELECT json_agg(x) FROM(SELECT pg_get_userbyid(grantor) AS grantor,CASE WHEN grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(grantee) END AS grantee,privilege_type,is_grantable
      FROM aclexplode(coalesce(datacl,acldefault('d',datdba))) ORDER BY 1,2,3,4)x)) FROM pg_database WHERE datname=current_database()"""))
    db_config = json.loads(sql(s, """SELECT coalesce(json_agg(x),'[]') FROM(SELECT CASE WHEN setrole=0 THEN NULL ELSE pg_get_userbyid(setrole) END AS role,setting FROM pg_db_role_setting,unnest(setconfig) setting WHERE setdatabase=(SELECT oid FROM pg_database WHERE datname=current_database()) ORDER BY 1,2)x"""))
    return {'tables': tables, 'schema_sha256': hashlib.sha256(schema).hexdigest(), 'database_access': settings, 'database_config': db_config,
            'roles_sha256': hashlib.sha256(roles).hexdigest(), 'role_passwords_sha256': role_passwords, 'sequences': sequences, 'migrations': migrations}


def lock(s):
    p = subprocess.Popen(['docker', 'exec', '-i', s['db']['Id'], 'psql', '-X', '-qAt', '-U', 'supabase_admin',
                          '-d', database(s), '-v', 'ON_ERROR_STOP=1'], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                         stderr=subprocess.DEVNULL)
    query = """BEGIN; SET LOCAL lock_timeout='5s'; DO $l$ DECLARE r record; BEGIN
      FOR r IN SELECT n.nspname,c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE c.relkind='r' AND n.nspname NOT LIKE 'pg_%' AND n.nspname<>'information_schema' ORDER BY 1,2
      LOOP EXECUTE format('LOCK TABLE %I.%I IN SHARE MODE',r.nspname,r.relname); END LOOP; END $l$;
      SELECT 'MAPEO_BACKUP_LOCKED';\n"""
    p.stdin.write(query.encode()); p.stdin.flush()
    if p.stdout.readline().strip() != b'MAPEO_BACKUP_LOCKED':
        p.stdin.close(); p.wait(); raise RuntimeError('No se obtuvo ventana consistente; respaldo detenido.')
    return p


def volume(s, service, destination):
    return next(m['Name'] for m in s[service]['Mounts'] if m['Type'] == 'volume' and m['Destination'] == destination)


def capture(project, parent=None):
    s = states(project)
    run(['git', 'diff', '--exit-code', TAG, '--'])
    assert not run(['git', 'ls-files', '--others', '--exclude-standard']).strip(), 'Archivos no incluidos en la versión de respaldo'
    bundle = ROOT / 'backups' / ('recovery-' + uuid.uuid4().hex[:12])
    bundle.mkdir(parents=True, mode=0o700)
    print('Respaldando {} en {} (privado).'.format('origen' if project == SOURCE else 'ensayo', bundle.relative_to(ROOT)), flush=True)
    if parent:
        shutil.copytree(parent / 'config', bundle / 'config')
        shutil.copy2(parent / 'code.bundle', bundle / 'code.bundle')
        config = json.loads((parent / 'compose-source.json').read_text())
    else:
        config = json.loads(run(['docker', 'compose', '--env-file', 'infra/supabase/.env', '-f', 'infra/supabase/compose.yaml', 'config', '--format', 'json']))
        (bundle / 'config').mkdir()
        shutil.copytree(ROOT / 'infra', bundle / 'config/infra')
        shutil.copy2(ROOT / '.env.supabase.local', bundle / 'config/frontend.env')
        run(['git', 'bundle', 'create', str(bundle / 'code.bundle'), TAG])
    jsave(bundle / 'compose-source.json', config)
    (bundle / 'recovery-tools').mkdir()
    for name in ['recovery-local.py', 'recovery-probe.mjs']:
        shutil.copy2(ROOT / 'tools' / name, bundle / 'recovery-tools' / name)
    gate = lock(s)
    try:
        before = snapshot(s)
        assert (len(before['migrations']['application']), len(before['migrations']['storage'])) == EXPECTED_MIGRATIONS, 'Esquema no corresponde a esta versión'
        jsave(bundle / 'database-inventory.json', before)
        with (bundle / 'postgres.dump').open('wb') as out:
            docker('exec', s['db']['Id'], 'pg_dump', '-U', 'supabase_admin', '-d',
                   database(s), '--format=custom', output=out)
        with (bundle / 'roles.sql').open('wb') as out:
            docker('exec', s['db']['Id'], 'pg_dumpall', '-U', 'supabase_admin', '--roles-only', output=out)
        jsave(bundle / 'database-settings.json', json.loads(sql(s, "SELECT row_to_json(x) FROM(SELECT pg_get_userbyid(datdba) AS owner,datacl::text AS acl FROM pg_database WHERE datname=current_database())x")))
        dbimage = s['db']['Config']['Image']
        for key, (service, destination) in ARCHIVES.items():
            with (bundle / (key + '.tar')).open('wb') as out:
                docker('run', '--rm', '--pull=never', '--network', 'none', '--user', '0', '--entrypoint', 'tar',
                       '-v', volume(s, service, destination) + ':/source:ro', dbimage, '-C', '/source', '-cf', '-', '.', output=out)
        # Correo de desarrollo no es estado Auth. Se conserva por exportación RAW, no copia SQLite en caliente.
        mail = probe(s, {'mode': 'mail'})
        jsave(bundle / 'mail-export.json', mail)
        objects = probe(s, {'mode': 'objects'})
        jsave(bundle / 'storage-objects.json', objects)
        assert snapshot(s) == before, 'Cambió el origen durante la captura'
    finally:
        gate.stdin.write(b'ROLLBACK;\n'); gate.stdin.close(); assert gate.wait(timeout=15) == 0
    files = {}
    for p in bundle.rglob('*'):
        if p.is_file():
            os.chmod(p, 0o600)
            files[str(p.relative_to(bundle))] = {'sha256': digest(p), 'bytes': p.stat().st_size}
        elif p.is_dir():
            os.chmod(p, 0o700)
    manifest = {'format': 1, 'created_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'source_project': project,
                'code_tag': TAG, 'code_commit': run(['git', 'rev-parse', TAG + '^{commit}']).decode().strip(),
                'images': {k: {'image': v['Config']['Image'], 'id': v['Image']} for k, v in s.items()},
                'consistent_tables_locked': True, 'files': files}
    jsave(bundle / 'manifest.json', manifest)
    (bundle / 'manifest.sha256').write_text(digest(bundle / 'manifest.json') + '\n')
    verify(bundle)
    return bundle


def verify(bundle):
    manifest = json.loads((bundle / 'manifest.json').read_text())
    assert digest(bundle / 'manifest.json') == (bundle / 'manifest.sha256').read_text().strip()
    for name, entry in manifest['files'].items():
        p = bundle / name
        assert p.is_file() and digest(p) == entry['sha256'] and p.stat().st_size == entry['bytes'], 'Integridad incorrecta'
    for name in ARCHIVES:
        with tarfile.open(bundle / (name + '.tar')) as archive:
            assert archive.getmembers(), 'Archivo TAR vacío o ilegible'
    run(['git', 'bundle', 'verify', str(bundle / 'code.bundle')])
    image = manifest['images']['db']['image']
    with (bundle / 'postgres.dump').open('rb') as data:
        result = subprocess.run(['docker', 'run', '--rm', '-i', '--pull=never', '--network', 'none', '--entrypoint', 'pg_restore', image, '--list'],
                                stdin=data, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        assert result.returncode == 0
    print('Integridad SHA-256/TAR/Git correcta.', flush=True)


def restore(bundle):
    verify(bundle)
    manifest = json.loads((bundle / 'manifest.json').read_text())
    project = 'mapeo-recovery-' + uuid.uuid4().hex[:10]
    assert not docker('ps', '-aq', '--filter', 'label=com.docker.compose.project=' + project).strip()
    config = json.loads((bundle / 'compose-source.json').read_text())
    config['name'] = project
    config['networks'] = {'default': {'name': project + '_isolated', 'internal': True}}
    config['volumes'] = {k: {'name': project + '_' + k} for k in config['volumes']}
    for service, item in config['services'].items():
        assert '@sha256:' in item['image']
        docker('image', 'inspect', item['image'])  # Nunca descargar imágenes silenciosamente.
        item.pop('ports', None); item.pop('container_name', None); item['restart'] = 'no'
        for key, value in item.get('environment', {}).items():
            if key in ['PGDATABASE', 'POSTGRES_DB', 'PG_META_DB_NAME']:
                # El bootstrap oficial conserva postgres; los servicios de aplicación usan la DB nueva.
                if service != 'db':
                    item['environment'][key] = 'mapeo_recovered'
            elif key in ['DATABASE_URL', 'GOTRUE_DB_DATABASE_URL', 'PGRST_DB_URI']:
                item['environment'][key] = value.rsplit('/', 1)[0] + '/mapeo_recovered'
        for mount in item.get('volumes', []):
            if mount['type'] == 'bind':
                old = Path(mount['source'])
                # No depender de la ruta original del Mac: reconstrucción desde otra carpeta.
                marker = '/infra/supabase/'
                assert marker in str(old)
                rel = Path('infra/supabase') / str(old).rsplit(marker, 1)[1]
                assert '..' not in rel.parts
                copied = (bundle / 'config' / rel).resolve()
                assert copied.is_file() and str(copied).startswith(str((bundle / 'config').resolve()) + '/')
                mount['source'] = str(copied)
                mount['read_only'] = True
    target = ROOT / 'supabase/.local' / project
    target.mkdir(parents=True, mode=0o700)
    jsave(target / 'compose.json', config)
    jsave(target / 'origin.json', {'bundle': str(bundle), 'project': project})
    CREATED.append(project)
    # Crear siempre volúmenes inéditos. Ningún rm, --clean, reset ni reutilización.
    existing = set(docker('volume', 'ls', '-q').decode().split())
    for entry in config['volumes'].values():
        assert entry['name'] not in existing
        docker('volume', 'create', '--label', 'app.mapeo.recovery=' + project, entry['name'])
    image = config['services']['db']['image']
    for key, source in [(k, k) for k in ARCHIVES]:
        destination = config['volumes'][key]['name']
        with (bundle / (source + '.tar')).open('rb') as data:
            result = subprocess.run(['docker', 'run', '--rm', '-i', '--pull=never', '--network', 'none', '--user', '0',
                                     '--entrypoint', 'sh', '-v', destination + ':/restore', image,
                                     '-c', 'test -z "$(ls -A /restore)" && tar -xf - -C /restore'],
                                    stdin=data, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            assert result.returncode == 0, 'Importación a volumen nuevo falló'
    # Inicializar exclusivamente DB NUEVA con bootstrap de la imagen oficial fijada.
    run(['docker', 'compose', '-f', str(target / 'compose.json'), 'up', '-d', 'db', '--pull', 'never', '--wait', '--wait-timeout', '180'])
    dbid = run(['docker', 'compose', '-f', str(target / 'compose.json'), 'ps', '-q', 'db']).decode().strip()
    dbstate = {'db': json.loads(docker('inspect', dbid))[0], 'maintenance': True}
    roles = (bundle / 'roles.sql').read_text()
    def existing_role(match):
        identifier = match.group(1)
        name = identifier[1:-1].replace('""', '"') if identifier.startswith('"') else identifier
        return "DO $roles$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='" + name.replace("'", "''") + "') THEN CREATE ROLE " + identifier + "; END IF; END $roles$;"
    roles = re.sub(r'^CREATE ROLE (.+);$', existing_role, roles, flags=re.M)
    sql(dbstate, roles)
    settings = json.loads((bundle / 'database-settings.json').read_text())
    owner = '"' + settings['owner'].replace('"', '""') + '"'
    sql(dbstate, 'CREATE DATABASE mapeo_recovered WITH TEMPLATE template0 OWNER ' + owner + ';')
    with (bundle / 'postgres.dump').open('rb') as data:
        result = subprocess.run(['docker', 'exec', '-i', dbid, 'pg_restore', '-U', 'supabase_admin', '-d', 'mapeo_recovered', '--exit-on-error'],
                                stdin=data, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        if result.returncode:
            (target / 'restore-error.log').write_bytes(result.stderr)
            raise RuntimeError('Restauración lógica detenida; diagnóstico privado conservado.')
    # Comprobar el destino incluso antes de arrancar servicios.
    dbstate['maintenance'] = False
    settings_sql = sql(dbstate, "SELECT coalesce(string_agg(format('GRANT %s ON DATABASE mapeo_recovered TO %s%s;', privilege_type,CASE WHEN grantee=0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(grantee)) END,CASE WHEN is_grantable THEN ' WITH GRANT OPTION' ELSE '' END),E'\\n'),'') FROM aclexplode('" + (settings['acl'] or '{}').replace("'", "''") + "'::aclitem[])")
    if settings['acl'] is not None:
        sql(dbstate, 'REVOKE ALL ON DATABASE mapeo_recovered FROM PUBLIC;\n' + settings_sql)
    for setting in json.loads((bundle / 'database-inventory.json').read_text())['database_config']:
        key, value = setting['setting'].split('=', 1)
        command = ('ALTER DATABASE mapeo_recovered' if setting['role'] is None else 'ALTER ROLE "' + setting['role'].replace('"', '""') + '" IN DATABASE mapeo_recovered')
        sql(dbstate, command + ' SET "' + key.replace('"', '""') + '" TO ' + "'" + value.replace("'", "''") + "';")
    print('Iniciando recuperación {} sin puertos publicados.'.format(project), flush=True)
    run(['docker', 'compose', '-f', str(target / 'compose.json'), 'up', '-d', '--pull', 'never', '--wait', '--wait-timeout', '180'])
    s = states(project)
    actual = snapshot(s)
    jsave(target / 'restored-inventory.json', actual)
    assert actual == json.loads((bundle / 'database-inventory.json').read_text()), 'Inventario de DB restaurada difiere'
    assert probe(s, {'mode': 'objects'}) == json.loads((bundle / 'storage-objects.json').read_text()), 'Objeto/metadata restaurado difiere'
    # El mail capturado se reconstruye por SMTP sólo en esta red aislada.
    probe(s, {'mode': 'restore-mail', 'messages': json.loads((bundle / 'mail-export.json').read_text())})
    result = {'project': project, 'bundle': str(bundle.relative_to(ROOT)), 'healthy_services': len(s), 'published_ports': 0,
              'independent_internal_network': True, 'database_exact': True, 'storage_exact': True,
              'pg_restore_exit_on_error': True, 'database_name': 'mapeo_recovered', 'table_count': len(actual['tables']),
              'application_migrations': len(actual['migrations']['application']), 'storage_migrations': len(actual['migrations']['storage'])}
    jsave(target / 'verified.json', result)
    return project, s, result


def probe(s, payload):
    # Red interna de la copia; las claves sólo viajan por stdin/proceso local, nunca argumentos/logs.
    project = s['storage']['Config']['Labels']['com.docker.compose.project']
    if payload['mode'] not in ['mail', 'objects']:
        assert project != SOURCE and project.startswith('mapeo-recovery-')
        assert not s['storage']['HostConfig'].get('PortBindings')
    env = dict(x.split('=', 1) for x in s['storage']['Config']['Env'])
    payload.update(public=env['ANON_KEY'], service=env['SERVICE_KEY'])
    code = (ROOT / 'tools/recovery-probe.mjs').read_text()
    encoded = json.dumps(payload)
    output = docker('exec', '-i', s['storage']['Id'], 'node', '--input-type=module',
                    data=('const input=' + encoded + ';\n' + code).encode())
    return json.loads(output)


def stop(project):
    assert re.fullmatch(r'mapeo-recovery-[a-f0-9]{10}', project), 'Parada sólo para ensayos'
    target = ROOT / 'supabase/.local' / project / 'compose.json'
    assert json.loads(target.read_text())['name'] == project
    run(['docker', 'compose', '-f', str(target), 'stop'])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=['backup', 'verify', 'restore', 'exercise', 'stop'])
    parser.add_argument('target', nargs='?')
    parser.add_argument('--report-file', help='Acta nueva y privada bajo backups/, sólo para exercise')
    args = parser.parse_args()
    ensure_local()  # También verify/restore/stop, antes de enviar datos a cualquier contenedor.
    report = None
    if args.report_file:
        assert args.mode == 'exercise', 'Acta sólo para exercise'
        report = (ROOT / args.report_file).resolve()
        assert (ROOT / 'backups').resolve() in report.parents and not report.exists(), 'Acta privada nueva requerida'
        report.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    if args.mode == 'stop':
        stop(args.target); print('Ensayo detenido; volúmenes conservados.'); return
    if args.mode == 'verify':
        verify(Path(args.target).resolve()); return
    if args.mode == 'backup':
        capture(SOURCE); return
    if args.mode == 'restore':
        p, _, _ = restore(Path(args.target).resolve()); print('Recuperación verificada: ' + p); return
    assert args.target is None
    original = states(SOURCE)
    before = snapshot(original)
    projects = []
    result = {'passed': False, 'code_tag': TAG, 'verified_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}
    try:
        first = capture(SOURCE)
        p, s, r = restore(first); projects.append(p)
        print('Copia exacta recuperada. Preparando muestra ficticia exclusivamente aislada.', flush=True)
        seed = probe(s, {'mode': 'seed'})
        jsave(ROOT / 'supabase/.local' / p / 'seed.json', seed)
        # Activaciones territoriales ficticias sólo en la copia, nunca en SOURCE.
        assert p != SOURCE and states(p)
        sql(s, seed['sql'])
        time.sleep(2)
        evidence = probe(s, {'mode': 'exercise', 'seed': seed})
        second = capture(p, first)
        stop(p)
        p2, s2, r2 = restore(second); projects.append(p2)
        checked = probe(s2, {'mode': 'check', 'seed': seed, 'evidence': evidence})
        assert snapshot(original) == before, 'El contenido original cambió'
        current = states(SOURCE)
        mounts = lambda item: sorted(item['Mounts'], key=lambda mount: mount['Destination'])
        assert all(current[k]['Id'] == original[k]['Id'] and current[k]['State']['StartedAt'] == original[k]['State']['StartedAt'] and current[k]['Config'] == original[k]['Config'] and mounts(current[k]) == mounts(original[k]) for k in original)
        saved = json.loads((second / 'database-inventory.json').read_text())
        count = lambda schema, table: next(t['count'] for t in saved['tables'] if t['schema']==schema and t['name']==table)
        result.update(passed=True, source_backup=str(first.relative_to(ROOT)), synthetic_backup=str(second.relative_to(ROOT)),
                      exact_source_restore=r, populated_restore=r2, access_checks=checked, original_data_unchanged=True,
                      original_containers_config_mounts_unchanged=True,
                      restored_sample={'auth_accounts':count('auth','users'),'visits':count('public','visits'),'reports':count('public','reports'),'audit_events':count('private','audit_events'),'storage_objects':count('storage','objects')},
                      original_accounts=next(t['count'] for t in before['tables'] if t['schema']=='auth' and t['name']=='users'),
                      code_commit=run(['git', 'rev-parse', TAG + '^{commit}']).decode().strip())
    finally:
        for p in dict.fromkeys(CREATED):
            stop(p)
        result['recovery_projects_stopped'] = CREATED
        if report:
            with report.open('x') as output:
                json.dump(result, output, indent=2); output.write('\n')
        else:
            jsave(ROOT / 'docs/fase-2/RESPALDO_RESULTADOS.json', result)
    print('Restauración exacta y muestra con datos comprobadas; original intacto; ensayos detenidos.', flush=True)


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        folder = ROOT / 'supabase/.local'
        folder.mkdir(parents=True, exist_ok=True, mode=0o700)
        (folder / ('recovery-error-' + uuid.uuid4().hex[:10] + '.log')).write_text(traceback.format_exc())
        print('Operación detenida: {}. Revisar herramientas/artefactos privados; no repetir con --force ni contra el origen.'.format(type(error).__name__), file=sys.stderr)
        sys.exit(1)
