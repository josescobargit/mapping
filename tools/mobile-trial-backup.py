#!/usr/bin/env python3
"""Respalda sólo un ensayo marcado; restaura con herramientas verificadas en NUEVOS volúmenes sin puertos."""
import importlib.util
import json
import os
from pathlib import Path
import shutil
import sys
import time
import uuid

ROOT=Path(__file__).resolve().parents[1]
os.umask(0o077);sys.dont_write_bytecode=True
spec=importlib.util.spec_from_file_location('trial',ROOT/'tools/mobile-trial.py');t=importlib.util.module_from_spec(spec);spec.loader.exec_module(t)
r=t.recovery_module()


def backup(project):
    path=t.folder(project);identity=json.loads((path/'identity.json').read_text());tag=identity.get('code_tag')
    assert tag and identity.get('code_commit'),'Sellar versión Git antes de respaldar'
    t.run(['git','diff','--exit-code',tag,'--'])
    assert not t.run(['git','ls-files','--others','--exclude-standard']).strip(),'Registrar fuentes antes del respaldo'
    s=t.state(project);before=r.snapshot(s)
    bundle=ROOT/'backups'/('mobile-trial-'+uuid.uuid4().hex[:12]);bundle.mkdir(parents=True,mode=0o700)
    (bundle/'config').mkdir();shutil.copytree(path/'infra',bundle/'config/infra')
    config=json.loads((path/'compose.json').read_text());edge=config['services'].pop('edge');config['networks']={'default':{'name':project+'_isolated','internal':True}}
    t.save(bundle/'compose-source.json',config);t.save(bundle/'database-inventory.json',before)
    t.run(['git','bundle','create',str(bundle/'code.bundle'),tag])
    (bundle/'recovery-tools').mkdir()
    for name in ['recovery-local.py','recovery-probe.mjs','mobile-trial.py','mobile-trial-backup.py','mobile-trial-context.mjs','mobile-operator.mjs','mobile-trial-check.mjs']:
        shutil.copy2(ROOT/'tools'/name,bundle/'recovery-tools'/name)
    (bundle/'edge').mkdir();shutil.copytree(Path(edge['volumes'][0]['source']),bundle/'edge/frontend');shutil.copy2(path/'edge.json',bundle/'edge/edge.json');t.save(bundle/'edge/service.json',edge)
    shutil.copy2(path/'sample.json',bundle/'sample.json');shutil.copy2(path/'identity.json',bundle/'identity.json')
    gate=r.lock(s)
    try:
        before=r.snapshot(s);t.save(bundle/'database-inventory.json',before)
        for filename,args in [('postgres.dump',['pg_dump','-U','supabase_admin','-d','postgres','--format=custom']),('roles.sql',['pg_dumpall','-U','supabase_admin','--roles-only'])]:
            (bundle/filename).write_bytes(t.docker('exec',s['db']['Id'],*args))
        t.save(bundle/'database-settings.json',json.loads(r.sql(s,"SELECT row_to_json(x) FROM(SELECT pg_get_userbyid(datdba) AS owner,datacl::text AS acl FROM pg_database WHERE datname=current_database())x")))
        image=s['db']['Config']['Image']
        for key,(service,destination) in r.ARCHIVES.items():
            (bundle/(key+'.tar')).write_bytes(t.docker('run','--rm','--pull=never','--network','none','--user','0','--entrypoint','tar','-v',r.volume(s,service,destination)+':/source:ro',image,'-C','/source','-cf','-','.'))
        t.save(bundle/'mail-export.json',r.probe(s,{'mode':'mail'}));t.save(bundle/'storage-objects.json',r.probe(s,{'mode':'objects'}))
        assert r.snapshot(s)==before,'Ensayo cambió durante copia'
    finally:
        gate.stdin.write(b'ROLLBACK;\n');gate.stdin.close();assert gate.wait(timeout=15)==0
    files={}
    for file in bundle.rglob('*'):
        if file.is_file():file.chmod(0o600);files[str(file.relative_to(bundle))]={'sha256':t.digest(file),'bytes':file.stat().st_size}
        elif file.is_dir():file.chmod(0o700)
    manifest={'format':1,'created_at':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'source_project':project,'code_tag':tag,'code_commit':identity['code_commit'],'images':{k:{'image':v['Config']['Image'],'id':v['Image']} for k,v in s.items() if k not in ['maintenance','edge']},'consistent_tables_locked':True,'files':files}
    t.save(bundle/'manifest.json',manifest);(bundle/'manifest.sha256').write_text(t.digest(bundle/'manifest.json')+'\n')
    r.verify(bundle);print(str(bundle));return bundle


def restore(bundle):
    bundle=bundle.resolve();assert (ROOT/'backups').resolve() in bundle.parents
    identity=json.loads((bundle/'identity.json').read_text());assert identity['project'].startswith('mapeo-trial-')
    project,s,result=r.restore(bundle)  # 8 servicios en red interna, sin publicación y con volúmenes nuevos.
    path=ROOT/'supabase/.local'/project/'mobile-edge';path.mkdir(mode=0o700);shutil.copytree(bundle/'edge/frontend',path/'frontend');shutil.copy2(bundle/'edge/edge.json',path/'edge.json')
    edge=json.loads((bundle/'edge/service.json').read_text());edge.pop('ports',None);edge.pop('depends_on',None);edge['networks']=['default']
    edge['volumes'][0]['source']=str(path/'frontend');edge['volumes'][1]['source']=str(path/'edge.json')
    t.save(path/'compose.json',{'name':project,'networks':{'default':{'name':project+'_isolated','external':True}},'services':{'edge':edge}})
    t.compose(path,'up','-d','--pull','never','--wait','--wait-timeout','90')
    ids=t.docker('ps','-q','--filter','label=com.docker.compose.project='+project).decode().split();peers=json.loads(t.docker('inspect',*ids))
    assert len(peers)==9 and all(p['State']['Health']['Status']=='healthy' and not p['HostConfig'].get('PortBindings') for p in peers)
    original_sample=json.loads((bundle/'sample.json').read_text())
    checks=r.probe(s,{'mode':'check',**original_sample})
    expected=t.digest(path/'frontend/index.html')
    code="const r=await fetch('http://edge:8080/');if(r.status!==200)throw Error('Frontend restaurado no disponible');const {createHash}=await import('node:crypto');process.stdout.write(createHash('sha256').update(Buffer.from(await r.arrayBuffer())).digest('hex'));"
    assert t.docker('exec','-i',s['storage']['Id'],'node','--input-type=module',data=code.encode()).decode()==expected
    result.update(passed=True,restored_frontend_sha256=expected,healthy_services=9,access_checks=checks,source_project=identity['project'],code_commit=identity['code_commit'])
    t.save(bundle/('restore-'+project+'.json'),result)
    # Preserva datos/cuentas ficticias sólo en copias detenidas; jamás borrar volúmenes.
    t.docker('stop',*ids)
    print(json.dumps(result));return result


if __name__=='__main__':
    try:
        mode,value=sys.argv[1:]
        if mode=='backup':backup(value)
        elif mode=='restore':restore(ROOT/value)
        else:raise ValueError('Usar backup PROYECTO | restore backups/PAQUETE')
    except Exception as error:
        print('Operación de recuperación detenida: '+type(error).__name__+'. No se imprime contenido privado.',file=sys.stderr);sys.exit(1)
