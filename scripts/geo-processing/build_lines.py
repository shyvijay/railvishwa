"""Builds the lines in public/routes: real track, stations, bridges, tunnels, rivers and relief.

  python fetch_overture.py transportation segment geo/rail.parquet
  python fetch_overture.py base infrastructure geo/transit.parquet
  python fetch_overture.py base water geo/water.parquet
  geo/hgt/N18E073.hgt.gz ... from s3://elevation-tiles-prod/skadi
  python build_lines.py geo ../../public/routes [train ...]

Track: Overture Maps, from OpenStreetMap (ODbL 1.0). Heights: SRTM. Needs numpy and pyarrow."""
import os,sys,gzip
import numpy as np
GEO=sys.argv[1];OUT=sys.argv[2]
import pyarrow.parquet as pq,struct,math,heapq,collections,json,sys,re
LA0,KY=18.9,111195.0
KX=KY*math.cos(math.radians(LA0))
def geo(b):
  o='<' if b[0]==1 else '>';n=struct.unpack(o+'I',b[5:9])[0];v=struct.unpack(o+'%dd'%(2*n),b[9:9+16*n]);return list(zip(v[0::2],v[1::2]))
def D(a,b):
  return math.hypot((a[0]-b[0])*111195*math.cos(math.radians((a[1]+b[1])/2)),(a[1]-b[1])*KY)
edges=[];out=collections.defaultdict(list)
def flagset(r,a,b):
  s=set();m=(a+b)/2
  for f in r['rail_flags'] or []:
    w=f['between'] or [0,1]
    if w[0]-1e-9<=m<=w[1]+1e-9:s|=set(f['values'])
  return s
rows=[r for r in pq.read_table(GEO+'/rail.parquet').to_pylist() if r['class'] in('standard_gauge','unknown','broad_gauge')]
for r in rows:
  p=geo(r['geometry']);cum=[0]
  for a,b in zip(p,p[1:]):cum.append(cum[-1]+D(a,b))
  L=cum[-1] or 1
  marks=sorted({0,1}|{c['at'] for c in r['connectors']})
  def at(t):
    s=t*L;i=max(1,next((k for k in range(1,len(cum)) if cum[k]>=s-1e-6),len(cum)-1));u=(s-cum[i-1])/((cum[i]-cum[i-1]) or 1);u=min(1,max(0,u));return (p[i-1][0]+(p[i][0]-p[i-1][0])*u,p[i-1][1]+(p[i][1]-p[i-1][1])*u)
  cid={round(c['at'],9):c['connector_id'] for c in r['connectors']}
  for a,b in zip(marks,marks[1:]):
    f=set();cuts={a,b}
    for q in r['rail_flags'] or []:
      for w in (q['between'] or [0,1]):
        if a<w<b:cuts.add(w)
    cuts=sorted(cuts);pts=[];fl=[]
    for c,d in zip(cuts,cuts[1:]):
      fs=flagset(r,c,d);f|=fs;kind='tunnel' if fs&{'is_tunnel'} else 'bridge' if 'is_bridge' in fs else 'rail'
      seg=[at(c)]+[p[k] for k in range(len(p)) if c*L+.5<cum[k]<d*L-.5]+[at(d)]
      if not pts:pts=[seg[0]];fl=[kind]
      for z in seg[1:]:pts.append(z);fl.append(kind)
    if f&{'is_under_construction','is_abandoned','is_disused'}:continue
    n0=cid.get(round(a,9),r['id']+'@%f'%a);n1=cid.get(round(b,9),r['id']+'@%f'%b)
    ln=sum(D(x,y) for x,y in zip(pts,pts[1:]))
    if ln<.01:continue
    for q,g,u,v in((pts,fl,n0,n1),(pts[::-1],[fl[0]]+fl[:0:-1],v0:=n1,n0)):
      out[u].append(len(edges));edges.append((u,v,q,g,ln,f))
def head(p,q):return math.atan2((q[0]-p[0])*KX,(q[1]-p[1])*KY)
def turn(a,b):return abs((b-a+math.pi)%(2*math.pi)-math.pi)
def far(pts,rev=False,d=12):
  p=pts[::-1] if rev else pts;s=0
  for a,b in zip(p,p[1:]):
    s+=D(a,b)
    if s>=d:return b
  return p[-1]
hs=[head(e[2][0],far(e[2])) for e in edges];he=[head(far(e[2],True),e[2][-1]) for e in edges]
bb=collections.defaultdict(list)
for i,e in enumerate(edges):
  for p in e[2]:bb[(int(p[0]*200),int(p[1]*200))].append(i)
  for a,b in zip(e[2],e[2][1:]):
    n=int(D(a,b)/300)
    for k in range(1,n+1):bb[(int((a[0]+(b[0]-a[0])*k/(n+1))*200),int((a[1]+(b[1]-a[1])*k/(n+1))*200))].append(i)
def near(pt,r):
  res={}
  for dx in(-1,0,1):
    for dy in(-1,0,1):
      for i in bb.get((int(pt[0]*200)+dx,int(pt[1]*200)+dy),()):
        if i in res:continue
        best=1e9
        for a,b in zip(edges[i][2],edges[i][2][1:]):
          ax,ay=(a[0]-pt[0])*KX,(a[1]-pt[1])*KY;bx,by=(b[0]-pt[0])*KX,(b[1]-pt[1])*KY;vx,vy=bx-ax,by-ay;t=max(0,min(1,-(ax*vx+ay*vy)/((vx*vx+vy*vy) or 1)));best=min(best,math.hypot(ax+vx*t,ay+vy*t))
        res[i]=best
  return {i:d for i,d in res.items() if d<r}
def route(points,R=170,reverse=()):
  """Cheapest way through every point in order, keeping the train's direction all the way."""
  layers=[];start={i:d for i,d in near(points[0],R).items()}
  cost={i:edges[i][4]*.0+d for i,d in start.items()}
  for k,pt in enumerate(points[1:],1):
    goal=near(pt,R);best={};prev={};pq_=[(c,i) for i,c in cost.items()];heapq.heapify(pq_);best=dict(cost);found={}
    limit=1e18
    while pq_:
      c,i=heapq.heappop(pq_)
      if c>best.get(i,1e18):continue
      if i in goal and i not in found:
        found[i]=c+goal[i]*4
        if len(found)==1:limit=c+6000
      if c>limit:break
      for j in out[edges[i][1]]:
        t=turn(he[i],hs[j])
        if t>.6:continue
        nc=c+edges[j][4]*(1.6 if edges[j][5]&{'is_freight'} else 1)+t*60
        if nc<best.get(j,1e18):best[j]=nc;prev[j]=i;heapq.heappush(pq_,(nc,j))
    if not found:return k,None
    layers.append((prev,cost));cost=found
    if k in reverse:
      nxt={}
      for i,c in found.items():nxt[i^1]=c
      layers.append(('rev',None));cost=nxt
  i=min(cost,key=cost.get);path=[i]
  for prev,src in layers[::-1]:
    if prev=='rev':path.append(('rev',));path.append(path[-2]^1);continue
    while path[-1] in prev and not(path[-1] in src and prev.get(path[-1]) is None):path.append(prev[path[-1]])
  return None,path[::-1]
T={}
def tile(la,lo):
  k=(la,lo)
  if k not in T:
    p=GEO+f'/hgt/N{la:02d}E{lo:03d}.hgt.gz'
    a=np.frombuffer(gzip.open(p).read(),'>i2').astype(np.float32) if os.path.exists(p) else np.zeros(3601*3601,np.float32)
    a=a.reshape(3601,3601).copy();a[a<-500]=0;a[a<-30]=-30;T[k]=a # the sea floor, as far as it shows
  return T[k]
def dem(lat,lon):
  lat=np.asarray(lat,float);lon=np.asarray(lon,float);la=np.floor(lat).astype(int);lo=np.floor(lon).astype(int);out=np.zeros(lat.shape,np.float32)
  for k in set(zip(la.ravel().tolist(),lo.ravel().tolist())):
    m=(la==k[0])&(lo==k[1]);a=tile(*k);v=(1-(lat[m]-k[0]))*3600;u=(lon[m]-k[1])*3600
    i=np.clip(v.astype(int),0,3599);j=np.clip(u.astype(int),0,3599);f=v-i;g=u-j
    out[m]=(a[i,j]*(1-f)*(1-g)+a[i+1,j]*f*(1-g)+a[i,j+1]*(1-f)*g+a[i+1,j+1]*f*g)
  return out
allst=[]
for r in pq.read_table(GEO+'/transit.parquet').to_pylist():
  if r['class'] in('railway_station','railway_halt'):
    b=r['bbox'];c=dict((r['names'] or {}).get('common') or []);n=(r['names'] or {}).get('primary')
    if n and ';' in n:n=n.split(';')[0];c={} # a sponsor's name added to the station's
    if n and 'West Entry' not in n:allst.append((n,c.get('en') or n,c.get('mr') or c.get('ml'),c.get('hi'),((b['xmin']+b['xmax'])/2,(b['ymin']+b['ymax'])/2)))
def S(name):
  return next(p for n,e,_,_,p in allst if name in(n,e))
# Where to pass. The timetables are in src/engine/railway/trains.ts.
SUB=['Mumbai CSMT','Dadar','Thane','Kalyan Junction']
VIA={'22225':SUB+['Pune Junction','Daund Junction','Kurduvadi Junction','Solapur'],
'11003':['Dadar','Thane','Panvel','Roha','Mangaon','Khed','Chiplun','Ratnagiri','Kudal','Sawantwadi Road'],
'11011':SUB+['Igatpuri','Nashik Road','Manmad Junction','Chalisgaon Junction','Dhule'],
'12135':['Pune Junction','Daund Junction Chord Line','Kopargaon Railway Station','Manmad Junction','Chalisgaon Junction','Jalgaon Junction','Bhusaval Junction','Akola Junction','Badnera Junction','Wardha Junction','Ajni','Nagpur Junction railway station'],
'22143':SUB+['Pune Junction','Daund Junction','Kurduvadi Junction','Dharashiv','Latur Railway Station','Latur Road','Udgir','Bhalki','Bidar'],
'12123':SUB+['Karjat','Lonavala','Pune Junction'],
'11001':SUB+['Igatpuri','Nashik Road','Manmad Junction','Chhatrapati Sambhajinagar','Jalna','Parbhani Junction','Purna Junction','Hazur Sahib Nanded','Kinwat','Adilabad','Wani','Chandrapur','Balharshah'],
'20706':SUB+['Igatpuri','Nashik Road','Manmad Junction','Chhatrapati Sambhajinagar','Jalna','Parbhani Junction','Purna Junction','Hazur Sahib Nanded'],
# Also the line of 11029.
'17411':SUB+['Pune Junction','Satara','Karad','Sangli','Miraj Junction','Shri Chatrapati Shahu Maharaj Terminus'],
'20670':['Pune Junction','Satara','Kirloskarvadi','Sangli','Miraj Junction','Belagavi','Dharwad','Hubballi'],
# Braganza Ghat, past the Dudhsagar Falls. The train runs on from Hubballi to Kolkata; the line shown ends there.
'18048':['Vasco da Gama','Madgaon Junction','Kulem','Dudhsagar','Castle Rock','Londa Junction','Dharwad','Hubballi'],
# Kerala needs its own download: 74.5,8.2,77.3,13.1.
'26659':['Mangaluru Central','Kasaragod','Kannur','Kozhikode','Tirur','Shoranur Junction','Thrissur','Ernakulam Junction','Alappuzha','Kayamkulam Junction','Kollam Junction','Thiruvananthapuram Central'],
# These two need their own downloads: 74.5,32.5,75.3,34.3 and 77.9,9.0,79.6,10.1.
'26401':['Jammu Tawi','Shri Mata Vaishno Devi Katra','Reasi Road','Sangaldan','Banihal','Anantnag','Srinagar Railway Station'],
'56711':['Madurai Junction','Manamadurai Junction','Ramanathapuram','Mandapam','Pamban','Rameswaram']}
# Well-known bridges, drawn from their published sizes (src/engine/world/landmarks.ts). The map gives the place.
# Chenab: 1315 m, its 467 m arch centred over the river, 185 m of viaduct before it. Anji Khad: the 473 m cable-stayed part.
LANDMARKS={'26401':[('chenab',(74.88243,33.15111),-418.5,896.5),('anji',None,None,None)],'56711':[('pamban',None,None,None)]}
FINE,WIDE,Q=48,192,32          # grid steps in metres, and points along a tile
NEAR,FAR_=2400,16500          # how far from the line each grid reaches
def rings(b):
  o='<' if b[0]==1 else '>';pos=[0]
  def u():
    v=struct.unpack_from(o+'I',b,pos[0])[0];pos[0]+=4;return v
  def geom():
    pos[0]+=1;t=u()%1000
    if t==3:
      out=[]
      for _ in range(u()):
        n=u();out.append(np.frombuffer(b,o+'f8',2*n,pos[0]).reshape(-1,2));pos[0]+=16*n
      return [out]
    if t==6:return [g for _ in range(u()) for g in geom()]
    return []
  return geom() if struct.unpack_from(o+'I',b,1)[0]%1000 in(3,6) else []
water=[(r['bbox'],r['geometry']) for r in pq.read_table(GEO+'/water.parquet').to_pylist()]
wb=np.array([[b['xmin'],b['ymin'],b['xmax'],b['ymax']] for b,_ in water])
def inside(ring,x,y):
  a=ring;b=np.roll(ring,-1,0);k=(a[:,1]>y)!=(b[:,1]>y);a,b=a[k],b[k];return bool(((b[:,0]-a[:,0])*(y-a[:,1])/(b[:,1]-a[:,1])+a[:,0]>x).sum()%2)
def wet(x,y):
  for i in np.nonzero((wb[:,0]<=x)&(wb[:,2]>=x)&(wb[:,1]<=y)&(wb[:,3]>=y))[0]:
    for g in rings(water[i][1]):
      if inside(g[0],x,y) and not any(inside(h,x,y) for h in g[1:]):return True
  return False
def build(num):
  bad,path=route([S(x) for x in VIA[num]])
  if path is None:raise SystemExit(f'{num}: no way to {VIA[num][bad]}')
  P=[];F=[]
  for i in path:
    e=edges[i]
    if not P:P=[e[2][0]];F=['rail']
    P+=e[2][1:];F+=e[3][1:]
  P=np.array(P);lat0=round(float(P[:,1].mean()),3);lon0=round(float((P[:,0].min()+P[:,0].max())/2),3);kx=KY*math.cos(math.radians(lat0))
  X=np.stack([(P[:,0]-lon0)*kx,(P[:,1]-lat0)*KY],1)
  keep=[0]
  for i in range(1,len(X)):
    if np.hypot(*(X[i]-X[keep[-1]]))>1.5:keep.append(i)
  X=X[keep];F=[F[i] for i in keep]
  def project(q):
    q=np.array([(q[0]-lon0)*kx,(q[1]-lat0)*KY]);a,b=X[:-1],X[1:];v=b-a;t=np.clip(((q-a)*v).sum(1)/(v**2).sum(1),0,1);d=np.hypot(*(a+v*t[:,None]-q).T);i=int(d.argmin());return float(d[i]),i,float(t[i])
  # Start and end at the stations themselves.
  _,i,t=project(S(VIA[num][-1]));X=np.vstack([X[:i+1],X[i]+(X[i+1]-X[i])*t]);F=F[:i+2]
  _,i,t=project(S(VIA[num][0]));X=np.vstack([X[i]+(X[i+1]-X[i])*t,X[i+1:]]);F=['rail']+F[i+1:]
  cum=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(X,axis=0).T))]);L=float(cum[-1])
  at=lambda m:np.stack([np.interp(m,cum,X[:,0]),np.interp(m,cum,X[:,1])],-1)
  ll=lambda p:(p[...,1]/KY+lat0,p[...,0]/kx+lon0)
  stations=[]
  for n,en,mr,hi,q in allst:
    d,i,t=project(q)
    if d<140 and not any(s[1]==en and abs(s[0]-cum[i])<400 for s in stations):stations.append([round(float(cum[i]+(cum[i+1]-cum[i])*t)),en,mr or '',hi or ''])
  stations.sort(key=lambda s:s[0])
  def spans(kind,join):
    o=[]
    for i in range(1,len(X)):
      if F[i]==kind:
        if o and cum[i-1]-o[-1][1]<join:o[-1][1]=float(cum[i])
        else:o.append([float(cum[i-1]),float(cum[i])])
    return o
  tunnels=spans('tunnel',30);bridges=[b for b in spans('bridge',5) if b[1]-b[0]>14];known={}
  for name,q,before,after in LANDMARKS.get(num,()):
    if before is None: # the mapped bridge of that length
      a,b=min((b for b in bridges if name=='pamban' or dict((s[1],s[0]) for s in stations)['Shri Mata Vaishno Devi Katra']<b[0]),key=lambda b:abs(b[1]-b[0]-{'anji':473,'pamban':2078}[name]))
    else:
      _,i,t=project(q);c=float(cum[i]+(cum[i+1]-cum[i])*t);a,b=c+before,c+after
      bridges=sorted([x for x in([p,min(r,a-1)] if p<a else [max(p,b+1),r] for p,r in bridges) if x[1]-x[0]>14]+[[a,b]])
    known[round(a)]=name
  # Height of the rails: the ground beside the line, without the hills above tunnels or the valleys under bridges.
  m=np.arange(0,L,25.);y=dem(*ll(at(m)));ok=np.ones(len(m),bool)
  for a,b in tunnels:ok&=(m<a-40)|(m>b+40)
  for a,b in bridges:ok&=(m<a-15)|(m>b+15)
  y=np.interp(m,m[ok],y[ok]);pad=np.pad(y,12,'edge');y=np.median(np.lib.stride_tricks.sliding_window_view(pad,25),1)
  for a,b in bridges: # 17 m of lift gives ships 22 m: the girders of the Pamban bridge lie 5 m above the sea, the rails above them
    if known.get(round(a))=='pamban':y=np.maximum(y,7.5-np.maximum(0,np.maximum(a-60-m,m-b-60))/110)
  profile=[int(round(v*10)) for v in y[::4]]
  out=[]
  for a,b in bridges:
    s=np.linspace(a,b,max(5,int((b-a)/20)));p=at(s);h=float(np.interp((a+b)/2,m,y));lo=float(dem(*ll(p)).min());la,lo_=ll(p);w=sum(wet(float(u),float(v)) for u,v in zip(lo_,la)) if b-a>24 else 0
    out.append([round(a),round(b),round(max(0,h-lo)),1 if w>=max(1,len(s)*.12) else 0]+([known[round(a)]] if round(a) in known else []))
  # Relief: tiles of 32 by 32 heights in metres, fine beside the line and coarse out to the skyline.
  path_=at(np.arange(0,L+400,400.));grids=[];blobs=[]
  for step,reach in((FINE,NEAR),(WIDE,FAR_)):
    size=step*Q;want=set();r=int(math.ceil(reach/size))+1
    for x,z in path_:
      ci,cj=int(x//size),int(z//size)
      for i in range(ci-r,ci+r+1):
        for j in range(cj-r,cj+r+1):
          if math.hypot(max(0,abs((i+.5)*size-x)-size/2),max(0,abs((j+.5)*size-z)-size/2))<reach:want.add((i,j))
    want=sorted(want);k=np.arange(Q)*step
    for c in range(0,len(want),400):
      part=np.array(want[c:c+400]);gx=part[:,0,None,None]*size+k[None,None,:];gz=part[:,1,None,None]*size+k[None,:,None];gx,gz=np.broadcast_arrays(gx,gz);h=np.zeros(gx.shape)
      off=[-.25,.25] if step==FINE else [-.33,0,.33]
      for ax in off:
        for az in off:h+=dem((gz+az*step)/KY+lat0,(gx+ax*step)/kx+lon0)
      h=np.round(h/len(off)**2).astype(np.int32);d=h.copy();d[:,:,1:]=h[:,:,1:]-h[:,:,:-1];d[:,1:,0]=h[:,1:,0]-h[:,:-1,0];blobs.append(d.astype('<i2').reshape(-1))
    grids.append({'step':step,'tiles':[v for t in want for v in t]})
  data=np.concatenate(blobs);raw=np.stack([data.view(np.uint8)[0::2],data.view(np.uint8)[1::2]]).tobytes() # low bytes first: packs smaller
  os.makedirs(OUT,exist_ok=True);g=gzip.compress(raw,9,mtime=0);open(f'{OUT}/{num}.bin','wb').write(g)
  dm=np.round(X*10).astype(int);dd=np.diff(dm,axis=0,prepend=0)
  js={'source':'OpenStreetMap contributors, through Overture Maps 2026-12-16 (ODbL 1.0); SRTM heights','lat0':lat0,'lon0':lon0,'metersLon':kx,'length':round(L,1),'points':dd.reshape(-1).tolist(),'stations':stations,'tunnels':[[round(a),round(b)] for a,b in tunnels],'bridges':out,'profile':profile,'grids':grids}
  open(f'{OUT}/{num}.json','w').write(json.dumps(js,ensure_ascii=False,separators=(',',':')))
  print(num,known,f'{L/1000:.1f} km',len(X),'points',len(stations),'stations',len(tunnels),'tunnels',len(out),'bridges',sum(b[3] for b in out),'over rivers','deepest',max(b[2] for b in out),'json',os.path.getsize(f'{OUT}/{num}.json')//1024,'KB relief',len(g)//1024,'KB',flush=True)
for n in sys.argv[3:] or VIA:build(n)
