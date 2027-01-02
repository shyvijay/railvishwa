import test from 'node:test';
import assert from 'node:assert/strict';
import {act,cast,share,type Actor} from '../src/engine/world/boarding';
import {crowdAt} from '../src/engine/world/crowd';
import {stationMeters} from '../src/engine/world/stations';
import {STATION_HALF} from '../src/engine/world/corridor';
import {callNow,RUN_IN,RUN_OUT} from '../src/engine/status/call';
import {statusAt} from '../src/engine/status/status';
import {stops,START,END} from '../src/engine/status/timetable';
import {metersAtKm} from '../src/engine/railway/geography';
import {platformShot} from '../src/engine/world/platformshot';
import {FLOOR,ROOF_HALF,BAY} from '../src/engine/world/stationplan';
const places=stops.map(s=>({s,p:stationMeters.find(p=>p.name===s.name)!,m:metersAtKm(s.km)})),castAt=(i:number)=>cast(crowdAt(places[i].s.name,places[i].p.m,false).people,places[i].m,places[i].p);
const inside=(a:Actor)=>a.side>-1.72;
test('people get down and board at the doors only, walk smoothly, and are done before the train goes',()=>{
 for(let i=0;i<places.length;i++)for(const stay of i===0?[60]:i===places.length-1?[26]:[6,12,24,60]){const kind=i===0?'start':i===places.length-1?'end':'stop',c=castAt(i);assert.ok(c.doors.length>=6,places[i].s.name);
  let down=0,most=0,last=new Map<number,Actor>();
  for(let t=-6;t<stay+6;t+=.05){const all=act(c,t,stay,kind),now=new Map(all.map(a=>[a.seed,a]));most=Math.max(most,all.length);
   for(const a of all){
    assert.ok(a.side<-1.1&&a.side>-9&&a.up>=0&&a.up<.34,`${a.side}`);assert.ok(a.m>places[i].p.m-places[i].p.back-130&&a.m<places[i].p.m+STATION_HALF);
    if(inside(a)){assert.ok(c.doors.some(d=>Math.abs(d-a.m)<.3),'through a door');assert.ok((t>0||kind==='start')&&t<stay,`${kind} ${stay}: in the doorway at ${t}`);down++;}
    const b=last.get(a.seed);if(b)assert.ok(Math.hypot(a.m-b.m,a.side-b.side)<.13,`${kind} ${stay}: a jump of ${Math.hypot(a.m-b.m,a.side-b.side)} at ${t}, figure ${a.seed}`);}
   last=now;}
  if(stay>=12&&kind!=='start')assert.ok(down>20);assert.ok(most<130,String(most));}
});
test('short stops let fewer people through, long ones more, and some always board',()=>{
 const s=(stay:number)=>share(stay,4,5,'stop');assert.ok(s(6).off>=1&&s(6).on>=1);assert.ok(s(24).off+s(24).on>s(6).off+s(6).on);for(const stay of [6,12,24,60,120]){const q=s(stay);assert.ok((q.off+q.on)*q.gap<stay-2);}
 assert.deepEqual([share(60,4,5,'start').off,share(26,4,5,'end').on],[0,0]);
});
test('hawkers, a porter, the guard and friends who wave all have their turn',()=>{
 const c=castAt(1),all=act(c,10,24,'stop'),props=new Set(all.map(a=>a.prop));for(const p of ['tea','basket','load','flag','case'] as const)assert.ok(props.has(p),p);
 const waving=(t:number)=>act(c,t,24,'stop').filter(a=>!a.prop&&(a.arms?.[1]??0)>1.5).length;assert.equal(waving(8),0);assert.ok(waving(23.5)>=1);
});
test('the platform view belongs to the stops alone, and every stop has it',()=>{
 for(const pace of [1,5,10]){const seen:string[]=[];let last='';for(let t=START;t<=END;t+=2){const c=callNow(statusAt(t),t,pace),name=c?.near?c.name:'';if(name&&name!==last)seen.push(name);last=name;
   if(c){const m=metersAtKm(statusAt(t).km);assert.ok(m-c.m>-RUN_IN-1&&m-c.m<RUN_OUT+1);
    const shot=platformShot(c,m+32),p=places.find(p=>p.s.name===c.name)!.p;assert.ok(shot.eye.side<-2.5&&shot.eye.up>FLOOR+1.6);assert.ok(shot.eye.m<p.m+STATION_HALF);
    const d=((shot.eye.m-(p.m-ROOF_HALF+3))%BAY+BAY)%BAY;assert.ok(d>1.5&&d<BAY-1.5,'clear of the posts');}}
  assert.deepEqual(seen,stops.map(s=>s.name));}
 // The seconds run on without a break from the run-in to the stop and away again.
 const s=stops[1];for(const t of [s.arrive!,s.depart!]){const a=callNow(statusAt(t-.01),t-.01,5)!,b=callNow(statusAt(t+.01),t+.01,5)!;assert.ok(Math.abs(a.t-b.t)<.02);}
});
