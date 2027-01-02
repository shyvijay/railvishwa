// Checks one of the mapped lines: tsx tests/line-check.ts 22225. Run for every train by tests/lines.test.ts.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {choose,lineOf} from '../src/engine/railway/choice';
const id=process.argv[2],t0=performance.now();
choose(id,JSON.parse(fs.readFileSync(new URL(`../public/routes/${lineOf(id)}.json`,import.meta.url),'utf8')));
const {route,landscape}=await import('../src/engine/railway/route'),{poseAtMeters,metersAtKm,kmAtMeters,totalGeometryM,line}=await import('../src/engine/railway/geography');
const {statusAt,timeAtKm}=await import('../src/engine/status/status'),{stops,START,END,service}=await import('../src/engine/status/timetable');
const {tunnels,bridges,tunnelAt,bridgeAt,gapAt}=await import('../src/engine/railway/structures'),{stationMeters,stationGap}=await import('../src/engine/world/stations');
const {unpackRelief}=await import('../src/engine/world/relief'),{createLand}=await import('../src/engine/world/land'),{lastTrack,extraPairs,pairOffset}=await import('../src/engine/world/corridor');
const {itemsBetween}=await import('../src/engine/world/trackside'),{chosen}=await import('../src/engine/railway/active');
const at=[`setup ${(performance.now()-t0).toFixed(0)} ms`],turn=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
// Stops are in order, and no leg needs an impossible speed.
for(let i=1;i<route.points.length;i++)assert.ok(route.points[i].km>route.points[i-1].km,`order at ${route.points[i].name}`);
let top=0;for(let i=1;i<stops.length;i++){const a=stops[i-1],b=stops[i],v=(b.km-a.km)/((b.arrive!-a.depart!)/3600);assert.ok(b.arrive!>a.depart!,b.name);top=Math.max(top,v);assert.ok(v<102,`${a.name} to ${b.name}: ${v.toFixed(0)} km/h`);}
let last=-1,peak=0;for(let t=START;t<=END;t+=7){const s=statusAt(t);assert.ok(s.km>=last-1e-9);last=s.km;peak=Math.max(peak,s.speed);}
at.push(`fastest leg ${top.toFixed(0)}, peak ${peak.toFixed(0)} km/h`);assert.ok(peak<=132,`peak ${peak}`);
// The view moves as fast as the speed shown, and a Vande Bharat reaches its line's limit without passing it.
for(let t=START;t<END-1;t+=23){const a=statusAt(t),b=statusAt(t+1);if(a.phase!=='running'||b.phase!=='running'||a.speed<30)continue;const p=poseAtMeters(metersAtKm(a.km)),q=poseAtMeters(metersAtKm(b.km)),v=Math.hypot(p.x-q.x,p.z-q.z)*3.6;assert.ok(Math.abs(v-(a.speed+b.speed)/2)<1.5,`shows ${a.speed.toFixed(1)}, moves ${v.toFixed(1)} at ${t}`);}
if(chosen?.info.rake==='vande'){const limit=chosen.info.fast?.kmh??chosen.info.vmax;assert.ok(peak>limit-1.5&&peak<limit+1.5,`peak ${peak}, limit ${limit}`);}
for(const km of [1,route.distance*.37,route.distance*.81])assert.ok(Math.abs(statusAt(timeAtKm(km)).km-km)<.01);
assert.equal(statusAt(END).phase,'arrived');assert.ok(Math.abs(metersAtKm(route.distance)-totalGeometryM)<1);
// The track itself.
let bend=0,climb=0;for(let m=0;m<totalGeometryM-20;m+=20){const a=poseAtMeters(m),b=poseAtMeters(m+20);bend=Math.max(bend,turn(a.heading,b.heading));climb=Math.max(climb,Math.abs(b.y-a.y)/20);}
assert.ok(bend<.25,`bend ${bend}`);assert.ok(climb<.029,`climb ${climb}`);
for(const list of [tunnels,bridges])for(let i=1;i<list.length;i++)assert.ok(list[i].from>=list[i-1].to,'spans in order');
for(const s of [...tunnels,...bridges])assert.equal(s.kind==='tunnel'?tunnelAt((s.from+s.to)/2):bridgeAt((s.from+s.to)/2),s);
// Ground and stations.
const raw=gunzipSync(fs.readFileSync(new URL(`../public/routes/${lineOf(id)}.bin`,import.meta.url)));let t=performance.now();
const land=createLand(unpackRelief(raw,chosen!.file.grids));at.push(`relief ${(performance.now()-t).toFixed(0)} ms`);
let worst=0,rough=0,n=0;t=performance.now();
for(let m=30;m<totalGeometryM;m+=370){const p=poseAtMeters(m),c=Math.cos(p.heading),s=Math.sin(p.heading),h=(d:number)=>land.height(p.x+c*d,p.z-s*d);
 if(!tunnelAt(m,20)&&!bridgeAt(m,20))for(const d of [0,lastTrack(m)]){const v=h(d)-p.y;worst=Math.max(worst,Math.abs(v+.55));n++;}
 for(const d of [-9000,-1200,-400,400,1200,9000]){const v=h(d);assert.ok(Number.isFinite(v)&&v>-60&&v<(lineOf(id)==='26401'?4800:1700),`height ${v} at ${m}`);n++;}
 rough=Math.max(rough,Math.abs(h(260)-p.y));}
assert.ok(worst<.65,`ground off by ${worst}`);at.push(`${(1000*(performance.now()-t)/n).toFixed(0)} us a height, up to ${rough.toFixed(0)} m above or below the line`);
for(const b of bridges)if(!b.water)assert.ok(gapAt(b,(b.from+b.to)/2)>.5);
// The platforms hold the whole train, except where a tunnel, a bridge or another station leaves no room.
{const {TAIL,line:shape}=await import('../src/engine/railway/active'),{LINE_START}=await import('../src/engine/world/stationplan');let short=0;
 for(const s of stationMeters){if(s.back<TAIL+10&&!(shape.terminus==='start'&&s===stationMeters[0]))short++;for(let m=s.m-s.back;m<s.m-130;m+=5)assert.ok(!tunnelAt(m)&&!bridgeAt(m)&&stationGap(m)<130.01,`${s.name} platform at ${m-s.m}`);}
 assert.ok(short<stationMeters.length*.3,`${short} of ${stationMeters.length} platforms are short`);assert.ok(-TAIL>LINE_START+3,'the train stands clear of the buffers');assert.ok(LINE_START>0||LINE_START<-1e6||LINE_START>-600);}
for(const s of stationMeters)assert.ok(stationGap(s.m)===0&&!tunnelAt(s.m),s.name);assert.equal(new Set(stationMeters.map(s=>s.name)).size,stationMeters.length);
for(let m=0;m<totalGeometryM;m+=500){let x=0;for(const k of extraPairs(m,m+1)){const o=pairOffset(k,m);assert.ok(o>=x-1e-6);x=o;}for(const i of itemsBetween(m,m+500))assert.ok(i.side<-3||i.side>lastTrack(i.m)+3,`${i.kind} on the track at ${i.m}`);}
// Which run is shown.
const noon=Date.UTC(2026,11,27,6,30);for(let h=0;h<24*7;h+=1){const now=noon+h*3.6e6,s=service(now),day=new Date(now+5.5*3.6e6).getUTCDay();assert.ok(chosen!.info.days.includes(s.day)&&s.until>0&&s.until<=7*86400);assert.equal(s.runs&&s.time<86400,!(s.time>=86400)&&chosen!.info.days.includes(day));}
const names=[...new Set(Array.from({length:200},(_,i)=>landscape(route.distance*i/199)))];
console.log(id,at.join('; '),`${stationMeters.length} stations, ${tunnels.length} tunnels, ${bridges.length} bridges, line ${line.count};`,names.join(' > '),kmAtMeters(5000));
// The suburban tracks and the CSMT building stand at Mumbai's end, whichever way the train runs.
const {line:shape}=await import('../src/engine/railway/active'),{CSMT}=await import('../src/engine/world/stationplan'),back=!!chosen!.info.back,csmt=chosen!.info.halts.some(h=>h.map==='Mumbai CSMT'),dadar=csmt||chosen!.info.halts.some(h=>h.map==='Dadar');
assert.equal(shape.terminus,csmt?back?'end':'start':null);if(csmt)assert.ok(Math.abs(CSMT.m-(back?totalGeometryM:0))<200,'CSMT at the end of the line');
assert.equal(shape.pairs.length,dadar?3:0);if(dadar){const k=chosen!.file.stations.find(s=>s[1]==='Thane')![0]/1000;assert.ok(lastTrack(metersAtKm(k))>10,'more tracks at Thane');assert.ok(shape.locals.every((x,i,l)=>!i||x>l[i-1]));}
