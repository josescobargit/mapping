#!/usr/bin/env python3
"""Supabase desechable: siempre usa el socket de una VM nueva; nunca el Docker por defecto."""
import argparse
import base64
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import time

REPO = Path(__file__).resolve().parents[2]
TARGET = os.environ.get('MAPEO_PILOT_TARGET', 'source')
assert TARGET in ['source', 'restore']
RUNTIME = Path('/Users/joseescobar/Documents/NEXXT/.local/m5-20261110') / TARGET
PORT_BASE = 55750 if TARGET == 'source' else 55850
STATE = RUNTIME / 'lab.json'
ORIGIN = 'http://127.0.0.1:' + ('5251' if TARGET == 'source' else '5252')


def private_json(path, value):
    path.write_text(json.dumps(value, indent=2) + '\n')
    path.chmod(0o600)


def load():
    state = json.loads(STATE.read_text())
    assert state['purpose'] == 'APP_MAPEO_VISUAL_PREVIEW'
    assert state['repo'] == str(REPO)
    assert state['origin'] == ORIGIN
    assert state['docker_host'] == 'unix://' + str(RUNTIME / 'vm/lab/sock/docker.sock')
    return state


def clean_error(value, state):
    text = value
    for secret in state.get('secrets', {}).values():
        if isinstance(secret, str) and len(secret) > 12:
            text = text.replace(secret, '[REDACTED]')
    return re.sub(r'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+', '[JWT REDACTED]', text)


def docker(state, args, stdin=None, check=True, binary=False):
    env = {k: v for k, v in os.environ.items() if k not in ['DOCKER_HOST', 'DOCKER_CONTEXT']}
    result = subprocess.run(['docker', '--config', str(RUNTIME / 'docker-cli'), '--host', state['docker_host']] + args,
                            input=stdin, text=not binary, capture_output=True, env=env)
    if check and result.returncode:
        error = result.stderr.decode(errors='replace') if binary else result.stderr
        raise RuntimeError(clean_error(error[-6000:], state))
    return result


def verify(state):
    info = json.loads(docker(state, ['info', '--format', '{{json .}}']).stdout)
    assert info['ID'] == state['engine_id'], 'Motor distinto al laboratorio: operación bloqueada'
    assert info['Name'] == 'lima-lab', 'No es la VM independiente del laboratorio'
    if os.environ.get('DOCKER_HOST') or os.environ.get('DOCKER_CONTEXT'):
        raise RuntimeError('Quita overrides Docker de la terminal; el destino es explícito y privado del laboratorio.')
    return info


def compose(state, args):
    verify(state)
    return docker(state, ['compose', '-p', state['project'], '-f', str(RUNTIME / 'compose.json')] + args)


def db_id(state):
    if state.get('_verified_db_id'):
        return state['_verified_db_id']
    ids = compose(state, ['ps', '-q', 'db']).stdout.strip().splitlines()
    assert len(ids) == 1
    inspect = json.loads(docker(state, ['inspect', ids[0]]).stdout)[0]
    assert inspect['Config']['Labels']['com.docker.compose.project'] == state['project']
    assert inspect['State']['Running']
    state['_verified_db_id'] = ids[0]
    return ids[0]


def sql(state, source, storage_owner=False):
    container = db_id(state)
    if storage_owner:
        args = ['exec', '-i', container, 'sh', '-c',
                'IFS= read -r PGPASSWORD; export PGPASSWORD; exec psql -X -q -A -t -h 127.0.0.1 -U supabase_storage_admin -d ' + state.get('database','postgres') + ' -v ON_ERROR_STOP=1']
        source = state['secrets']['postgres_password'] + '\n' + source
    else:
        args = ['exec', '-i', container, 'psql', '-X', '-q', '-A', '-t', '-U', 'postgres', '-d', state.get('database','postgres'), '-v', 'ON_ERROR_STOP=1']
    return docker(state, args, source).stdout.strip()


def create():
    assert not STATE.exists(), 'El laboratorio ya existe; nunca rotar ni sobrescribir sus secretos.'
    socket = RUNTIME / 'vm/lab/sock/docker.sock'
    assert socket.exists(), 'Inicia primero la VM Lima nueva.'
    config = RUNTIME / 'docker-cli'; config.mkdir(mode=0o700, exist_ok=True)
    private_json(config / 'config.json', {'auths': {}, 'cliPluginsExtraDirs': ['/Applications/Docker.app/Contents/Resources/cli-plugins']})
    run_id = secrets.token_hex(6)
    secret = secrets.token_hex(32)
    def encode(data):
        return base64.urlsafe_b64encode(json.dumps(data, separators=(',', ':')).encode()).rstrip(b'=').decode()
    def jwt(role):
        now = int(time.time())
        unsigned = encode({'alg': 'HS256', 'typ': 'JWT'}) + '.' + encode({'role': role, 'iss': 'supabase', 'iat': now, 'exp': now + 7 * 86400})
        return unsigned + '.' + base64.urlsafe_b64encode(hmac.new(secret.encode(), unsigned.encode(), hashlib.sha256).digest()).rstrip(b'=').decode()
    state = {'purpose': 'APP_MAPEO_VISUAL_PREVIEW', 'run_id': run_id,
             'repo': str(REPO), 'project': 'mapeo-visual-' + run_id, 'origin': ORIGIN,
             'docker_host': 'unix://' + str(socket), 'created_at': time.time(), 'target': TARGET,
             'secrets': {'postgres_password': secrets.token_hex(32), 'jwt_secret': secret,
                         'anon_key': jwt('anon'), 'service_key': jwt('service_role')}}
    info = json.loads(docker(state, ['info', '--format', '{{json .}}']).stdout)
    assert info['Name'] == 'lima-lab'
    assert int(info['Containers']) == 0, 'El motor nuevo debe estar vacío.'
    assert docker(state, ['volume', 'ls', '-q']).stdout.strip() == '', 'No reutilizar volúmenes.'
    state['engine_id'] = info['ID']
    private_json(STATE, state)
    images = json.loads((REPO / 'infra/supabase/images.lock.json').read_text())
    image = lambda service: images[service]['image'] + '@' + images[service]['digest']
    pw = state['secrets']['postgres_password']
    dburl = lambda user: 'postgres://' + user + ':' + pw + '@db:5432/postgres'
    service = lambda name, env, port, health: {'image': image(name), 'restart': 'no', 'platform': 'linux/arm64',
             'environment': env, 'ports': ['127.0.0.1:' + str(port[0]) + ':' + str(port[1])],
             'healthcheck': {'test': health, 'interval': '5s', 'timeout': '5s', 'retries': 30},
             'labels': {'app.mapeo.lab.run': run_id}}
    db = service('db', {'POSTGRES_HOST': '/var/run/postgresql', 'POSTGRES_PORT': '5432', 'PGPORT': '5432',
         'PGPASSWORD': pw, 'POSTGRES_PASSWORD': pw, 'POSTGRES_DB': 'postgres', 'PGDATABASE': 'postgres', 'JWT_EXP': '3600'},
         (PORT_BASE + 4, 5432), ['CMD', 'pg_isready', '-U', 'postgres', '-h', 'localhost'])
    scripts = REPO / 'infra/supabase/upstream/volumes/db'
    db['volumes'] = [str(scripts / filename) + ':/docker-entrypoint-initdb.d/init-scripts/' + destination + ':ro'
                     for filename, destination in [('webhooks.sql', '98-webhooks.sql'), ('roles.sql', '99-roles.sql'), ('jwt.sql', '99-jwt.sql')]] + ['database:/var/lib/postgresql/data', 'database-config:/etc/postgresql-custom']
    db['command'] = ['postgres', '-c', 'config_file=/etc/postgresql/postgresql.conf', '-c', 'log_min_messages=fatal']
    mail = service('mail', {'MP_SMTP_BIND_ADDR': '0.0.0.0:1025', 'MP_UI_BIND_ADDR': '0.0.0.0:8025', 'MP_DATABASE': '/data/mailpit.db', 'MP_DISABLE_VERSION_CHECK': 'true'}, (PORT_BASE + 5, 8025), ['CMD', '/mailpit', 'readyz'])
    mail['volumes'] = ['mail:/data']
    auth = service('auth', {'GOTRUE_API_HOST': '0.0.0.0', 'GOTRUE_API_PORT': '9999', 'API_EXTERNAL_URL': ORIGIN,
         'GOTRUE_DB_DRIVER': 'postgres', 'GOTRUE_DB_DATABASE_URL': dburl('supabase_auth_admin'),
         'GOTRUE_SITE_URL': ORIGIN, 'GOTRUE_URI_ALLOW_LIST': ORIGIN, 'GOTRUE_DISABLE_SIGNUP': 'true',
         'GOTRUE_JWT_ADMIN_ROLES': 'service_role', 'GOTRUE_JWT_AUD': 'authenticated', 'GOTRUE_JWT_DEFAULT_GROUP_NAME': 'authenticated',
         'GOTRUE_JWT_EXP': '3600', 'GOTRUE_JWT_SECRET': secret, 'GOTRUE_JWT_ISSUER': ORIGIN + '/auth/v1', 'GOTRUE_PASSWORD_MIN_LENGTH': '12',
         'GOTRUE_EXTERNAL_EMAIL_ENABLED': 'true', 'GOTRUE_EXTERNAL_ANONYMOUS_USERS_ENABLED': 'false',
         'GOTRUE_SMTP_HOST': 'mail', 'GOTRUE_SMTP_PORT': '1025', 'GOTRUE_SMTP_ADMIN_EMAIL': 'lab@example.invalid',
         'GOTRUE_SMTP_SENDER_NAME': 'Laboratorio ficticio APP MAPEO', 'GOTRUE_MAILER_URLPATHS_CONFIRMATION': '/auth/v1/verify',
         'GOTRUE_MAILER_URLPATHS_RECOVERY': '/auth/v1/verify', 'GOTRUE_MAILER_URLPATHS_INVITE': '/auth/v1/verify'},
         (PORT_BASE + 1, 9999), ['CMD', 'wget', '--no-verbose', '--tries=1', '--spider', 'http://localhost:9999/health'])
    auth['depends_on'] = {'db': {'condition': 'service_healthy'}, 'mail': {'condition': 'service_healthy'}}
    rest = service('rest', {'PGRST_DB_URI': dburl('authenticator'), 'PGRST_DB_SCHEMAS': 'public',
         'PGRST_DB_EXTRA_SEARCH_PATH': 'public,extensions', 'PGRST_DB_ANON_ROLE': 'anon', 'PGRST_DB_MAX_ROWS': '1000',
         'PGRST_ADMIN_SERVER_PORT': '3001', 'PGRST_ADMIN_SERVER_HOST': 'localhost', 'PGRST_JWT_SECRET': secret},
         (PORT_BASE + 2, 3000), ['CMD', 'postgrest', '--ready'])
    rest['depends_on'] = {'db': {'condition': 'service_healthy'}}
    rest['command'] = ['postgrest']
    storage = service('storage', {'ANON_KEY': state['secrets']['anon_key'], 'SERVICE_KEY': state['secrets']['service_key'],
         'POSTGREST_URL': 'http://rest:3000', 'AUTH_JWT_SECRET': secret, 'DATABASE_URL': dburl('supabase_storage_admin'),
         'STORAGE_PUBLIC_URL': ORIGIN, 'FILE_SIZE_LIMIT': '5252880', 'STORAGE_BACKEND': 'file',
         'GLOBAL_S3_BUCKET': 'mapeo-visual-' + run_id, 'FILE_STORAGE_BACKEND_PATH': '/var/lib/storage',
         'TENANT_ID': 'mapeo-visual-' + run_id, 'REGION': 'local', 'ENABLE_IMAGE_TRANSFORMATION': 'false', 'REQUEST_ALLOW_X_FORWARDED_PATH': 'true'},
         (PORT_BASE + 3, 5000), ['CMD', 'wget', '--no-verbose', '--tries=1', '--spider', 'http://storage:5000/status'])
    storage['depends_on'] = {'db': {'condition': 'service_healthy'}, 'rest': {'condition': 'service_healthy'}}
    storage['volumes'] = ['objects:/var/lib/storage']
    manifest = {'name': state['project'], 'services': {'db': db, 'mail': mail, 'auth': auth, 'rest': rest, 'storage': storage},
                'volumes': {name: {'labels': {'app.mapeo.lab.run': run_id}} for name in ['database', 'database-config', 'mail', 'objects']}}
    private_json(RUNTIME / 'compose.json', manifest)
    print(json.dumps({'created': state['project'], 'engine_id': info['ID'], 'origin': ORIGIN, 'credentials_printed': False}))


def migrate(state):
    verify(state)
    guarded = sql(state, "SELECT to_regclass('mapeo_lab_guard.identity') IS NOT NULL;") == 't'
    marker = sql(state, "SELECT to_regclass('private.commercial_lab_identity') IS NOT NULL;") == 't'
    if guarded:
        assert sql(state, 'SELECT run_id FROM mapeo_lab_guard.identity;') == state['run_id']
    elif marker:
        assert sql(state, 'SELECT run_id FROM private.commercial_lab_identity;') == state['run_id']
    else:
        assert sql(state, "SELECT count(*)=0 FROM auth.users;") == 't', 'No adoptar usuarios existentes.'
        if sql(state, "SELECT to_regnamespace('private') IS NULL;") == 't':
            snapshot = docker(state, ['exec', db_id(state), 'pg_dump', '-U', 'postgres', '-d', state.get('database','postgres')]).stdout
            backup = RUNTIME / 'before-application.sql'; backup.write_text(snapshot); backup.chmod(0o600)
        else:
            # Recovery of the first interrupted bootstrap, on this verified new engine only.
            first = sorted((REPO / 'supabase/migrations').glob('*.sql'))[0]
            ledger = json.loads(sql(state, "SELECT json_object_agg(version,checksum) FROM private.schema_migrations;"))
            assert ledger == {first.name: hashlib.sha256(first.read_bytes()).hexdigest()}
            assert (RUNTIME / 'before-application.sql').is_file()
    if not guarded:
        sql(state, "CREATE SCHEMA mapeo_lab_guard; REVOKE ALL ON SCHEMA mapeo_lab_guard FROM PUBLIC,anon,authenticated,service_role; CREATE TABLE mapeo_lab_guard.identity(run_id text PRIMARY KEY); INSERT INTO mapeo_lab_guard.identity VALUES('" + state['run_id'] + "');")
    applied = []
    for folder, table, owner in [('supabase/migrations', 'private.schema_migrations', False), ('supabase/storage', 'private.m04_storage_migrations', True)]:
        recorded = {}
        if sql(state, "SELECT to_regclass('" + table + "') IS NOT NULL;") == 't':
            recorded = json.loads(sql(state, "SELECT coalesce(json_object_agg(version,checksum),'{}'::json) FROM " + table + ';'))
        for path in sorted((REPO / folder).glob('*.sql')):
            source = path.read_text(); digest = hashlib.sha256(source.encode()).hexdigest()
            old = recorded.get(path.name, '')
            if old:
                assert old == digest, 'Migración aplicada divergente: ' + path.name
                continue
            assert source.strip().endswith('COMMIT;')
            receipt = "INSERT INTO " + table + "(version,checksum) VALUES ('" + path.name + "','" + digest + "');\nCOMMIT;"
            sql(state, re.sub(r'COMMIT;\s*$', receipt, source), owner)
            recorded[path.name] = digest
            applied.append(path.name)
            print('Aplicada en laboratorio: ' + path.name, flush=True)
    if not marker:
        sql(state, "CREATE TABLE private.commercial_lab_identity(run_id text PRIMARY KEY); REVOKE ALL ON private.commercial_lab_identity FROM PUBLIC,anon,authenticated,service_role; INSERT INTO private.commercial_lab_identity VALUES('" + state['run_id'] + "');")
    sql(state, "NOTIFY pgrst,'reload schema';")
    private_json(RUNTIME / 'migrations-result.json', {'applied_now': applied, 'run_id': state['run_id'], 'verified_at': time.time()})


def main():
    action = argparse.ArgumentParser(); action.add_argument('action', choices=['create', 'up', 'status', 'migrate', 'stop', 'backup']); args = action.parse_args()
    if args.action == 'create': create(); return
    state = load()
    if args.action == 'up': print(compose(state, ['up', '-d', '--wait', '--wait-timeout', '240']).stdout)
    elif args.action == 'status':
        rows=compose(state, ['ps', '--format', 'json']).stdout.strip().splitlines()
        for row in rows:
            item=json.loads(row)
            print(json.dumps({k:item.get(k) for k in ['Service','Name','State','Health','Ports']}))
    elif args.action == 'migrate': migrate(state)
    elif args.action == 'stop': print(compose(state, ['stop']).stdout)
    elif args.action == 'backup':
        verify(state)
        source = docker(state, ['exec', db_id(state), 'pg_dump', '-U', 'postgres', '-d', state.get('database','postgres')]).stdout
        target = RUNTIME / 'accepted-lab-backup.sql'; target.write_text(source); target.chmod(0o600)
        storage_id = compose(state, ['ps', '-q', 'storage']).stdout.strip()
        info = json.loads(docker(state, ['inspect', storage_id]).stdout)[0]
        assert info['Config']['Labels']['com.docker.compose.project'] == state['project']
        objects = docker(state, ['exec', storage_id, 'tar', '-cf', '-', '-C', '/var/lib/storage', '.'], binary=True).stdout
        files = RUNTIME / 'accepted-lab-objects.tar'; files.write_bytes(objects); files.chmod(0o600)
        result = {'run_id': state['run_id'], 'created_at': time.time(), 'target': TARGET, 'private': True,
                  'files': [{'path': str(target), 'sha256': hashlib.sha256(source.encode()).hexdigest()},
                            {'path': str(files), 'sha256': hashlib.sha256(objects).hexdigest()}]}
        private_json(RUNTIME / 'backup-result.json', result)
        print(json.dumps(result))


if __name__ == '__main__':
    try: main()
    except Exception as error:
        state = json.loads(STATE.read_text()) if STATE.exists() else {}
        print(clean_error(str(error), state), file=sys.stderr)
        raise SystemExit(1)
