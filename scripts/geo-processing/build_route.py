"""Build a partial, provenance-labelled demo corridor from downloaded Overpass JSON.

Use explicit, small rail-only bounding boxes and respect public API rate limits.
No download in normal application runtime. OSM data: ODbL 1.0.
"""
import collections, glob, heapq, json, math, pathlib, sys
BASE=pathlib.Path(sys.argv[1])
OUT=pathlib.Path(sys.argv[2])
METERS_LAT=111195.0; METERS_LON=METERS_LAT*math.cos(math.radians(18.9))
def dist(a,b):return math.hypot((a[0]-b[0])*METERS_LAT,(a[1]-b[1])*METERS_LON)
ways={}
for p in sorted(BASE.glob('box*.json')):
 for w in json.loads(p.read_text())['elements']:
  if w.get('type')=='way' and w.get('tags',{}).get('railway')=='rail':ways[w['id']]=w
nodes={};adj=collections.defaultdict(list)
for w in ways.values():
 if len(w.get('nodes',[]))!=len(w.get('geometry',[])):continue
 tags=w.get('tags',{})
 for n,g in zip(w['nodes'],w['geometry']):nodes[n]=(g['lat'],g['lon'])
 # Keep switches in the graph, but penalise sidings, freight routes and yards.
 factor=6 if tags.get('service') else 1.05 if tags.get('usage')!='main' else 1
 feature='tunnel' if tags.get('tunnel') not in (None,'no') else 'bridge' if tags.get('bridge') not in (None,'no') else 'rail'
 for a,b in zip(w['nodes'],w['nodes'][1:]):
  cost=dist(nodes[a],nodes[b])*factor
  adj[a].append((b,cost,w['id'],feature));adj[b].append((a,cost,w['id'],feature))
# Station nodes retrieved separately from OSM. km positions remain illustrative schedule chainages.
anchors=[
 ('PUNE','Pune Junction',0,343304315,18.5288773,73.8744146),
 ('TGN','Talegaon',34,5764400577,18.7351057,73.6720899),
 ('KMST','Kamshet',48,5764400632,18.7669374,73.5524324),
 ('LNL','Lonavala',64,276569986,18.7503694,73.4069436),
 ('KAD','Khandala',69,533754608,18.7548469,73.3767092),
 ('KJT','Karjat',92,632358105,18.9099653,73.3209629),
 ('BUD','Badlapur',119,276563224,19.1666237,73.2389064),
 ('KYN','Kalyan',138,4548442653,19.2358216,73.1308101),
 ('TNA','Thane',158,246582717,19.186483,72.9757664),
 ('DR','Dadar',183,2630075003,19.0173761,72.8430265),
 ('CSMT','Mumbai CSMT',192,13207029322,18.9408329,72.831861)]
def snap(a,maxdist=250):
 n=min(nodes,key=lambda n:dist(nodes[n],a))
 return n if dist(nodes[n],a)<=maxdist else None
def shortest(start,end):
 if start is None or end is None:return None
 queue=[(0,start)];costs={start:0};prev={}
 while queue:
  cost,a=heapq.heappop(queue)
  if a==end:break
  if cost>costs[a]:continue
  for b,c,way,feature in adj[a]:
   nc=cost+c
   if nc<costs.get(b,float('inf')):
    costs[b]=nc;prev[b]=(a,way,feature);heapq.heappush(queue,(nc,b))
 if end not in costs:return None
 out=[];n=end
 while n!=start:
  a,way,feature=prev[n];out.append((n,way,feature));n=a
 out.append((start,out[-1][1],out[-1][2]) if out else (start,0,'rail'));out.reverse()
 return out
def as_points(path):
 return [{'lat':round(nodes[n][0],7),'lon':round(nodes[n][1],7),'node':n,'way':way,'feature':feature} for n,way,feature in path]
segments=[]
# Extend the Khandala path only as far as the downloaded connected railway graph.
# The remaining line to Karjat is deliberately an approximate connector.
ghat_start=snap((18.7548469,73.3767092));reachable={ghat_start} if ghat_start is not None else set();queue=list(reachable)
while queue:
 n=queue.pop()
 for k,*_ in adj[n]:
  if k not in reachable:reachable.add(k);queue.append(k)
exit_node=min(reachable,key=lambda n:dist(nodes[n],(18.9099653,73.3209629))) if reachable else None
ghat_path=shortest(ghat_start,exit_node)
for a,b in zip(anchors,anchors[1:]):
 if a[0]=='KAD' and b[0]=='KJT' and ghat_path and len(ghat_path)>10:
  points=as_points(ghat_path);length=sum(dist((p['lat'],p['lon']),(q['lat'],q['lon'])) for p,q in zip(points,points[1:]))
  remaining=dist(nodes[exit_node],b[4:]);split=round(a[2]+(b[2]-a[2])*length/(length+remaining),3)
  segments.append({'from':a[0],'to':'EXTRACT_EDGE','startKm':a[2],'endKm':split,'source':'osm','points':points,'lengthM':round(length,1)})
  segments.append({'from':'EXTRACT_EDGE','to':b[0],'startKm':split,'endKm':b[2],'source':'anchor','points':[{'lat':nodes[exit_node][0],'lon':nodes[exit_node][1]},{'lat':b[4],'lon':b[5]}],'lengthM':round(remaining,1)})
  print('Khandala → extract edge',split,len(points),round(length/1000,2));continue
 start,end=snap(a[4:]),snap(b[4:])
 path=shortest(start,end)
 direct=dist(a[4:],b[4:])
 if path and len(path)>2:
  length=sum(dist(nodes[p[0]],nodes[q[0]]) for p,q in zip(path,path[1:]))
  # Reject implausible zig-zag/round-trip paths through yards or wrong branches.
  if length>max(direct*2.0, direct+4500):path=None
 if path and len(path)>2:
  points=as_points(path);source='osm'
 else:
  points=[{'lat':a[4],'lon':a[5]},{'lat':b[4],'lon':b[5]}];source='anchor'
 length=sum(dist((p['lat'],p['lon']),(q['lat'],q['lon'])) for p,q in zip(points,points[1:]))
 print(a[1],'→',b[1],source,len(points),round(length/1000,2))
 segments.append({'from':a[0],'to':b[0],'startKm':a[2],'endKm':b[2],'source':source,'points':points,'lengthM':round(length,1)})
out={'source':'OpenStreetMap contributors (ODbL 1.0)','license':'https://www.openstreetmap.org/copyright','retrieved':'2026-12-31','projection':{'lat0':18.9,'lon0':73.4,'metersLat':METERS_LAT,'metersLon':METERS_LON},'stations':[{'code':a[0],'name':a[1],'km':a[2],'osmNode':a[3],'lat':a[4],'lon':a[5]} for a in anchors],'segments':segments}
OUT.write_text(json.dumps(out,separators=(',',':'))+'\n')
