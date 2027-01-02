import test from 'node:test';
import assert from 'node:assert/strict';
import {localAt,slack,standing,TRAINS} from '../src/engine/world/traffic';
import {localTrack,pairOffset,trackCount,SECOND_TRACK} from '../src/engine/world/corridor';
import {metersAtKm} from '../src/engine/railway/geography';
test('people stand in the doorways of the locals at every hour, most in the rush',()=>{
 const count=(h:number)=>{let n=0;for(let s=0;s<200;s++){const l=standing(s,h*3600);n+=l.length;for(const [along,out] of l)assert.ok(Math.abs(along)<.72&&out>1.63&&out<1.9);}return n/200;};
 assert.ok(count(9)>2.5&&count(19)>2.5);assert.ok(count(14)>1.5&&count(14)<count(9));assert.ok(count(1)>.3&&count(1)<1);assert.equal(count(25),count(1));
});
const HALF=130,all=(t:number)=>Array.from({length:TRAINS},(_,i)=>localAt(i,t)),six=(m:number)=>trackCount(m)===6;
test('local trains stay between Kalyan and Mumbai, move smoothly and keep left',()=>{
 const from=metersAtKm(138),to=metersAtKm(192);
 for(let id=0;id<TRAINS;id+=5){let last=localAt(id,30000);for(let t=30001;t<38500;t++){const now=localAt(id,t);assert.ok(now.m>=from-1&&now.m<=to+1);assert.ok(Math.abs(now.m-last.m)<27,`jump of ${now.m-last.m} at ${t}`);
  assert.ok(Math.abs(now.side(now.m)-last.side(last.m))<2.6,`sideways jump at ${t}`);last=now;}}
 const mid=all(33000).filter(t=>Math.abs(t.m-metersAtKm(150))<9000);assert.ok(mid.some(t=>t.up)&&mid.some(t=>!t.up));
});
test('on six tracks, 1 and 3 carry slow locals, 2 and 4 fast locals, and 5 and 6 the expresses',()=>{
 let slow=0,fast=0;for(let t=30000;t<33600;t+=30)for(const x of all(t)){if(!six(x.m)||Math.abs(x.m-metersAtKm(150))>9000)continue;
  const n=([1,2,3,4] as const).find(n=>Math.abs(localTrack(n,x.m)-x.side(x.m))<.1);assert.ok(n,`${x.line} between tracks at ${x.m.toFixed(0)}`);
  assert.equal(x.line,n%2?'slow':'fast');assert.equal(x.up,n>2);if(n%2)slow++;else fast++;}
 assert.ok(slow>20&&fast>20,`${slow} slow, ${fast} fast`);
 const m=metersAtKm(150);assert.deepEqual([1,2,3,4].map(n=>localTrack(n as 1,m)),[pairOffset(1,m)+SECOND_TRACK,pairOffset(1,m),pairOffset(0,m)+SECOND_TRACK,pairOffset(0,m)]);
 const run=(line:string)=>Math.max(...all(33000).concat(all(33100)).filter(x=>x.line===line).map(x=>x.speed));assert.ok(run('fast')>run('slow')+4);
});
test('no two local trains, and no local and the express, share the same rails',()=>{
 assert.ok(slack>30,`slack ${slack}`);
 for(let t=30000;t<38400;t+=7){const list=all(t).map(x=>({x,a:x.m-HALF,b:x.m+HALF}));
  for(const {x,a,b} of list)for(const q of [a,x.m,b])assert.ok(x.side(q)>4,`local on the main line at ${q}`);
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const p=list[i],q=list[j],a=Math.max(p.a,q.a),b=Math.min(p.b,q.b);if(b<=a)continue;for(let k=0;k<=4;k++){const m=a+(b-a)*k/4;assert.ok(Math.abs(p.x.side(m)-q.x.side(m))>3.6,`${p.x.line} ${p.x.id} and ${q.x.line} ${q.x.id} meet at ${m.toFixed(0)}, time ${t}`);}}}
});
