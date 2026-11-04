#!/usr/bin/env python3
"""Build public local GeoJSON, never operational data. No network or third-party libraries."""
from pathlib import Path
import json,hashlib,math
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'cartography/cities-source'
DEST=ROOT/'public/cartography/cities'
DEST.mkdir(parents=True,exist_ok=True)
def dump(value):return json.dumps(value,ensure_ascii=False,separators=(',',':')).encode()
def bounds(coords):return [min(c[1] for c in coords),min(c[0] for c in coords),max(c[1] for c in coords),max(c[0] for c in coords)]
def union(boxes):return [min(b[0] for b in boxes),min(b[1] for b in boxes),max(b[2] for b in boxes),max(b[3] for b in boxes)]
def simplify(points,tolerance):
 if len(points)<3:return points
 a,b=points[0],points[-1];dx=b[0]-a[0];dy=b[1]-a[1];den=dx*dx+dy*dy
 distances=[]
 for p in points[1:-1]:
  t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)) if den else 0
  distances.append((p[0]-a[0]-t*dx)**2+(p[1]-a[1]-t*dy)**2)
 distance=max(distances,default=0)
 if distance<=tolerance*tolerance:return [a,b]
 index=distances.index(distance)+1
 return simplify(points[:index+1],tolerance)[:-1]+simplify(points[index:],tolerance)
def write_features(prefix,features):
 payload=dump({'type':'FeatureCollection','features':features});sha=hashlib.sha256(payload).hexdigest();name=prefix+'-'+sha[:12]+'.geojson'
 assert len(payload)<2*1024*1024
 file=DEST/name
 if file.exists():assert file.read_bytes()==payload
 else:file.write_bytes(payload)
 return {'path':'/cartography/cities/'+name,'bytes':len(payload),'sha256':sha,'features':len(features)}
discovery=json.loads((SOURCE/'discovery.json').read_text())
catalog={'license':'ODbL-1.0','attribution':'© OpenStreetMap contributors','source':'https://overpass-api.de/api/interpreter','cities':[]}
for city,relation,center in [('guayaquil',109443,[-2.17,-79.91]),('quito',113714,[-0.18,-78.49])]:
 raw=(SOURCE/(city+'.json')).read_bytes();data=json.loads(raw);assert not data.get('remark')
 areas=[e for e in discovery['elements'] if e['id']==relation];assert len(areas)==1
 boundary=areas[0]['bounds'];extent=[boundary['minlat'],boundary['minlon'],boundary['maxlat'],boundary['maxlon']]
 grid={};overview=[];counts={'roads':0,'areas':0,'places':0};ids=set()
 for e in data['elements']:
  tags=e.get('tags',{});props={k:tags[k] for k in ['name','highway','natural','leisure','waterway','place','ref'] if k in tags}
  if e['type']=='node':
   coords=[[round(e['lon'],6),round(e['lat'],6)]];geometry={'type':'Point','coordinates':coords[0]};counts['places']+=1
  elif e['type']=='way' and e.get('geometry'):
   coords=[[round(p['lon'],6),round(p['lat'],6)] for p in e['geometry'] if p is not None and 'lat' in p and 'lon' in p]
   if len(coords)<2:continue
   polygon=not tags.get('highway') and coords[0]==coords[-1] and len(coords)>=4
   geometry={'type':'Polygon' if polygon else 'LineString','coordinates':[coords] if polygon else coords}
   counts['roads' if tags.get('highway') else 'areas']+=1
  else:continue
  feature={'type':'Feature','id':e['type']+'/'+str(e['id']),'properties':props,'geometry':geometry};ids.add(feature['id']);box=bounds(coords)
  key=(math.floor((box[0]+box[2])/2/0.03),math.floor((box[1]+box[3])/2/0.03))
  grid.setdefault(key,[]).append((feature,box))
  major=tags.get('highway','').replace('_link','') in ['motorway','trunk','primary','secondary','tertiary']
  if major or e['type']=='node' or (not tags.get('highway') and max(box[2]-box[0],box[3]-box[1])>=0.002):
   simple=json.loads(json.dumps(feature))
   if geometry['type']=='LineString':simple['geometry']['coordinates']=simplify(coords,0.00015)
   elif geometry['type']=='Polygon':
    ring=simplify(coords,0.00008)
    if len(ring)<4:ring=coords
    simple['geometry']['coordinates']=[ring]
   overview.append(simple)
 # Split the overview too: each static response stays within the existing 2 MiB edge bound.
 def parts(items,max_size=450000):
  part=[];size=0
  for item in items:
   n=len(dump(item[0]));assert n<1500000
   if part and size+n>max_size:yield part;part=[];size=0
   part.append(item);size+=n
  if part:yield part
 chunks=[]
 for level,groups in [('overview',[[(f,bounds([f['geometry']['coordinates']] if f['geometry']['type']=='Point' else f['geometry']['coordinates'][0] if f['geometry']['type']=='Polygon' else f['geometry']['coordinates'])) for f in overview]]),('detail',grid.values())]:
  for group in groups:
   for part in parts(group):
    info=write_features(city+'-'+level,[f for f,b in part]);info.update(level=level,bounds=union([b for f,b in part]));chunks.append(info)
 detail_count=sum(c['features'] for c in chunks if c['level']=='detail');assert detail_count==sum(counts.values())==len(ids)
 catalog['cities'].append({'id':city,'name':'Guayaquil' if city=='guayaquil' else 'Quito','relation':relation,'extent':extent,'center':center,'counts':counts,'osm_timestamp':data['osm3s']['timestamp_osm_base'],'query':(SOURCE/(city+'.overpassql')).read_text(),'source_bytes':len(raw),'source_sha256':hashlib.sha256(raw).hexdigest(),'query_sha256':hashlib.sha256((SOURCE/(city+'.overpassql')).read_bytes()).hexdigest(),'chunks':chunks})
(DEST/'manifest.json').write_bytes(dump(catalog))
(ROOT/'cartography/cities-manifest.json').write_bytes(dump(catalog))
print(json.dumps({'cities':[{k:c[k] for k in ['id','relation','counts','source_bytes']}|{'static_bytes':sum(f['bytes'] for f in c['chunks']),'files':len(c['chunks'])} for c in catalog['cities']],'largest_response':max(f['bytes'] for c in catalog['cities'] for f in c['chunks'])}))
