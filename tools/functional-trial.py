#!/usr/bin/env python3
"""Ensayo móvil local con secretos nuevos; nunca publica acceso externo ni opera el principal."""
import argparse
import hashlib
import importlib.util
import json
import mimetypes
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import uuid
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'infra/mobile/.local'
PROJECT = 'mapeo-functional-20261103'
ORIGIN = 'http://127.0.0.1:5203'
PORT = '5203'
os.umask(0o077)
sys.dont_write_bytecode = True


def run(args, data=None):
    p = subprocess.run(args, input=data, stdout=subprocess.PIPE, stderr=subprocess.PIPE, cwd=ROOT)
    if p.returncode:
        BASE.mkdir(parents=True, exist_ok=True, mode=0o700)
        (BASE / ('error-' + uuid.uuid4().hex + '.log')).write_bytes(p.stderr + p.stdout)
        raise RuntimeError('Operación local no completada; diagnóstico privado conservado, sin imprimir secretos.')
    return p.stdout


def docker(*args, data=None):
    return run(['docker', *args], data)


def save(path, value):
    path.write_text(json.dumps(value, indent=2) + '\n')
    path.chmod(0o600)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def local_engine():
    assert not os.environ.get('DOCKER_HOST') and not os.environ.get('DOCKER_CONTEXT'), 'No se permiten motores alternativos'
    context = json.loads(docker('context', 'inspect'))[0]
    assert context['Endpoints']['docker']['Host'].startswith('unix://'), 'Motor no local'


def folder(project):
    assert project == PROJECT, 'Destino funcional distinto del identificado; operación denegada'
    path = BASE / project
    assert path.resolve().parent == BASE.resolve() and not path.is_symlink()
    return path


def compose(path, *args):
    return run(['docker', 'compose', '-f', str(path / 'compose.json'), *args])


def state(project, edge=True):
    local_engine()
    path = folder(project)
    assert json.loads((path / 'identity.json').read_text())['project'] == project
    ids = docker('ps', '-q', '--filter', 'label=com.docker.compose.project=' + project).decode().split()
    assert len(ids) == (10 if edge else 9), 'Número inesperado de servicios'
    peers = json.loads(docker('inspect', *ids))
    result = {}
    for item in peers:
        service = item['Config']['Labels']['com.docker.compose.service']
        assert item['State']['Running'] and item['State']['Health']['Status'] == 'healthy'
        ports = [x for values in item['NetworkSettings']['Ports'].values() for x in (values or [])]
        expected = [{'HostIp': '127.0.0.1', 'HostPort': PORT}] if service == 'edge' else []
        configured = [x for values in (item['HostConfig'].get('PortBindings') or {}).values() for x in (values or [])]
        assert ports == expected and configured == expected, 'Publicación no autorizada'
        config = json.loads((path / 'compose.json').read_text())
        declared = {v['target']: v for v in config['services'][service].get('volumes', [])}
        for mount in item['Mounts']:
            expected_mount = declared.get(mount['Destination'])
            assert expected_mount and expected_mount['type'] == mount['Type'], 'Montaje no declarado'
            if mount['Type'] == 'volume':
                assert mount['Name'] == config['volumes'][expected_mount['source']]['name'], 'Volumen distinto del manifiesto'
                assert mount['Name'].startswith(project + '_'), 'Volumen ajeno'
            if mount['Type'] == 'bind':
                expected_source = str(Path(expected_mount['source']).resolve())
                assert expected_source.startswith(str(path.resolve()) + '/'), 'Configuración compartida'
                # Docker Desktop can report the VM mount translation for this exact declared source.
                assert mount['Source'] in [expected_source, '/host_mnt' + expected_source], 'Bind distinto del manifiesto'
                assert mount['RW'] == (not expected_mount.get('read_only', False)), 'Modo de montaje distinto'
        assert '@sha256:' in item['Config']['Image']
        result[service] = item
    networks = {n for item in peers for n in item['NetworkSettings']['Networks']}
    inspected = json.loads(docker('network', 'inspect', *networks))
    assert all(x['Internal'] or x['Name'] == project + '_front' for x in inspected), 'Red ajena'
    assert all(all(n.endswith('_isolated') for n in item['NetworkSettings']['Networks']) for name,item in result.items() if name != 'edge'), 'Backend conectado a red frontal'
    result['maintenance'] = True  # Herramientas de inventario: DB postgres NUEVA, nunca origen.
    return result


def sql(s, text, storage_password=None):
    if storage_password is None:
        args = ['psql', '-X', '-qAt', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1']
    else:
        args = ['sh', '-c', 'IFS= read -r PGPASSWORD; export PGPASSWORD; exec psql -X -qAt -h 127.0.0.1 -U supabase_storage_admin -d postgres -v ON_ERROR_STOP=1']
        text = storage_password + '\n' + text
    return docker('exec', '-i', s['db']['Id'], *args, data=text.encode()).decode().strip()


def recovery_module():
    spec = importlib.util.spec_from_file_location('recovery', ROOT / 'tools/recovery-local.py')
    module = importlib.util.module_from_spec(spec); spec.loader.exec_module(module)
    return module


def private_env(path):
    return dict(line.split('=', 1) for line in (path / 'infra/supabase/.env').read_text().splitlines() if '=' in line)


def api(s, endpoint, body=None, method=None):
    # Transporte técnico interno exclusivamente para setup/verificación; no se publica ni imprime la respuesta.
    code = """const s=SPEC;const env=process.env;const r=await fetch('http://api-gw:8000'+s.path,{method:s.method,redirect:'error',headers:{apikey:env.SERVICE_KEY,Authorization:'Bearer '+env.SERVICE_KEY,'Content-Type':'application/json'},body:s.body===null?undefined:JSON.stringify(s.body),signal:AbortSignal.timeout(20000)});process.stdout.write(JSON.stringify({status:r.status,data:await r.json()}));""".replace('SPEC', json.dumps({'path': endpoint, 'method': method or ('GET' if body is None else 'POST'), 'body': body}))
    return json.loads(docker('exec', '-i', s['storage']['Id'], 'node', '--input-type=module', data=code.encode()))


def validate_origin(origin):
    assert origin == ORIGIN, 'Sólo el origen loopback funcional compilado'
    return ORIGIN


def edge_config(origin, build):
    """Lista cerrada de rutas de la aplicación; ningún fallback hacia Studio/Auth admin."""
    method = lambda pattern: {'name': ':method', 'string_match': {'safe_regex': {'regex': pattern}}}
    direct = lambda status: {'status': status}
    deny_origin = {'match': {'prefix': '/', 'headers': [{'name': 'origin', 'present_match': True}, {'name': 'origin', 'string_match': {'exact': origin}, 'invert_match': True}]}, 'direct_response': direct(403)}
    routes = [deny_origin, {'match': {'path': '/admin/v1/operations', 'headers': [method('POST')]}, 'route': {'cluster': 'personnel', 'timeout': '60s'}}]
    rpcs = {'start_session', 'touch_session', 'my_access', 'end_session', 'operator_apply', 'operator_status', 'operator_cancel'}
    for file in (ROOT / 'src/features').rglob('repository.ts'):
        rpcs.update(re.findall(r"'(m0[2-8]_[a-z_]+)'", file.read_text()))
    allow = [(f'/auth/v1/{name}', 'POST') for name in ['verify', 'token', 'logout']]
    allow += [(f'/auth/v1/{name}', 'GET') for name in ['health', 'settings', 'user']]
    allow += [(f'/rest/v1/{name}', 'GET|HEAD') for name in ['cities', 'zones', 'chains', 'stores', 'store_requests', 'visits', 'route_templates', 'form_templates']]
    allow += [('/rest/v1/rpc/' + name, 'POST') for name in sorted(rpcs)]
    allow += [('/storage/v1/object/mapeo-evidence', 'DELETE')]
    for path, methods in allow:
        routes.append({'match': {'path': path, 'headers': [method(methods)]}, 'route': {'cluster': 'api', 'timeout': '30s'}})
    for prefix, methods in [('/storage/v1/object/mapeo-evidence/', 'POST'), ('/storage/v1/object/mapeo-evidence/', 'GET|HEAD'), ('/storage/v1/object/authenticated/mapeo-evidence/', 'GET|HEAD')]:
        routes.append({'match': {'safe_regex': {'regex': prefix + '[a-zA-Z0-9_.-]+(/[a-zA-Z0-9_.-]+)*'}, 'headers': [method(methods)] + ([{'name': 'authorization', 'present_match': True}] if methods == 'GET|HEAD' else [])}, 'route': {'cluster': 'api', 'timeout': '30s'}})
    for file in sorted(build.rglob('*')):
        if not file.is_file() or file.suffix not in ['.html', '.js', '.css', '.svg', '.png', '.webmanifest', '.json', '.geojson']:
            continue
        assert file.stat().st_size < 2 * 1024 * 1024, 'Revisar tamaño de recurso estático'
        rel = file.relative_to(build).as_posix()
        mime = 'application/geo+json' if file.suffix == '.geojson' else 'application/manifest+json' if file.suffix == '.webmanifest' else mimetypes.guess_type(rel)[0] or 'application/octet-stream'
        for url in (['/', '/index.html'] if rel == 'index.html' else ['/' + rel, '/' + rel[:-5]] if file.suffix=='.html' else ['/' + rel]):
            routes.append({'match': {'path': url, 'headers': [method('GET|HEAD')]}, 'direct_response': {'status': 200, 'body': {'filename': '/frontend/' + rel}}, 'response_headers_to_add': [{'header': {'key': 'content-type', 'value': mime}, 'append_action': 'OVERWRITE_IF_EXISTS_OR_ADD'}]})
    routes.append({'match': {'prefix': '/'}, 'direct_response': direct(404)})
    headers = {'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY',
               'permissions-policy': 'geolocation=(self), camera=(self), microphone=()',
               'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"}
    manager = {'@type': 'type.googleapis.com/envoy.extensions.filters.network.http_connection_manager.v3.HttpConnectionManager', 'stat_prefix': 'mobile_trial', 'normalize_path': True, 'merge_slashes': False, 'path_with_escaped_slashes_action': 'REJECT_REQUEST', 'request_timeout': '30s', 'route_config': {'name': 'mobile', 'max_direct_response_body_size_bytes': 2097152, 'virtual_hosts': [{'name': 'trial', 'domains': ['127.0.0.1:' + PORT, 'edge:8080'], 'routes': routes, 'request_headers_to_remove': ['cookie', 'cf-access-jwt-assertion', 'cf-access-client-id', 'cf-access-client-secret', 'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto'], 'request_headers_to_add': [{'header': {'key': 'x-forwarded-proto', 'value': 'http'}, 'append_action': 'OVERWRITE_IF_EXISTS_OR_ADD'}], 'response_headers_to_remove': ['set-cookie', 'server', 'access-control-allow-origin', 'access-control-allow-credentials'], 'response_headers_to_add': [{'header': {'key': k, 'value': v}, 'append_action': 'OVERWRITE_IF_EXISTS_OR_ADD'} for k, v in headers.items()]}]}, 'http_filters': [{'name': 'envoy.filters.http.router', 'typed_config': {'@type': 'type.googleapis.com/envoy.extensions.filters.http.router.v3.Router'}}]}
    return {'static_resources': {'listeners': [{'name': 'mobile', 'address': {'socket_address': {'address': '0.0.0.0', 'port_value': 8080}}, 'filter_chains': [{'filters': [{'name': 'envoy.filters.network.http_connection_manager', 'typed_config': manager}]}]}], 'clusters': [{'name': 'personnel', 'type': 'STRICT_DNS', 'connect_timeout': '3s', 'load_assignment': {'cluster_name': 'personnel', 'endpoints': [{'lb_endpoints': [{'endpoint': {'address': {'socket_address': {'address': 'personnel', 'port_value': 8081}}}}]}]}}, {'name': 'api', 'type': 'STRICT_DNS', 'connect_timeout': '3s', 'load_assignment': {'cluster_name': 'api', 'endpoints': [{'lb_endpoints': [{'endpoint': {'address': {'socket_address': {'address': 'api-gw', 'port_value': 8000}}}}]}]}}]}}


def prepare(origin):
    local_engine(); origin = validate_origin(origin)
    project = PROJECT; path = folder(project); assert not docker('ps','-aq','--filter','label=com.docker.compose.project='+project).strip(); assert not any(v.startswith(project+'_') for v in docker('volume','ls','-q').decode().split()); assert not any(v.startswith(project+'_') for v in docker('network','ls','--format','{{.Name}}').decode().split()); path.mkdir(parents=True, mode=0o700)
    base = path / 'infra/supabase'
    base.mkdir(parents=True, mode=0o700)
    for name in ['upstream', 'gateway']: shutil.copytree(ROOT/'infra/supabase'/name,base/name)
    for name in ['generate-env.py','compose.yaml','images.lock.json','upstream.lock.json']: shutil.copy2(ROOT/'infra/supabase'/name,base/name)
    run(['python3', str(base / 'generate-env.py')])
    env = private_env(path); env.update(SITE_URL=origin, SUPABASE_PUBLIC_URL=origin, API_EXTERNAL_URL=origin, STUDIO_DEFAULT_PROJECT='APP MAPEO ensayo aislado', STORAGE_TENANT_ID=project, GLOBAL_S3_BUCKET=project)
    (base / '.env').write_text(''.join(k + '=' + v + '\n' for k, v in env.items()))
    config = json.loads(run(['docker', 'compose', '--env-file', str(base / '.env'), '-f', str(base / 'compose.yaml'), 'config', '--format', 'json']))
    config['name'] = project; config['networks'] = {'default': {'name': project + '_isolated', 'internal': True}, 'front': {'name': project + '_front'}}
    config['volumes'] = {k: {'name': project + '_' + k} for k in config['volumes']}
    for item in config['services'].values():
        item.pop('ports', None); item.pop('container_name', None); item['restart'] = 'no'
        assert '@sha256:' in item['image']; docker('image', 'inspect', item['image'])
    # CORS interno deja de aceptar cualquier origen; gateway interno no registra URLs o referers.
    lds = base / 'gateway/lds.template.yaml'; text = lds.read_text()
    text = re.sub(r'              access_log:\n.*?(?=              route_config:)', '              access_log: []\n', text, flags=re.S)
    text = text.replace('                        - safe_regex:\n                            regex: .*', '                        - exact: ' + origin)
    lds.write_text(text)
    build_env = {k: v for k, v in os.environ.items() if not k.startswith('VITE_')}
    build_env.update(VITE_MAPEO_TRIAL_ORIGIN=origin, VITE_SUPABASE_URL=origin, VITE_SUPABASE_ANON_KEY=env['ANON_KEY'])
    p = subprocess.run(['node', 'node_modules/vite/bin/vite.js', 'build', '--mode', 'functional-trial'], cwd=ROOT, env=build_env, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if p.returncode:
        (path / 'build-error.log').write_bytes(p.stdout + p.stderr); raise RuntimeError('Build de ensayo falló; diagnóstico privado')
    shutil.copytree(ROOT / 'dist-functional', path / 'frontend')
    save(path / 'edge.json', edge_config(origin, path / 'frontend'))
    config['services']['edge'] = {'image': config['services']['api-gw']['image'], 'platform': 'linux/arm64', 'entrypoint': ['envoy'], 'command': ['-c', '/etc/mobile-edge.json', '--log-level', 'error'], 'restart': 'no', 'networks': ['default','front'], 'depends_on': {'api-gw': {'condition': 'service_healthy'}}, 'volumes': [{'type': 'bind', 'source': str(path / 'frontend'), 'target': '/frontend', 'read_only': True}, {'type': 'bind', 'source': str(path / 'edge.json'), 'target': '/etc/mobile-edge.json', 'read_only': True}], 'ports': [{'target': 8080, 'published': PORT, 'host_ip': '127.0.0.1', 'protocol': 'tcp'}], 'healthcheck': {'test': ['CMD-SHELL', "timeout 1 bash -c '</dev/tcp/127.0.0.1/8080'"], 'interval': '5s', 'timeout': '5s', 'retries': 10}}
    shutil.copytree(ROOT/'backend',path/'backend')
    config['services']['personnel'] = {'image': config['services']['storage']['image'], 'platform':'linux/arm64', 'entrypoint':['node'], 'command':['/opt/personnel/local-http.mjs'], 'restart':'no', 'networks':['default'], 'depends_on':{'api-gw':{'condition':'service_healthy'}}, 'volumes':[{'type':'bind','source':str(path/'backend'),'target':'/opt/personnel','read_only':True}], 'environment':{'APP_ORIGIN':origin,'SUPABASE_URL':'http://api-gw:8000','SUPABASE_PUBLIC_KEY':env['ANON_KEY'],'SUPABASE_SERVICE_KEY':env['SERVICE_ROLE_KEY']}, 'healthcheck':{'test':['CMD','node','-e',"fetch('http://127.0.0.1:8081/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"],'interval':'5s','timeout':'5s','retries':10}}
    save(path / 'compose.json', config)
    save(base / 'compose.yaml', config)  # También la copia auxiliar apunta sólo al ensayo, nunca al principal.
    sources = {}
    for source in [*ROOT.glob('src/**/*'), *ROOT.glob('tools/*'), ROOT / 'index.html', ROOT / 'vite.config.ts', ROOT / 'package.json', ROOT / 'package-lock.json']:
        if source.is_file() and source.suffix in ['.ts', '.tsx', '.css', '.mjs', '.py', '.json', '.html']: sources[str(source.relative_to(ROOT))] = digest(source)
    save(path / 'identity.json', {'project': project, 'origin': origin, 'external_enabled': False, 'kind': 'functional-local', 'port': PORT, 'sources': sources, 'code_commit': None})
    print(project)
    return project


def start(project):
    path = folder(project); config = json.loads((path / 'compose.json').read_text())
    expected_checksums=json.loads((path/'migration-checksums.json').read_text())
    current_checksums={str(f.relative_to(ROOT/'supabase')):digest(f) for directory in ['migrations','storage'] for f in (ROOT/'supabase'/directory).glob('*.sql')}
    assert current_checksums==expected_checksums, 'Migraciones distintas del ensayo aprobado; no se arranca ni aplica nada'
    existing = set(docker('volume', 'ls', '-q').decode().split())
    ids = docker('ps', '-aq', '--filter', 'label=com.docker.compose.project=' + project).decode().split()
    if not ids: assert not existing.intersection(v['name'] for v in config['volumes'].values()), 'No reutilizar volúmenes'
    compose(path, 'up', '-d', '--pull', 'never', '--wait', '--wait-timeout', '180')
    s = state(project); env = private_env(path)
    for directory, ledger, password in [('migrations', 'schema_migrations', None), ('storage', 'm04_storage_migrations', env['POSTGRES_PASSWORD'])]:
        for file in sorted((ROOT / 'supabase' / directory).glob('*.sql')):
            exists = sql(s, "SELECT to_regclass('private." + ledger + "') IS NOT NULL") == 't'
            if exists:
                previous = sql(s, "SELECT checksum FROM private." + ledger + " WHERE version='" + file.name + "'")
                if previous: assert previous == digest(file); continue
            if directory == 'migrations' and not exists:
                assert sql(s, "SELECT (SELECT count(*) FROM pg_tables WHERE schemaname='public')=0 AND (SELECT count(*) FROM auth.users)=0 AND to_regnamespace('private') IS NULL") == 't'
            source = file.read_text(); assert 'BEGIN;' in source and source.rstrip().endswith('COMMIT;')
            transaction = re.sub(r'COMMIT;\s*$', "INSERT INTO private." + ledger + "(version,checksum) VALUES('" + file.name + "','" + digest(file) + "'); COMMIT;", source)
            sql(s, transaction, password)
    response = api(s, '/storage/v1/bucket/mapeo-evidence')
    if response['status'] in [400, 404]:
        response = api(s, '/storage/v1/bucket', {'id': 'mapeo-evidence', 'name': 'mapeo-evidence', 'public': False, 'file_size_limit': 10485760, 'allowed_mime_types': ['image/jpeg', 'image/png', 'image/webp']})
    assert response['status'] in [200, 201]
    verify(project)


def verify(project):
    s = state(project); module = recovery_module(); inventory = module.snapshot(s)
    assert (len(inventory['migrations']['application']), len(inventory['migrations']['storage'])) == (38, 2)
    result = {'project': project, 'healthy_services': 10, 'only_host_binding': '127.0.0.1:' + PORT, 'backend_network_internal': True, 'migrations': [38, 2], 'rls_tables': int(sql(s, "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('public','private') AND c.relrowsecurity")), 'bucket_private': api(s, '/storage/v1/bucket/mapeo-evidence')['data']['public'] is False}
    assert result['bucket_private']; save(folder(project) / 'verification.json', result); print(json.dumps(result))
    return s


def rebuild(project):
    path=folder(project); identity=json.loads((path/'identity.json').read_text()); env=private_env(path)
    build_env={k:v for k,v in os.environ.items() if not k.startswith('VITE_')}
    build_env.update(VITE_MAPEO_TRIAL_ORIGIN=identity['origin'], VITE_SUPABASE_URL=identity['origin'], VITE_SUPABASE_ANON_KEY=env['ANON_KEY'])
    p=subprocess.run(['node','node_modules/vite/bin/vite.js','build','--mode','functional-trial'],cwd=ROOT,env=build_env,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    if p.returncode: (path/'build-error.log').write_bytes(p.stdout+p.stderr); raise RuntimeError('Build falló')
    build=path/('frontend-'+uuid.uuid4().hex[:8]); shutil.copytree(ROOT/'dist-functional',build)
    save(path/'edge.json',edge_config(identity['origin'],build)); config=json.loads((path/'compose.json').read_text())
    config['services']['edge']['volumes'][0]['source']=str(build);save(path/'compose.json',config);save(path/'infra/supabase/compose.yaml',config)
    sources={}
    for source in [*ROOT.glob('src/**/*'),*ROOT.glob('tools/*'),ROOT/'index.html',ROOT/'vite.config.ts',ROOT/'package.json',ROOT/'package-lock.json']:
        if source.is_file() and source.suffix in ['.ts','.tsx','.css','.mjs','.py','.json','.html']: sources[str(source.relative_to(ROOT))]=digest(source)
    identity.update(sources=sources,code_commit=None); identity.pop('code_tag',None);save(path/'identity.json',identity)
    for f in (ROOT/'backend').glob('*.mjs'): shutil.copy2(f,path/'backend'/f.name)
    compose(path,'up','-d','--pull','never','--wait','--wait-timeout','90','edge','personnel');compose(path,'up','-d','--no-deps','--pull','never','--wait','--wait-timeout','60','--force-recreate','personnel');verify(project)


def seal(project, tag):
    path = folder(project); identity = json.loads((path / 'identity.json').read_text())
    run(['git', 'diff', '--exit-code', tag, '--'])
    for name, sha in identity['sources'].items():
        assert hashlib.sha256(run(['git', 'show', tag + ':' + name])).hexdigest() == sha, 'Reconstruir ensayo con fuentes finales'
    identity['code_tag'] = tag; identity['code_commit'] = run(['git', 'rev-parse', tag + '^{commit}']).decode().strip(); save(path / 'identity.json', identity)
    print('Versión exacta asociada al ensayo; no se habilita acceso externo.')


def main():
    parser = argparse.ArgumentParser(description=__doc__); parser.add_argument('mode', choices=['prepare', 'start', 'verify', 'stop', 'seal', 'rebuild']); parser.add_argument('project', nargs='?'); parser.add_argument('--origin', default=ORIGIN); parser.add_argument('--tag')
    args = parser.parse_args(); local_engine()
    if args.mode == 'prepare': return prepare(args.origin)
    path = folder(args.project)
    if args.mode == 'start': start(args.project)
    elif args.mode == 'verify': verify(args.project)
    elif args.mode == 'rebuild': rebuild(args.project)
    elif args.mode == 'stop': compose(path, 'stop'); print('Ensayo detenido; volúmenes conservados.')
    else: assert args.tag; seal(args.project, args.tag)


if __name__ == '__main__':
    try: main()
    except Exception as error:
        print('Operación detenida: ' + (str(error) if isinstance(error, AssertionError) else type(error).__name__) + '. Sin imprimir datos privados.', file=sys.stderr); sys.exit(1)
