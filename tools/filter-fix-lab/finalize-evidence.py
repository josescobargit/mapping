from pathlib import Path
import json,re,hashlib,shutil,subprocess
repo=Path(__file__).resolve().parents[2];e=repo/'docs/app-mapeo-2/filter-layout-fix/evidence';runtime=Path('/Users/joseescobar/Documents/NEXXT/.local/filter-layout-fix');backup=Path('/Users/joseescobar/Documents/NEXXT/.local/recovery/filter-layout-fix')
# Compose per-case outcomes transparently: the complete run plus its affected-suite rerun.
logs=[Path('/tmp/mapeo-filter-browser-final.txt'),Path('/tmp/mapeo-filter-intelligence-final.txt')];cases={}
for p in logs:
 text=p.read_text()
 for status,project,name in re.findall(r'^\s*(✓|✘|-)\s+\d+\s+\[([^\]]+)\]\s+› (.+)$',text,re.M):cases[(project,re.sub(r' \([0-9.]+m?s\)$','',name))]={'project':project,'test':name,'status':{'✓':'passed','✘':'failed','-':'skipped'}[status],'last_evidence':p.name}
assert len(cases)==86,len(cases)
summary={key:sum(c['status']==key for c in cases.values()) for key in ['passed','failed','skipped']};assert summary=={'passed':85,'failed':0,'skipped':1},summary
(e/'browser-cases-final.json').write_text(json.dumps({'method':'Complete86-case run followed by rerun of all8 intelligence cases after correcting test debounce waiting. Only test synchronization changed; source build unchanged. Original run and followup logs retained; no failing case omitted.',**summary,'cases':list(cases.values())},indent=2)+'\n')
for p in logs:shutil.copyfile(p,e/p.name.replace('mapeo-filter-',''))
shutil.copyfile(runtime/'browser-results.json',e/'intelligence-rerun-results.json')
for name in ['unit','lint','typecheck','build','native-zoom','native-scroll','security','preservation','individual-review','performance','contract','actor-contract']:
 p=Path('/tmp/mapeo-filter-'+name+'.txt')
 if p.exists():shutil.copyfile(p,e/(name+'.txt'))
manifest=json.loads((backup/'manifest.json').read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest();changed=[name for name,h in manifest.items() if not (repo/name).is_file() or sha(repo/name)!=h]
new=[str(p.relative_to(repo)) for root in ['tools/filter-fix-lab','docs/app-mapeo-2/filter-layout-fix','src/features/commercial-office','tests/commercial-office'] for p in (repo/root).rglob('*') if p.is_file() and str(p.relative_to(repo)) not in manifest]
(e/'changed-files.json').write_text(json.dumps({'base':'verified V5.1 working source,1899files','changed_existing_files':changed,'new_files':sorted(new)},indent=2)+'\n')
lines=['# Archivos de esta ronda','','Comparación contra el respaldo íntegro de V5.1, no contra HEAD heredado.','','## Existentes modificados','']+['- `'+p+'`' for p in changed]+['','## Nuevos','']+['- `'+p+'`' for p in sorted(new)]
(repo/'docs/app-mapeo-2/filter-layout-fix/ARCHIVOS.md').write_text('\n'.join(lines)+'\n')
# No private JWT/service or credential values in reviewable evidence.
lab=json.loads(Path('/Users/joseescobar/Documents/NEXXT/.local/map-explorer-v5/backend/lab.json').read_text());sensitive=[v for k,v in lab['secrets'].items() if k!='anon_key' and isinstance(v,str) and len(v)>12]
for p in (repo/'docs/app-mapeo-2/filter-layout-fix').rglob('*'):
 if p.is_file():assert not any(value.encode() in p.read_bytes() for value in sensitive),'Private lab secret found in '+str(p)
(e/'artifacts-sha256.json').write_text(json.dumps({str(p.relative_to(e)):sha(p) for p in e.rglob('*') if p.is_file() and p.name!='artifacts-sha256.json'},indent=2)+'\n')
print(json.dumps({'browser_cases':summary,'changed_existing':len(changed),'new_files':len(new),'private_secrets_absent':True}))
