"""Rivers, lakes, waterfalls and hill forts beside each line: real places and real shorelines, from the map.

  python fetch_overture.py base water geo/water.parquet
  python fetch_overture.py base land geo/land.parquet
  python build_scenic.py geo ../../public/routes [line ...]

Run it after build_lines.py. Writes <line>.scenic.json (names and places) and <line>.water.bin (shorelines and water
levels). A line in a file of its own can be given as number=line.json. Map: Overture Maps, from OpenStreetMap (ODbL 1.0). Heights: SRTM.
Needs numpy, scipy, pillow and pyarrow."""
import sys,os,json,math,struct,gzip,re,collections
import numpy as np,pyarrow.parquet as pq
from PIL import Image,ImageDraw
from scipy.ndimage import distance_transform_edt as edt
GEO,OUT=sys.argv[1:3];KY=111195.
# Name on the map, then English and Marathi. Only names listed here get a board.
RIVERS={'Bhima':('Bhima River','भीमा नदी'),'Sina':('Sina River','सीना नदी'),'Mula':('Mula River','मुळा नदी'),'Mutha':('Mutha River','मुठा नदी'),'Thane Creek':('Thane Creek','ठाणे खाडी'),'Ulhas':('Ulhas River','उल्हास नदी'),'Kalu':('Kalu River','काळू नदी'),'Bhatsa':('Bhatsa River','भातसा नदी'),
'Godavari':('Godavari River','गोदावरी नदी'),'Kadva River':('Kadva River','कादवा नदी'),'Banganga River':('Banganga River','बाणगंगा नदी'),'Shivna':('Shivna River','शिवना नदी'),'Dudhana':('Dudhana River','दुधना नदी'),'Purna':('Purna River','पूर्णा नदी'),'Penganga':('Penganga River','पैनगंगा नदी'),'Wardha':('Wardha River','वर्धा नदी'),'Erai':('Erai River','इरई नदी'),'Nirguda':('Nirguda River','निर्गुडा नदी'),
'Pravara':('Pravara River','प्रवरा नदी'),'Manyad River':('Manyad River','मन्याड नदी'),'Tittur':('Titur River','तितूर नदी'),'Girna River':('Girna River','गिरणा नदी'),'Bori':('Bori River','बोरी नदी'),'Vaghur River':('Waghur River','वाघूर नदी'),'Nalganga':('Nalganga River','नळगंगा नदी'),'Biswa Ganga River':('Vishwaganga River','विश्वगंगा नदी'),'Dnyanganga River':('Dnyanganga River','ज्ञानगंगा नदी'),'Mun':('Mun River','मन नदी'),'Murna':('Morna River','मोर्णा नदी'),'Katepurna':('Katepurna River','काटेपूर्णा नदी'),'Uma':('Uma River','उमा नदी'),'Dham':('Dham River','धाम नदी'),'Bor River':('Bor River','बोर नदी'),
'Karha River':('Karha River','कऱ्हा नदी'),'Nira River':('Nira River','नीरा नदी'),'Yerla River':('Yerala River','येरळा नदी'),'Krishna':('Krishna River','कृष्णा नदी'),'Panchganga':('Panchganga River','पंचगंगा नदी'),'Ghataprabha':('Ghataprabha River','घटप्रभा नदी'),'Malaprabha':('Malaprabha River','मलप्रभा नदी'),'Markandeya':('Markandeya River','मार्कंडेय नदी'),'Manjira':('Manjra River','मांजरा नदी'),'Manjira Nadi':('Manjra River','मांजरा नदी'),
'Kasardi River':('Kasardi River','कासार्डी नदी'),'Kalundre River':('Kalundre River','काळुंद्रे नदी'),'Patalganga':('Patalganga River','पाताळगंगा नदी'),'Balganga':('Balganga River','बाळगंगा नदी'),'Bhogeshwari':('Bhogeshwari River','भोगेश्वरी नदी'),'Amba':('Amba River','अंबा नदी'),'Ashtami River':('Kundalika River at Roha','कुंडलिका नदी, रोहा'),'Kundalika':('Kundalika River','कुंडलिका नदी'),'Kal River':('Kal River','काळ नदी'),'Savitri River':('Savitri River','सावित्री नदी'),'Jagbudi river':('Jagbudi River','जगबुडी नदी'),'Vashishti':('Vashishti River','वाशिष्ठी नदी'),'Gad':('Gad River','गड नदी'),'Kajvi':('Kajali River','काजळी नदी'),'Muchkundi River':('Muchkundi River','मुचकुंदी नदी'),'Vagothan':('Vaghotan River','वाघोटन नदी'),'Karli River':('Karli River','कर्ली नदी')}
RIVERS|={'Zuari':('Zuari River','जुवारी नदी'),'Sal':('Sal River','साळ नदी'),'Kushavati':('Kushavati River','कुशावती नदी'),
# Kerala: English and Malayalam.
'Netravati':('Netravati River','നേത്രാവതി നദി'),'Shiriya (Sire hole)':('Shiriya River','ഷിറിയ പുഴ'),'Mogral River':('Mogral River','മൊഗ്രാൽ പുഴ'),'Chandragiri River':('Chandragiri River','ചന്ദ്രഗിരിപ്പുഴ'),'Kariangode River':('Kariangode River','കാര്യങ്കോട് പുഴ'),'Kuppam':('Kuppam River','കുപ്പം പുഴ'),'Valapattanam':('Valapattanam River','വളപട്ടണം പുഴ'),'Dharmadam River':('Dharmadam River','ധർമ്മടം പുഴ'),'Mayyazhi Puzha':('Mahe River','മയ്യഴിപ്പുഴ'),'Murat River':('Murat River','മൂരാട് പുഴ'),'Kallai River':('Kallai River','കല്ലായിപ്പുഴ'),'Chaliyar River':('Chaliyar River','ചാലിയാർ'),'Kadalundi Puzha':('Kadalundi River','കടലുണ്ടിപ്പുഴ'),'Kunthi':('Kunthi River','കുന്തിപ്പുഴ'),'Bharathapuzha':('Bharathapuzha River','ഭാരതപ്പുഴ'),'Manali River':('Manali River','മണലിപ്പുഴ'),'Kurumali':('Kurumali River','കുറുമാലിപ്പുഴ'),'Chalakudy River':('Chalakudy River','ചാലക്കുടിപ്പുഴ'),'Periyar':('Periyar River','പെരിയാർ'),'Edakochi Kayal':('Vembanad backwaters at Aroor','വേമ്പനാട് കായൽ, അരൂർ'),'Kallada River':('Kallada River','കല്ലടയാർ'),'Vamanapuram River':('Vamanapuram River','വാമനപുരം നദി')}
LAKES={'Powai Lake':('Powai Lake','पवई तलाव'),'valvan dam':('Valvan Lake','वळवण तलाव'),'Pavana Lake':('Pavana Lake','पवना धरण'),'Tansa Lake':('Tansa Lake','तानसा तलाव'),'Bhatsa Reservoir':('Bhatsa Reservoir','भातसा जलाशय'),'Lake Mukni':('Mukane Lake','मुकणे जलाशय'),'Malhar Sagar':('Malhar Sagar, Nazare Dam','मल्हार सागर, नाझरे धरण'),'Moti Talao':('Moti Talav, Jalna','मोती तलाव, जालना'),'Sindhudurgnagari Lake':('Sindhudurgnagari Lake','सिंधुदुर्गनगरी तलाव'),'Shirura reservoir':('Shirur Reservoir','शिरूर जलाशय'),'Unakal Kere':('Unkal Lake, Hubballi','उणकल तलाव, हुबळी'),'Rankala Lake':('Rankala Lake, Kolhapur','रंकाळा तलाव, कोल्हापूर')}
LAKES|={'Ashtamudi Lake':('Ashtamudi Lake','അഷ്ടമുടിക്കായൽ'),'Kayamkulam Lake':('Kayamkulam Lake','കായംകുളം കായൽ')}
FALLS={'Dudhsagar Falls':('Dudhsagar Falls','दूधसागर धबधबा'),'Ranpat - Ukshi Waterfall':('Ranpat Waterfall, Ukshi','रानपाट धबधबा, उक्षी'),'Zenith Wateralls':('Zenith Waterfall, Khopoli','झेनिथ धबधबा, खोपोली'),'Kataldhaar Waterfall':('Kataldhar Waterfall','काताळधार धबधबा'),'Gokak Falls':('Gokak Falls','गोकाक धबधबा')}
FORTS={'Lohgad':('Lohagad Fort','लोहगड'),'Visapur':('Visapur Fort','विसापूर किल्ला'),'Peb/Vikatgad':('Vikatgad (Peb) Fort','विकटगड, पेब'),'Malhargad':('Malhargad Fort','मल्हारगड'),'Chandangad':('Chandangad Fort','चंदनगड'),'Vandangad':('Vandangad Fort','वंदनगड'),'Avchitgad':('Avchitgad Fort','अवचितगड'),'Mahuli-Bhandargad-Palasgad':('Mahuli Fort','माहुली किल्ला'),'Karnala':('Karnala Fort','कर्नाळा किल्ला'),'Shrivardhan':('Rajmachi Fort, Shrivardhan','राजमाची, श्रीवर्धन'),'Manranjan':('Rajmachi Fort, Manaranjan','राजमाची, मनरंजन'),'Malanggad':('Malanggad Fort','मलंगगड'),'Irshalgad':('Irshalgad','इर्शाळगड'),'Rajahamsagad':('Rajhansgad, Yellur Fort','राजहंसगड, येळ्ळूर'),'Ankai Tankai Jain Caves':('Ankai-Tankai Fort','अंकाई-टंकाई किल्ला')}
PEAKS={"Duke's Nose":("Duke's Nose",'नागफणी'),'Chanderi':('Chanderi peak','चंदेरी सुळका'),'Ghoradeshwar':('Ghoradeshwar hill','घोराडेश्वर')}
# Places on the line itself: its bridges and tunnels are mapped, but without these names. Metres along the line.
ON={'18048':[('viaduct',69475,69544,'Dudhsagar viaduct','दूधसागर पूल')],'26659':[('river',567614,567797,'Paravur Lake','പരവൂർ കായൽ'),('river',572403,572603,'Edava Nadayara backwater','ഇടവ നടയറ കായൽ')],
'11003':[('viaduct',343109,343560,'Panval Nadi Viaduct','पानवळ नदी पूल'),('tunnel',321841,328361,'Karbude Tunnel, 6.5 km','करबुडे बोगदा, ६.५ किमी')]}
SAME={('Bhima','22225'):('Bhima River, Ujani backwater','भीमा नदी, उजनी बॅकवॉटर'),('Bhima','22143'):('Bhima River, Ujani backwater','भीमा नदी, उजनी बॅकवॉटर')}
STEP,Q=24,32;SIZE=STEP*Q;FINE=8;NEAR=2600   # shoreline grid, points along a tile, drawing grid, reach from the line
def geom(b):
  pos=[0]
  def g():
    o='<' if b[pos[0]]==1 else '>';t=struct.unpack_from(o+'I',b,pos[0]+1)[0]%1000;pos[0]+=5
    def u():
      v=struct.unpack_from(o+'I',b,pos[0])[0];pos[0]+=4;return v
    def pts(n):
      a=np.frombuffer(b,o+'f8',2*n,pos[0]).reshape(-1,2);pos[0]+=16*n;return a
    if t==1:return [('p',[pts(1)])]
    if t==2:return [('l',[pts(u())])]
    if t==3:return [('a',[pts(u()) for _ in range(u())])]
    return [x for _ in range(u()) for x in g()]
  return g()
T={}
def dem(lat,lon):
  la=np.floor(lat).astype(int);lo=np.floor(lon).astype(int);out=np.zeros(lat.shape,np.float32)
  for k in set(zip(la.ravel().tolist(),lo.ravel().tolist())):
    if k not in T:
      p=GEO+f'/hgt/N{k[0]:02d}E{k[1]:03d}.hgt.gz';T[k]=np.frombuffer(gzip.open(p).read(),'>i2').reshape(3601,3601) if os.path.exists(p) else np.zeros((3601,3601),np.int16)
    m=(la==k[0])&(lo==k[1]);out[m]=T[k][np.clip(((1-(lat[m]-k[0]))*3600).round().astype(int),0,3600),np.clip(((lon[m]-k[1])*3600).round().astype(int),0,3600)]
  return np.where(out<-100,0,out)
def table(f):
  rows=pq.read_table(f'{GEO}/{f}.parquet').to_pylist()
  for r in rows:r['n']=(r['names'] or {}).get('primary');r['g']=geom(r['geometry'])
  return rows,np.array([[r['bbox'][k] for k in('xmin','ymin','xmax','ymax')] for r in rows])
W,wb=table('water');G,gb=table('land')
def build(arg):
  num,src=(arg.split('=')+[None])[:2];j=json.load(open(src or f'{OUT}/{num}.json'));P=np.cumsum(np.array(j['points'],float).reshape(-1,2),0)/10;kx=j['metersLon'];cum=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]
  loc=lambda a:np.stack([(a[:,0]-j['lon0'])*kx,(a[:,1]-j['lat0'])*KY],1);ll=lambda x,z:(z/KY+j['lat0'],x/kx+j['lon0'])
  s=np.arange(0,cum[-1],100.);path=np.stack([np.interp(s,cum,P[:,0]),np.interp(s,cum,P[:,1])],1)
  def nearest(q):d=np.hypot(*(path-q).T);i=int(d.argmin());return float(d[i]),float(s[i])
  lo=path.min(0)-9000;hi=path.max(0)+9000;(a0,o0),(a1,o1)=ll(*lo),ll(*hi);hit=lambda b:np.nonzero((b[:,0]<o1)&(b[:,2]>o0)&(b[:,1]<a1)&(b[:,3]>a0))[0]
  a,b=P[:-1],P[1:];rivers=[];places=[];areas=[];strips=[];falls=[]
  def add(kind,names,q,d,m):places.append([kind,round(m),round(float(q[0])),round(float(q[1])),*names])
  for i in hit(wb):
    r=W[i]
    for k,g in r['g']:
      q=loc(g[0])
      if k=='l' and r['subtype']=='river':
        L=float(np.hypot(*np.diff(q,axis=0).T).sum());cross=[]
        for c,e in zip(q,q[1:]):
          for h in np.nonzero((np.minimum(a[:,0],b[:,0])<=max(c[0],e[0]))&(np.maximum(a[:,0],b[:,0])>=min(c[0],e[0]))&(np.minimum(a[:,1],b[:,1])<=max(c[1],e[1]))&(np.maximum(a[:,1],b[:,1])>=min(c[1],e[1])))[0]:
            u,w=b[h]-a[h],e-c;den=u[0]*w[1]-u[1]*w[0]
            if abs(den)<1e-9:continue
            v=c-a[h];t=(v[0]*w[1]-v[1]*w[0])/den;y=(v[0]*u[1]-v[1]*u[0])/den
            if 0<=t<=1 and 0<=y<=1:cross.append((float(cum[h]+t*np.hypot(*u)),c+w*y))
        strips.append([q,r['n'],cross])
        for m,q_ in cross:rivers.append((m,r['n'],q_))
      elif k=='p' and r['class']=='waterfall':
        d,m=nearest(q[0])
        if d<4200:
          falls.append([round(float(q[0][0])),round(float(q[0][1]))])
          if r['n'] in FALLS:add('fall',FALLS[r['n']],q[0],d,m)
      elif k=='a' and r['subtype'] in('river','lake','reservoir','ocean'):
        size=abs(float((q[:,0]*np.roll(q[:,1],-1)-q[:,1]*np.roll(q[:,0],-1)).sum()))/2;areas.append((q,[loc(h) for h in g[1:]],size))
        if r['n'] in LAKES:
          d,m=min((nearest(v) for v in q[::max(1,len(q)//60)]))
          if d<3600:add('lake',LAKES[r['n']],q[np.hypot(*(q-path[int(m/100)]).T).argmin()],d,m)
  for i in hit(gb):
    r=G[i];names=FORTS.get(r['n']) or PEAKS.get(r['n'])
    if not names:continue
    c=loc(r['g'][0][1][0]).mean(0);d,m=nearest(c)
    if d<7600 and not any(p[4]==names[0] for p in places):add('fort' if r['n'] in FORTS else 'peak',names,c,d,m)
  # Rivers under the line: the mapped middle line says which bridge, the name and that there is water below it.
  named={};wetb=[]
  for m,n,q in rivers:
    k=next((i for i,x in enumerate(j['bridges']) if x[0]-60<m<x[1]+60),None)
    if k is None:continue
    wetb.append((k,q))
    if n in RIVERS and (k not in named):named[k]=(SAME.get((n,num)) or RIVERS[n])
  for k,n in named.items():
    x=j['bridges'][k];m=(x[0]+x[1])/2;places.append(['river',round(m),round(float(np.interp(m,cum,P[:,0]))),round(float(np.interp(m,cum,P[:,1]))),*n,x[0],x[1]])
  for kind,f,t,en,mr in ON.get(num,()):m=(f+t)/2;places.append([kind,round(m),round(float(np.interp(m,cum,P[:,0]))),round(float(np.interp(m,cum,P[:,1]))),en,mr,f,t])
  places.sort(key=lambda p:p[1])
  # Shorelines. Each tile holds the distance to the shore, up to 60 m either way; rivers mapped only as a line get a width.
  want=set();r_=int(math.ceil(NEAR/SIZE))+1
  for x,z in path[::4]:
    ci,cj=int(x//SIZE),int(z//SIZE)
    for i in range(ci-r_,ci+r_+1):
      for k in range(cj-r_,cj+r_+1):
        if math.hypot(max(0,abs((i+.5)*SIZE-x)-SIZE/2),max(0,abs((k+.5)*SIZE-z)-SIZE/2))<NEAR:want.add((i,k))
  cells=collections.defaultdict(list)
  def cover(q,item,pad=70):
    (x0,z0),(x1,z1)=q.min(0)-pad,q.max(0)+pad
    for i in range(int(x0//SIZE),int(x1//SIZE)+1):
      for k in range(int(z0//SIZE),int(z1//SIZE)+1):
        if (i,k) in want:cells[i,k].append(item)
  for q,holes,size in areas:cover(q,('a',q,holes))
  for q,n,cross in strips:
    wide=10. if n else 5. # half width; under a long bridge the river is as wide as the bridge suggests
    for m,_ in cross:
      x=next((x for x in j['bridges'] if x[0]-60<m<x[1]+60),None)
      if x:wide=max(wide,min(46.,(x[1]-x[0])*.27))
    # A torrent has no level water: where the ground drops more than 1 in 10 along the stream, its bed is left alone.
    u=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))];g=np.arange(0,u[-1]+30,30.);h=dem(*ll(np.interp(g,u,q[:,0]),np.interp(g,u,q[:,1])));fall=np.abs(np.interp(g+150,g,h)-np.interp(g-150,g,h))/300
    fall=np.array([fall[max(0,k-17):k+18].max() for k in range(len(fall))]) # nor close above and below, where the heights of its water would be mixed up
    for c,e,m in zip(q,q[1:],(u[1:]+u[:-1])/2):
      if np.interp(m,g,fall)<.10:cover(np.stack([c,e]),('l',c,e,wide))
  M=72//FINE+1;N=SIZE//FINE+2*M;tiles=[];blobs=[];lev={}
  for (i,k),items in sorted(cells.items()):
    im=Image.new('1',(N,N));d=ImageDraw.Draw(im);to=lambda q:[((x-i*SIZE)/FINE+M,(z-k*SIZE)/FINE+M) for x,z in q]
    for it in items:
      if it[0]=='a':
        if not it[2]:d.polygon(to(it[1]),fill=1)
        else:
          own=Image.new('1',(N,N));o=ImageDraw.Draw(own);o.polygon(to(it[1]),fill=1)
          for h in it[2]:o.polygon(to(h),fill=0)
          im.paste(1,(0,0),own)
      else:
        w=it[3]/FINE;d.line(to([it[1],it[2]]),fill=1,width=max(1,round(2*w)))
        for x,y in to([it[1],it[2]]):d.ellipse((x-w,y-w,x+w,y+w),fill=1)
    w=np.array(im)
    if not w.any():continue
    sd=(edt(w)-edt(~w))*FINE if not w.all() else np.full(w.shape,99.)
    at=M+np.arange(Q)*STEP//FINE;v=np.clip(np.round(sd[np.ix_(at,at)]),-60,60).astype(np.int8)
    if v.max()<=-60:continue
    tiles.append((i,k));blobs.append(v)
    yy,xx=np.nonzero(w[M:N-M:2,M:N-M:2]) # surface height: a low value of the ground over the water, on a grid of 192 m
    if len(xx):
      X=i*SIZE+xx*2.*FINE;Z=k*SIZE+yy*2.*FINE;h=np.maximum(dem(*ll(X,Z)),.2) # never below the sea
      for key in set(zip((X//192).astype(int).tolist(),(Z//192).astype(int).tolist())):
        s_=(X//192==key[0])&(Z//192==key[1]);lev[key]=(float(np.percentile(h[s_],30)),int(s_.sum()))
  out=[]
  for i,k in tiles: # five by five nodes a tile, each the mean of the water around it, looking further where there is none
    n=np.zeros((5,5))
    for z in range(5):
      for x in range(5):
        for reach in(2,4,8,20):
          c=[lev[q] for q in((i*4+x+u,k*4+z+v) for u in range(-reach,reach) for v in range(-reach,reach)) if q in lev]
          if c:n[z,x]=sum(h*w for h,w in c)/sum(w for _,w in c);break
    out.append(np.round(n*10).astype('<i2'))
  sh=np.array(blobs,np.int8);raw=sh.tobytes()+np.array(out,'<i2').tobytes();z=gzip.compress(raw,9,mtime=0);open(f'{OUT}/{num}.water.bin','wb').write(z)
  js={'source':'OpenStreetMap contributors, through Overture Maps 2026-12-16 (ODbL 1.0); SRTM heights','places':places,'falls':falls,'tiles':[int(v) for t in tiles for v in t]}
  if not src: # a bridge over a mapped river stands in water, also where the map has no shoreline for it
    for k in {k for k,_ in wetb}:
      if j['bridges'][k][1]-j['bridges'][k][0]>=45:j['bridges'][k][3]=1
    open(f'{OUT}/{num}.json','w').write(json.dumps(j,ensure_ascii=False,separators=(',',':')))
  open(f'{OUT}/{num}.scenic.json','w').write(json.dumps(js,ensure_ascii=False,separators=(',',':')))
  print(num,len(places),'places',len(tiles),'tiles',len(z)//1024,'KB water',os.path.getsize(f'{OUT}/{num}.scenic.json')//1024,'KB json',len(falls),'falls',flush=True)
for n in sys.argv[3:]:build(n)
