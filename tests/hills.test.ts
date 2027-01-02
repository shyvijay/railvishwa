import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {choose} from '../src/engine/railway/choice';
// The line to Srinagar, which has hills, tunnels, monkeys below and snow above.
const dir=new URL('../public/routes/',import.meta.url),json=(f:string)=>JSON.parse(fs.readFileSync(new URL(f,dir),'utf8')),file=json('26401.json');choose('26401',file);
const {createLand}=await import('../src/engine/world/land'),{unpackRelief}=await import('../src/engine/world/relief'),{fallsNear,onFall,rock,puffs,puffAt}=await import('../src/engine/world/scenery'),{troopAt,troopOnMouth,monkeyAt,TROOPS}=await import('../src/engine/world/monkeys'),{snowAt,iceAtMouth}=await import('../src/engine/world/winter'),{toLamp,throughBeam,DIP,LAMP_Y}=await import('../src/engine/world/fog');
const {poseAtMeters,relativePose,totalGeometryM:L}=await import('../src/engine/railway/geography'),{tunnels,tunnelAt,bridgeAt}=await import('../src/engine/railway/structures'),{lastTrack}=await import('../src/engine/world/corridor'),{BORE}=await import('../src/engine/world/works');
const land=createLand(unpackRelief(new Uint8Array(gunzipSync(fs.readFileSync(new URL('26401.bin',dir)))),file.grids));
test('the headlight stays on the nose of the engine and shines along its track, on every curve',()=>{
 let bent=0;for(let m=200;m<L-200;m+=370){const o=poseAtMeters(m),q=relativePose(poseAtMeters(m+22.5),o),l={x:q.x+Math.sin(q.yaw)*9.4,y:q.y+1.51+9.4*Math.tan(q.pitch),z:q.z+Math.cos(q.yaw)*9.4,yaw:q.yaw,pitch:q.pitch,back:9};
  const nose=relativePose(poseAtMeters(m+31.9),o);assert.ok(Math.hypot(nose.x-l.x,nose.z-l.z)<.6,`at ${m} the lamp is ${Math.hypot(nose.x-l.x,nose.z-l.z)} m from the nose`);
  const own=toLamp(l,l.x,l.y,l.z);assert.deepEqual(own.map(v=>+v.toFixed(6)),[0,0,9]);
  const far=toLamp(l,l.x+Math.sin(l.yaw)*50,l.y+(Math.tan(l.pitch)-DIP)*50,l.z+Math.cos(l.yaw)*50);assert.ok(Math.hypot(far[0],far[1])<1e-6&&Math.abs(far[2]-59)<1e-6,'the middle of the beam');
  if(Math.abs(q.yaw)>.02)bent++;}
 assert.ok(bent>20,'curves were among them');assert.ok(LAMP_Y>3);assert.ok(throughBeam([-20,0,40],[1,0,0],100));
});
test('every fall drops into a hollow in a real slope, clear of the line, and trees leave it in view',()=>{
 const falls=fallsNear(land,L/2,L/2);assert.ok(falls.length>20,String(falls.length));assert.ok(falls.filter(f=>f.high>28).length>=5);
 for(const f of falls){const D=f.high*f.lean;assert.ok(Math.abs(Math.hypot(f.ux,f.uz)-1)<1e-6);assert.ok(land.height(f.x+f.ux*D*1.06,f.z+f.uz*D*1.06)-land.height(f.x,f.z)>f.high*.9,'the hill is as high as the fall');
  assert.ok(land.nearest(f.x,f.z).d>24&&land.nearest(f.x+f.ux*D,f.z+f.uz*D).d>24);assert.ok(onFall(f,f.x+f.ux*2,f.z+f.uz*2)&&onFall(f,f.x-f.ux*12,f.z-f.uz*12)&&!onFall(f,f.x-f.ux*160,f.z-f.uz*160)&&!onFall(f,f.x+f.uz*90,f.z-f.ux*90));}
 assert.deepEqual(fallsNear(land,40000,3000),fallsNear(land,40000,3000));
});
test('no rock stands out of the hillside, and the water falls in front of it to the floor',()=>{
 const falls=fallsNear(land,L/2,L/2);for(const f of [...falls.filter(f=>f.high>28).slice(0,3),...falls.filter(f=>f.high<=28).slice(0,5)]){
  const y0=land.height(f.x,f.z),r=rock(f,land,y0,0),p=r.face.positions!;for(let i=0;i<p.length;i+=3){assert.ok([...p.slice(i,i+3)].every(Number.isFinite));const over=p[i+1]+y0-Math.max(...[0,4,8,12].map(k=>land.height(f.x+p[i]+f.ux*k,f.z+p[i+2]+f.uz*k)));assert.ok(over<4.5, // boulders and heaps, no more
   `${over} m above the hill, and above the hill 12 m further in`);}
  const into=(q:{x:number;z:number})=>q.x*f.ux+q.z*f.uz;let last=r.on(1);for(let v=.95;v>=0;v-=.05){const q=r.on(v);assert.ok(into(q)<=into(last)+1e-6&&q.y<=last.y+1e-6,'never back into the rock');last=q;}
  assert.ok(r.on(1).y-r.on(0).y>f.high*.6,`${r.on(1).y-r.on(0).y} of ${f.high}`);assert.ok(into(r.on(0))>0,'it lands inside the hollow');}
});
test('the ground where the water lands is rough, and mist rises from it',()=>{
 const falls=fallsNear(land,L/2,L/2);for(const f of [...falls.filter(f=>f.high>28).slice(0,3),...falls.filter(f=>f.high<=28).slice(0,5)]){
  const y0=land.height(f.x,f.z),r=rock(f,land,y0,0),p=r.face.positions!,foot=r.on(0),near:number[]=[];
  for(let i=0;i<p.length;i+=3)if(Math.hypot(p[i]-foot.x,p[i+2]-foot.z)<f.wide*1.3+4&&p[i+1]<foot.y+6)near.push(p[i+1]);
  const mean=near.reduce((a,b)=>a+b,0)/near.length,rough=Math.sqrt(near.reduce((a,b)=>a+(b-mean)**2,0)/near.length);assert.ok(near.length>40&&rough>.8,`${rough} m over ${near.length} points`);
  const list=puffs(f,[foot]);assert.ok(list.length>=9);for(const q of list){const at=(s:number)=>puffAt(f,q,(s-q.seed)/q.rate+50/q.rate);assert.ok(at(.9).y>at(.1).y+q.rise*.5,'it rises');assert.ok(at(.001).alpha<.01&&at(.999).alpha<.01&&at(.3).alpha>.6,'it comes and goes softly');}}
});
test('monkeys keep off the track, out of tunnels and below the snow, and never jump about',()=>{
 let troops=0;for(let k=0;k*TROOPS<L;k++){const t=troopAt(k);if(!t)continue;troops++;assert.ok(!tunnelAt(t.m,10)&&!bridgeAt(t.m,10)&&poseAtMeters(t.m).y<1260);
  for(let i=0;i<t.count;i++){let was=monkeyAt(t,i,0);for(let s=0;s<40;s+=.1){const q:ReturnType<typeof monkeyAt>=monkeyAt(t,i,s),side:number=t.side+q.side;assert.ok(side<-2.3||side>lastTrack(t.m)+2.3,`${side} beside the track`);assert.ok(Math.hypot(q.m-was.m,q.side-was.side)<.24,`${i}: ${Math.hypot(q.m-was.m,q.side-was.side)}`);assert.ok(q.sit>=0&&q.sit<=1&&Math.abs(q.sit-was.sit)<.35);was=q;}}}
 assert.ok(troops>30,String(troops));
 let mouths=0;tunnels.forEach((_,n)=>{for(const j of [0,1]){const t=troopOnMouth(n*2+j);if(!t)continue;mouths++;for(let i=0;i<t.count;i++){const q=monkeyAt(t,i,3);assert.ok(Math.abs(t.side+q.side-BORE.middle)<11.7&&q.up>10.4);}}});assert.ok(mouths>3);
});
test('snow lies on the Pir Panjal and in the valley, not at Jammu, and icicles hang clear of the train',()=>{
 assert.equal(snowAt(poseAtMeters(0).y),0);assert.equal(snowAt(poseAtMeters(L-500).y),1);
 const t=tunnels.find(t=>poseAtMeters(t.from).y>1600)!,k=iceAtMouth(t.from,-1,1)!.data(),p=k.positions!;let n=0;for(let i=0;i<p.length;i+=3){assert.ok(p[i+2]<0,'outside the tunnel');if(p[i]>-1.75&&p[i]<1.75||p[i]>lastTrack(t.from)-1.75&&p[i]<lastTrack(t.from)+1.75){n++;assert.ok(p[i+1]>5.2,`${p[i+1]} over the track`);}}assert.ok(n>20);
});
