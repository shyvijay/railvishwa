"""Sample a narrow corridor from the public OpenTopoData SRTM30m API.
Maximum 100 locations per request, one request per second. Check current provider
limits before running. Missing batches remain missing (never synthesize DEM values).
"""
import json, math, sys, urllib.request,urllib.parse,time,pathlib
source=pathlib.Path(sys.argv[1]);output=pathlib.Path(sys.argv[2])
data=json.loads(source.read_text());proj=data['projection'];offs=[-750,-350,-120,0,120,350,750]
rows=[];requests=[]
for i,seg in enumerate(data['segments']):
 if seg['source']!='osm':continue
 p=seg['points'];cdf=[0]
 for a,b in zip(p,p[1:]):cdf.append(cdf[-1]+math.hypot((b['lat']-a['lat'])*proj['metersLat'],(b['lon']-a['lon'])*proj['metersLon']))
 n=max(2,math.ceil(cdf[-1]/(220 if seg['startKm']<100 else 520)))
 for num in range(n+1):
  t=num/n;d=t*cdf[-1];j=next((j for j in range(len(cdf)-1) if cdf[j+1]>=d),len(cdf)-2)
  a,b=p[j],p[j+1];den=max(1e-6,cdf[j+1]-cdf[j]);f=(d-cdf[j])/den
  lat=a['lat']+(b['lat']-a['lat'])*f;lon=a['lon']+(b['lon']-a['lon'])*f
  dx=(b['lon']-a['lon'])*proj['metersLon']/den;dz=(b['lat']-a['lat'])*proj['metersLat']/den
  row={'segment':i,'km':round(seg['startKm']+(seg['endKm']-seg['startKm'])*t,5),'samples':[]}
  for offset in offs:
   x=lon+offset*dz/proj['metersLon'];y=lat-offset*dx/proj['metersLat']
   row['samples'].append([round(y,6),round(x,6),None]);requests.append((row['samples'][-1],y,x))
  rows.append(row)
# Prioritise the Ghat tiles first, then city segments.
headers={'User-Agent':'RailVishwa educational terrain import (github.com/shyvijay/railvishwa)'}
for i in range(0,len(requests),70):
 batch=requests[i:i+70];locations='|'.join(f'{y:.6f},{x:.6f}' for _,y,x in batch)
 u='https://api.opentopodata.org/v1/srtm30m?'+urllib.parse.urlencode({'locations':locations})
 try:
  with urllib.request.urlopen(urllib.request.Request(u,headers=headers),timeout=25) as r:res=json.loads(r.read())
  if res['status']!='OK' or len(res['results'])!=len(batch):raise ValueError('Invalid response')
  for (p,_,_),value in zip(batch,res['results']):p[2]=value.get('elevation')
  print(i//70+1,'/',math.ceil(len(requests)/70),'ok',flush=True)
 except Exception as e:print(i//70+1,'/',math.ceil(len(requests)/70),'FAILED',e,flush=True)
 # Checkpoint for partial success.
 output.write_text(json.dumps({'source':'NASA SRTM v3 30m via OpenTopoData','url':'https://www.opentopodata.org/datasets/srtm/','retrieved':'2026-12-31','offsetsM':offs,'rows':rows},separators=(',',':'))+'\n')
 time.sleep(1.1)
