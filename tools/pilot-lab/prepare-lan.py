#!/usr/bin/env python3
"""Add a private LAN IP to the Phase 3 leaf; never enable a listener or install trust."""
from pathlib import Path
import ipaddress,json,subprocess,sys,secrets
root=Path('/Users/joseescobar/Documents/NEXXT/.local/l3-20261109/source/tls')
value=sys.argv[1] if len(sys.argv)>1 else subprocess.check_output(['ipconfig','getifaddr','en0'],text=True).strip()
ip=ipaddress.ip_address(value)
assert any(ip in ipaddress.ip_network(n) for n in ['10.0.0.0/8','172.16.0.0/12','192.168.0.0/16']),'Only a private RFC1918 address is accepted'
assert root.is_dir() and (root/'ca.key').is_file()
(root/'server.ext').write_text('basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\nsubjectAltName=DNS:localhost,IP:127.0.0.1,IP:'+value+'\n')
subprocess.run(['openssl','x509','-req','-in',str(root/'server.csr'),'-CA',str(root/'ca.crt'),'-CAkey',str(root/'ca.key'),'-set_serial',str(secrets.randbits(128)),'-out',str(root/'server.crt.new'),'-days','14','-sha256','-extfile',str(root/'server.ext')],check=True,capture_output=True)
subprocess.run(['openssl','verify','-CAfile',str(root/'ca.crt'),str(root/'server.crt.new')],check=True,capture_output=True)
(root/'server.crt.new').chmod(0o600);(root/'server.crt.new').replace(root/'server.crt')
info=json.loads((root.parent/'tls.json').read_text());info['ips']=['127.0.0.1',value];info['https_origins']=['https://'+v+':5443' for v in info['ips']]
(root.parent/'tls.json').write_text(json.dumps(info,indent=2)+'\n');(root.parent/'tls.json').chmod(0o600)
print(json.dumps({'certificate_ready':True,'lan_listener_enabled':False,'root_trust_installed':False}))
