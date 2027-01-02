import test from 'node:test';
import assert from 'node:assert/strict';
import {metersAtKm,poseAtMeters,trackAtKm} from '../src/engine/railway/geography';
import {statusAt,timeAtKm} from '../src/engine/status/status';
import {stops,START,END,istSeconds,istMidnight,clockText,durationText} from '../src/engine/status/timetable';
import {readClock,replay,RATES} from '../src/engine/status/clock';
import {sunPosition} from '../src/engine/status/daylight';
import {route} from '../src/engine/railway/route';
const at=(h:number,m:number,s=0)=>h*3600+m*60+s;
test('Indian time is independent of the viewer time zone',()=>{
 assert.equal(clockText(istSeconds(Date.UTC(2026,11,31,1,45))),'07:15');
 assert.equal(clockText(istSeconds(Date.UTC(2026,11,30,20,0))),'01:30');
 assert.equal(istMidnight(Date.UTC(2026,11,31,1,45)),Date.UTC(2026,11,30,18,30));
 assert.equal(durationText(3*3600+600),'3 h 10 min');assert.equal(durationText(20),'1 min');
});
test('stops match the route and the timetable order',()=>{
 for(const s of stops)assert.equal(route.points.find(p=>p.name===s.name)?.km,s.km);
 assert.equal(clockText(START),'07:15');assert.equal(clockText(END),'10:25');
});
test('phases: waiting, running, halts, arrived',()=>{
 assert.deepEqual([statusAt(at(1,30)).phase,statusAt(at(1,30)).km],['waiting',0]);
 assert.equal(statusAt(at(7,15)).phase,'running');
 const halt=statusAt(at(8,6,30));assert.equal(halt.phase,'halt');assert.equal(halt.at?.name,'Lonavala');assert.equal(halt.speed,0);assert.equal(halt.next?.name,'Dadar');
 assert.equal(statusAt(at(8,7)).phase,'running');assert.equal(statusAt(at(10,4)).at?.name,'Dadar');
 const end=statusAt(at(10,25));assert.equal(end.phase,'arrived');assert.equal(end.km,192);assert.equal(end.next,null);
});
test('position is continuous, forward only, and agrees with speed',()=>{
 let last=statusAt(START-1).km;
 for(let t=START;t<=END;t++){const s=statusAt(t);assert.ok(s.km>=last-1e-9,`backwards at ${t}`);assert.ok(trackAtKm(s.km)-trackAtKm(last)<30.6,`jump at ${t}`);assert.ok(s.speed>=0&&s.speed<=110);last=s.km;}
 for(const t of [at(7,40),at(9,0),at(10,15)]){const v=(trackAtKm(statusAt(t+1).km)-trackAtKm(statusAt(t-1).km))*1.8;assert.ok(Math.abs(v-statusAt(t).speed)<1);}
});
test('distance and time convert both ways',()=>{
 for(const km of [.05,10,63.99,65.4,92,138,182.9,191])assert.ok(Math.abs(statusAt(timeAtKm(km)).km-km)<.002,String(km));
 for(const s of stops)assert.ok(Math.abs(timeAtKm(s.km)-(s.arrive??s.depart!))<.01);
});
test('delay is unknown without a fresh report, and shifts everything with one',()=>{
 const now=1e12,t=at(8,20);
 assert.equal(statusAt(t).delay,null);assert.equal(statusAt(t).source,'timetable');
 const live=statusAt(t,{delaySeconds:900,observedAt:now-60000,source:'test'},now);
 assert.equal(live.source,'live');assert.equal(live.km,statusAt(t-900).km);assert.equal(live.eta,at(8,21));
 for(const observedAt of [now-11*60000,now+60000])assert.equal(statusAt(t,{delaySeconds:900,observedAt,source:'test'},now).source,'timetable');
});
test('replay clock plays, pauses and stops at the ends',()=>{
 assert.equal(readClock(replay(START,1000,10),2000),START+10);
 assert.deepEqual(RATES,[1,5]);assert.equal(readClock(replay(START,1000),3000),START+2);
 assert.equal(readClock(replay(START,1000,10,false),9000),START);
 assert.equal(readClock(replay(END-1,0,10),60000),END);
});
test('light follows the real sun',()=>{
 const at=(h:number,m:number,month=11)=>sunPosition(Date.UTC(2026,month,30,h,m),18.53,73.87),e=(h:number,m:number,month=11)=>at(h,m,month).elevation;
 assert.ok(Math.abs(e(1,37)+.8)<1.2); // Pune sunrise in late December is about 07:07 IST
 assert.ok(Math.abs(at(1,37).azimuth-115)<4&&Math.abs(at(12,36).azimuth-245)<4&&Math.abs(at(7,6).azimuth-180)<4); // rises south of east, noon due south, sets south of west
 assert.ok(e(7,0,5)>60);
});

test('at 1x the train covers the ground at the speed shown',()=>{
 for(let t=START+5;t<END-5;t+=37){const a=statusAt(t),b=statusAt(t+1);if(a.speed<5||b.speed<5)continue;const p=poseAtMeters(metersAtKm(a.km)),q=poseAtMeters(metersAtKm(b.km)),seen=Math.hypot(q.x-p.x,q.z-p.z)*3.6;assert.ok(Math.abs(seen-(a.speed+b.speed)/2)<.5,`${seen} km/h seen, ${a.speed} shown at ${t}`);}
});
