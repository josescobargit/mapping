#!/usr/bin/env python3
"""Create a private, short-lived laboratory CA and leaf; never install trust."""
from pathlib import Path
import json,subprocess,ipaddress,os,secrets
target=os.environ.get('MAPEO_PILOT_TARGET','source');assert target in ['source','restore']
port='5463' if target=='source' else '5464'
root=Path('/Users/joseescobar/Documents/NEXXT/.local/m5-20261110')/target/'tls';root.mkdir(mode=0o700)
assert not (root/'ca.key').exists(),'Never overwrite an existing laboratory CA'
ips=['127.0.0.1']
for interface in ['en0','en1']:
 result=subprocess.run(['ipconfig','getifaddr',interface],capture_output=True,text=True)
 value=result.stdout.strip()
 try:
  ip=ipaddress.ip_address(value)
  if ip.version==4 and (value.startswith('10.') or value.startswith('192.168.') or ip in ipaddress.ip_network('172.16.0.0/12')):ips.append(value)
 except ValueError:pass
ips=list(dict.fromkeys(ips))
def run(*args):subprocess.run(['openssl',*args],check=True,capture_output=True)
run('ecparam','-name','prime256v1','-genkey','-noout','-out',str(root/'ca.key'))
run('req','-x509','-new','-key',str(root/'ca.key'),'-sha256','-days','30','-subj','/CN=APP MAPEO Fase 3 CA FICTICIA','-addext','basicConstraints=critical,CA:TRUE,pathlen:0','-addext','keyUsage=critical,keyCertSign,cRLSign','-out',str(root/'ca.crt'))
run('ecparam','-name','prime256v1','-genkey','-noout','-out',str(root/'server.key'))
run('req','-new','-key',str(root/'server.key'),'-subj','/CN=APP MAPEO laboratorio Fase 3','-out',str(root/'server.csr'))
(root/'server.ext').write_text('basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:localhost,'+','.join('IP:'+i for i in ips)+'\n')
run('x509','-req','-in',str(root/'server.csr'),'-CA',str(root/'ca.crt'),'-CAkey',str(root/'ca.key'),'-set_serial',str(secrets.randbits(128)),'-out',str(root/'server.crt'),'-days','14','-sha256','-extfile',str(root/'server.ext'))
for p in root.iterdir():p.chmod(0o600)
(root/'ca.crt').chmod(0o644)
fingerprint=subprocess.check_output(['openssl','x509','-in',str(root/'ca.crt'),'-noout','-fingerprint','-sha256'],text=True).strip()
(root.parent/'tls.json').write_text(json.dumps({'ips':ips,'https_origins':['https://'+i+':'+port for i in ips],'ca_fingerprint':fingerprint,'private_ca_not_installed':True},indent=2)+'\n')
(root.parent/'tls.json').chmod(0o600)
print(json.dumps({'https_prepared':True,'ca_installed':False,'lan_enabled':False,'san_count':len(ips)}))
