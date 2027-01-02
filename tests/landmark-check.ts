// Checks the well-known bridges of one line: tsx tests/landmark-check.ts 26401. Run by tests/landmarks.test.ts.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {choose,lineOf} from '../src/engine/railway/choice';
const id=process.argv[2];choose(id,JSON.parse(fs.readFileSync(new URL(`../public/routes/${lineOf(id)}.json`,import.meta.url),'utf8')));
const {bridges,focusOf,LANDMARKS}=await import('../src/engine/railway/structures'),{poseAtMeters,kmAtMeters}=await import('../src/engine/railway/geography'),{unpackRelief}=await import('../src/engine/world/relief'),{createLand}=await import('../src/engine/world/land');
const {landmark}=await import('../src/engine/world/landmarks'),{waterLevel}=await import('../src/engine/world/works'),{stand,aimAt}=await import('../src/engine/world/sideshot'),{stationNow}=await import('../src/engine/status/station'),{statusAt,timeAtKm}=await import('../src/engine/status/status'),{chosen}=await import('../src/engine/railway/active'),{lastTrack}=await import('../src/engine/world/corridor');
const land=createLand(unpackRelief(gunzipSync(fs.readFileSync(new URL(`../public/routes/${lineOf(id)}.bin`,import.meta.url))),chosen!.file.grids));
const ground=(m:number,s:number)=>{const p=poseAtMeters(m);return land.height(p.x+Math.cos(p.heading)*s,p.z-Math.sin(p.heading)*s)-p.y;},known=bridges.filter(b=>b.known);
assert.deepEqual(known.map(b=>b.known).sort(),lineOf(id)==='26401'?['anji','chenab']:['pamban']);
for(const b of known){
 const c=focusOf(b),len=b.to-b.from,want={chenab:1315,anji:473,pamban:2078}[b.known!];assert.ok(Math.abs(len-want)<20,`${b.known} is ${len} m`);assert.ok(c>b.from&&c<b.to);
 const o=poseAtMeters((b.from+b.to)/2),parts=landmark(b,o,false,ground);let top=-1e9,n=0;
 for(const d of Object.values(parts)){const p=Array.from(d!.positions!);n+=p.length/3;assert.ok(p.every(Number.isFinite));for(let i=1;i<p.length;i+=3)top=Math.max(top,p[i]);}
 assert.ok(n>5000&&n<160000,`${n} points`);
 if(b.known==='chenab'){assert.ok(ground(c,2.35)<-290,'the gorge');assert.ok(top<10);const drop=poseAtMeters(c).y-waterLevel(b);assert.ok(drop>310&&drop<350,`river ${drop} m down`);assert.ok([-400,-150,150,400].filter(s=>Math.min(...[-80,-40,0,40].map(d=>ground(c+d,s)+poseAtMeters(c+d).y))<waterLevel(b)).length>=2,'the river shows');}
 if(b.known==='anji')assert.ok(top>110&&top<150,`pylon ${top}`);
 if(b.known==='pamban'){assert.equal(waterLevel(b),0);assert.ok(top>28&&top<36);assert.ok(poseAtMeters(c).y>6.5&&poseAtMeters(c).y<9);const open=(b.from+b.to)/2;for(const s of [-400,400])assert.ok(ground(open,s)+poseAtMeters(open).y<-1,'sea on both sides');}
 const s=stand(b,land);assert.ok(ground(c,s.side<0?-s.out:lastTrack(c)+s.out)<s.y-1,'the camera is above the ground');assert.ok(Number.isFinite(aimAt(b,c).m));
 const at=stationNow(statusAt(timeAtKm(kmAtMeters(c))));assert.equal(at?.name,LANDMARKS[b.known!][1]);
}
const {checkFlight}=await import('./flight'),{totalGeometryM}=await import('../src/engine/railway/geography');checkFlight(300,totalGeometryM-700,land.height,id.startsWith('264')?97:61);
console.log(id,'ok');
