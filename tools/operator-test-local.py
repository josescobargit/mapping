#!/usr/bin/env python3
"""Adapta transportes de copias de las pruebas a una recuperación sin puertos.
No cambia los runners fuente ni puede apuntar al proyecto original.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import sys
import time

ROOT = Path(__file__).resolve().parents[1]
os.umask(0o077)
sys.dont_write_bytecode = True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('project')
    parser.add_argument('--integration', action='store_true')
    parser.add_argument('--report-file', help='Resultado nuevo privado bajo backups/, sin cambiar informes históricos')
    args = parser.parse_args()
    report = None
    if args.report_file:
        report = (ROOT / args.report_file).resolve()
        assert (ROOT / 'backups').resolve() in report.parents and not report.exists(), 'Acta privada nueva requerida'
        report.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    assert args.project.startswith('mapeo-recovery-')
    spec = importlib.util.spec_from_file_location('recovery', ROOT / 'tools/recovery-local.py')
    recovery = importlib.util.module_from_spec(spec); spec.loader.exec_module(recovery)
    recovery.ensure_local()
    before = recovery.snapshot(recovery.states(recovery.SOURCE))
    state = recovery.states(args.project)
    work = Path(tempfile.mkdtemp(prefix='app-mapeo-operator-tests-', dir='/private/tmp'))
    shutil.copytree(ROOT / 'supabase', work / 'supabase', ignore=shutil.ignore_patterns('.local', '.temp', '.branches', '__pycache__'))
    shutil.copytree(ROOT / 'docs/fase-2', work / 'docs/fase-2')
    (work / 'package.json').write_text('{"type":"module"}\n')
    module_url = (ROOT / 'supabase/scripts/operator-context.mjs').as_uri()
    adapter = """/* Temporary test transport only. */
import{context,command,literal}from MODULE;
import{writeFileSync}from'node:fs';import{spawnSync}from'node:child_process';
const ctx=context(PROJECT);export const root=ROOT;export const api='http://127.0.0.1:54321';export const container=ctx.db.Id;export{literal};
export const localKeys=()=>({public:ctx.publicKey,service:ctx.serviceKey});export const verifyLocal=()=>context(PROJECT);export const docker=(args,input)=>command(['docker',...args],input);
export function sql(text){const r=spawnSync('docker',['exec','-i',container,'psql','-X','-qAt','-U','postgres','-d','mapeo_recovered','-v','ON_ERROR_STOP=1'],{input:text,encoding:'utf8',maxBuffer:32*1024*1024});if(r.status!==0){writeFileSync(root+'sql-error.log',r.stderr,{mode:0o600});throw Error('SQL de ensayo falló; diagnóstico privado.')}return r.stdout}
""".replace('MODULE', json.dumps(module_url)).replace('PROJECT', json.dumps(args.project)).replace('ROOT', json.dumps(str(work) + '/'))
    (work / 'supabase/scripts/local-db.mjs').write_text(adapter)
    bridge = """import{spawn}from'node:child_process';import{context}from MODULE;
const ctx=context(PROJECT);globalThis.fetch=async(input,init={})=>{const url=new URL(String(input));if(url.origin!=='http://127.0.0.1:54321')throw Error('Destino no local bloqueado');const spec={path:url.pathname+url.search,method:init.method||'GET',headers:[...new Headers(init.headers)],body:init.body===undefined?null:Buffer.from(init.body).toString('base64')};
const code=`const s=${JSON.stringify(spec)};try{const r=await fetch('http://api-gw:8000'+s.path,{method:s.method,headers:s.headers,redirect:'error',body:s.body===null?undefined:Buffer.from(s.body,'base64'),signal:AbortSignal.timeout(25000)});process.stdout.write(JSON.stringify({status:r.status,headers:[...r.headers],body:Buffer.from(await r.arrayBuffer()).toString('base64')}))}catch{process.exitCode=1}`;
const raw=await new Promise((resolve,reject)=>{const p=spawn('docker',['exec','-i',ctx.storage.Id,'node','--input-type=module']);const out=[];p.stdout.on('data',b=>out.push(b));p.stderr.resume();p.on('error',()=>reject(Error('Transporte aislado falló')));p.on('close',code=>code===0?resolve(Buffer.concat(out).toString()):reject(Error('Respuesta aislada no confirmada')));p.stdin.end(code)});const r=JSON.parse(raw);return new Response([204,205,304].includes(r.status)?null:Buffer.from(r.body,'base64'),{status:r.status,headers:r.headers})};
""".replace('MODULE', json.dumps(module_url)).replace('PROJECT', json.dumps(args.project))
    (work / 'bridge.mjs').write_text(bridge)
    env = dict(os.environ)
    result = {'project': args.project, 'passed': False, 'at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'work': str(work), 'groups': {}}

    def node(script, name, extra=None):
        with (work / (name + '.log')).open('wb') as log:
            completed = subprocess.run(['node', '--import', str(work / 'bridge.mjs'), str(script)], cwd=work, env={**env, **(extra or {})}, stdout=log, stderr=log)
        assert completed.returncode == 0, name + ': fallo; consultar log privado'
        print(name + ': aprobado', flush=True)

    try:
        node(work / 'supabase/scripts/migrate-local.mjs', 'migraciones')
        if args.integration:
            env['MAPEO_OPERATOR_TEST_PROJECT'] = args.project
            env['MAPEO_OPERATOR_TEST_ADAPTER'] = str(work / 'supabase/scripts/operator-auth.mjs')
            node(ROOT / 'supabase/tests/operator.mjs', 'aprovisionamiento')
            result['groups'] = json.loads((work / 'operator-results.json').read_text())
        else:
            for module, script in [('M01','run-local'),('AUTH','auth-access'),('M02','m02'),('M03','m03'),('M04','m04'),('M05','m05'),('M06','m06'),('M07','m07')]:
                flag = 'MAPEO_' + module + '_ALLOW_FIXTURES'
                node(work / 'supabase/tests' / (script + '.mjs'), module, {flag: 'LOCAL_DESECHABLE_AUTORIZADO'})
                result['groups'][module] = json.loads((work / 'docs/fase-2' / (module + '_RESULTADOS.json')).read_text())
        assert recovery.snapshot(recovery.states(recovery.SOURCE)) == before, 'El original cambió'
        result['passed'] = True; result['original_unchanged'] = True
    finally:
        if report:
            with report.open('x') as output:
                json.dump(result, output, indent=2); output.write('\n')
        else:
            (ROOT / 'docs/fase-2' / ('APROVISIONAMIENTO_PRUEBAS.json' if args.integration else 'APROVISIONAMIENTO_REGRESIONES.json')).write_text(json.dumps(result, indent=2) + '\n')
    return work


if __name__ == '__main__':
    main()
