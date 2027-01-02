import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {turnedScenic,type ScenicFile} from '../src/engine/railway/choice';
import {unpackShores,KNOWN} from '../src/engine/world/shores';
import {settle} from '../src/engine/world/shadows';
import {roads,street,SERVICE,SERVICE_HALF,LEVEL,RAMP} from '../src/engine/world/roads';
import {yards,parkedAt,YARD} from '../src/engine/world/yard';
import {lastTrack,outside} from '../src/engine/world/corridor';
import {poseAtMeters} from '../src/engine/railway/geography';
const dir=new URL('../public/routes/',import.meta.url),files=fs.readdirSync(dir).filter(f=>f.endsWith('.scenic.json')),read=(f:string)=>JSON.parse(fs.readFileSync(new URL(f,dir),'utf8')) as ScenicFile;
test('every line has its places, in order, inside the line, with a name in both languages',()=>{
 assert.equal(files.length,fs.readdirSync(dir).filter(f=>/^\d+\.json$/.test(f)).length);
 for(const f of files){const s=read(f);let last=-1;for(const [kind,m,,,en,mr,a,b] of s.places){assert.match(kind,/^(river|lake|fall|fort|peak|viaduct|tunnel)$/);assert.ok(m>=last,`${f} ${en}`);last=m;assert.ok(en&&(/^26659/.test(f)?/[\u0d00-\u0d7f]/:/[\u0900-\u097f]/).test(mr),en);if(a!==undefined)assert.ok(a<b!&&m>=a&&m<=b!,en);}
  const raw=new URL(f.replace('.scenic.json','.water.bin'),dir),n=s.tiles.length/2;if(!n){assert.ok(!fs.existsSync(raw));continue;}assert.equal(gunzipSync(fs.readFileSync(raw)).length,n*(1024+50),f);}
});
test('a return train meets the same places in the other order',()=>{
 const s=read('22225.scenic.json'),t=turnedScenic(s,455000);assert.equal(t.places.length,s.places.length);assert.equal(t.places.at(-1)![4],s.places[0][4]);const a=s.places.find(p=>/Bhima/.test(p[4]))!,b=t.places.find(p=>/Bhima/.test(p[4]))!;
 assert.equal(a[1]+b[1],455000);assert.equal(b[6],455000-a[7]!);assert.ok(b[6]!<b[7]!);assert.deepEqual(turnedScenic(t,455000).places,s.places);
});
test('mapped water sinks the ground and leaves the railway bank alone',()=>{
 const s=read('12123.scenic.json'),w=unpackShores(new Uint8Array(gunzipSync(fs.readFileSync(new URL('12123.water.bin',dir)))),s.tiles);let wet=0;
 for(let k=0;k<s.tiles.length;k+=2)for(let q=0;q<9;q++){const x=(s.tiles[k]+.1+.4*(q%3))*768,z=(s.tiles[k+1]+.1+.4*Math.floor(q/3))*768,d=w.inside(x,z),top=w.height(x,z)!;assert.ok(d>=-KNOWN&&d<=KNOWN&&Number.isFinite(top));if(d>2){wet++;assert.ok(w.bed(top+30,x,z,d,1)<top);assert.equal(w.bed(top+30,x,z,d,0),top+30);}}
 assert.ok(wet>20);assert.equal(w.inside(1e7,1e7),-KNOWN);
});
test('no road just stops: each runs on to a street or a cart track',()=>{
 assert.ok(roads.length>10);let met=0,all=0;
 for(const r of roads)for(const [side,to] of [[-1,r.left],[1,r.right]] as const){const p=poseAtMeters(r.m),s=side<0?-to:lastTrack(r.m)+to;all++;assert.ok(to>=LEVEL+RAMP&&to<=LEVEL+RAMP+245);if(street(p.x+Math.cos(p.heading)*s,p.z-Math.sin(p.heading)*s)<1)met++;}
 assert.ok(met/all>.97,`${met} of ${all}`);
});
test('the yards keep the road free and nothing stands in anything else',()=>{
 assert.ok(yards.length>=4);const size={auto:[1.5,.75],taxi:[.85,1.9],car:[.85,1.95],bus:[5,1.25],bike:[.32,.8],stall:[1.2,1.1],lamp:[.15,.15],tree:[.3,.3]} as const;
 for(const y of yards){const all=parkedAt(y);assert.ok(all.length>40,y.name);for(const p of all){const d=outside(p.side,p.m);assert.ok(d>YARD[0]&&d<YARD[1]&&Math.abs(d-SERVICE)>SERVICE_HALF+size[p.kind][1]-.2,`${y.name}: ${p.kind} at ${d}`);}
  for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){const a=all[i],b=all[j],[l,w]=size[a.kind],[m,v]=size[b.kind];assert.ok(Math.abs(a.m-b.m)>=l+m-.02||Math.abs(a.side-b.side)>=w+v-.02,`${y.name}: ${a.kind} in ${b.kind} at ${a.m-y.m},${a.side} and ${b.m-y.m},${b.side}`);}}
});
test('the shadow grid follows the land',()=>{
 for(const at of [0,.1234,-.77,3.3]){const q=(at+settle(at,2048))*1024;assert.ok(Math.abs(q-Math.round(q))<1e-6);assert.ok(Math.abs(settle(at,2048))<=1/2048+1e-9);}
});
