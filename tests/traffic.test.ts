import test from 'node:test';
import assert from 'node:assert/strict';
import {localAt,TRAINS} from '../src/engine/world/traffic';
import {metersAtKm} from '../src/engine/railway/geography';
const HALF=130,all=(t:number)=>Array.from({length:TRAINS},(_,i)=>localAt(i,t));
test('local trains stay between Kalyan and Mumbai, move smoothly and keep left',()=>{
 const from=metersAtKm(138),to=metersAtKm(192);
 for(let id=0;id<TRAINS;id+=5){let last=localAt(id,30000);for(let t=30001;t<38500;t++){const now=localAt(id,t);assert.ok(now.m>=from-1&&now.m<=to+1);assert.ok(Math.abs(now.m-last.m)<15.2,`jump of ${now.m-last.m} at ${t}`);
  assert.ok(Math.abs(now.side(now.m)-last.side(last.m))<2,`sideways jump at ${t}`);last=now;}}
 const mid=all(33000).filter(t=>Math.abs(t.m-metersAtKm(150))<9000);assert.ok(mid.some(t=>t.up)&&mid.some(t=>!t.up));
 for(const u of mid.filter(t=>t.up))for(const d of mid.filter(t=>!t.up&&t.id%3===u.id%3))assert.ok(d.side(d.m)-u.side(d.m)>4);
});
test('no two local trains, and no local and the express, share the same rails',()=>{
 for(let t=30000;t<38400;t+=7){const list=all(t).map(x=>({x,a:x.m-HALF,b:x.m+HALF}));
  for(const {x,a,b} of list)for(const q of [a,x.m,b])assert.ok(x.side(q)>4,`local on the main line at ${q}`);
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const p=list[i],q=list[j],a=Math.max(p.a,q.a),b=Math.min(p.b,q.b);if(b<=a)continue;for(let k=0;k<=4;k++){const m=a+(b-a)*k/4;assert.ok(Math.abs(p.x.side(m)-q.x.side(m))>3.6,`${p.x.id} and ${q.x.id} meet at ${m.toFixed(0)}, time ${t}`);}}}
});
