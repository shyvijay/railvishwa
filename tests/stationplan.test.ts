import test from 'node:test';
import assert from 'node:assert/strict';
import {bays,decks,footbridges,furnish,nameBoards,stairZone,SIZE,BRIDGE_DECK,ROOF_HALF} from '../src/engine/world/stationplan';
import {platformEdges,benches,crowdAt} from '../src/engine/world/crowd';
import {boardText,footbridge} from '../src/engine/world/furniture';
import {stationMeters} from '../src/engine/world/land';
test('furniture stays on its platform, out of the walkway and clear of everything else',()=>{
 for(const s of stationMeters){const all=decks(s.m),pieces=furnish(s.m);assert.ok(pieces.length>20);
  for(const p of pieces){const [l,w]=SIZE[p.kind],d=all.find(d=>p.side>d.from&&p.side<d.to)!;assert.ok(d&&p.side-w>=d.from-.02&&p.side+w<=d.to+.02&&platformEdges(s.m).filter(e=>e.side===d.from||e.side===d.to).every(e=>{const off=(p.side-e.side)*e.into;return off-w>2.25&&Math.abs(off-e.lane)>w+.5;}),`${s.name} ${p.kind} ${p.side}`);
   for(const m of bays(s.m))assert.ok(Math.abs(m-p.m)>l+.09||Math.abs(d.posts-p.side)>w+.09,`${p.kind} in a post`);
   for(const m of benches(s.m))assert.ok(Math.abs(m-p.m)>l+.95||Math.abs(d.posts+(d.left?.8:-.8)-p.side)>w+.3,`${p.kind} in a bench`);
   for(const m of nameBoards(s.m))assert.ok(Math.abs(m-p.m)>l+1.7||Math.abs(p.side-d.posts)<1&&!d.island,`${s.name} ${p.kind} hides the name board`);
   for(const b of footbridges(s.m)){const [a,z]=stairZone(b);assert.ok(p.m+l<a||p.m-l>z);}
   for(const q of pieces)if(q!==p){const [a,b]=SIZE[q.kind];assert.ok(Math.abs(q.m-p.m)>=l+a||Math.abs(q.side-p.side)>=w+b,`${s.name} ${p.kind} in ${q.kind}`);}}
  assert.deepEqual(platformEdges(s.m).map(e=>e.side).sort((a,b)=>a-b),all.flatMap(d=>d.island?[d.from,d.to]:[d.left?d.to:d.from]).sort((a,b)=>a-b));
  const {people}=crowdAt(s.name,s.m,true);assert.ok(pieces.filter(p=>/tea|snacks|books/.test(p.kind)).every(p=>people.some(q=>Math.hypot(q.m-p.m,q.side-p.side)<.6)),'every stall is minded');
 }
});
test('footbridges clear the wires and masts and reach every platform',()=>{
 for(const s of stationMeters)for(const b of footbridges(s.m)){const off=((b.m%60)+60)%60;assert.ok(Math.min(off,60-off)>3,`${s.name} ${off}`);assert.ok(Math.abs(b.m-s.m)>ROOF_HALF+1.8);const [a,z]=stairZone(b);assert.ok(a>s.m+ROOF_HALF||z<s.m-ROOF_HALF);}
 assert.ok(BRIDGE_DECK-.4>6.85);assert.ok(footbridge(-9,12,[-8,11],1));
});
test('train boards show only timetabled stops',()=>{
 assert.deepEqual(boardText('Lonavala'),{train:'12124 DECCAN QUEEN',to:'TO MUMBAI CSMT',time:'DEP 08:07'});assert.equal(boardText('Mumbai CSMT')!.time,'ARR 10:25');assert.equal(boardText('Khandala'),undefined);
});
