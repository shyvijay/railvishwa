import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BLEND,FPS,HOLD,LEAD,PIECE,SHAPES,blend,partFrom,filmBytes,filmSeconds,lengthText,piece,sizeText} from '../src/engine/film/plan';
import {FILM_TAPES} from '../src/engine/film/soundtrack';
import {CREDIT} from '../src/engine/film/caption';
import {START,END} from '../src/engine/status/timetable';
import {ticker} from '../src/engine/ticker';
test('the pieces of sound cover a film of any length once, with a run-up and a blend',()=>{
 for(const total of [1,BLEND,PIECE-1,PIECE,PIECE+1,PIECE+BLEND,PIECE*3+77]){let at=0,k=0;for(;;k++){const p=piece(k,total);assert.equal(p.start,at);assert.ok(p.next>p.start&&p.from<=p.start&&p.to>=p.next&&p.to<=total);if(k)assert.equal(p.start-p.from,LEAD);at=p.next;if(p.last)break;assert.equal(p.to,Math.min(total,p.next+BLEND));}assert.equal(at,total);}
});
test('blending keeps the loudness of two unrelated sounds',()=>{
 const a=new Float32Array(100).fill(0),b=new Float32Array(100).fill(1);blend(a,b);assert.ok(a[0]>.99&&a[99]<.1);for(let i=0;i<100;i++){const t=(i+.5)/100;assert.ok(Math.abs(a[i]**2+t-1)<1e-6);}
 const c=new Float32Array([1,2]);blend(c,new Float32Array(0));assert.deepEqual([...c],[1,2]);
});
test('the prompt tells the length and size of the film',()=>{
 assert.equal(filmSeconds({from:END-600,to:END},5),120+HOLD);assert.equal(filmSeconds({from:START,to:START+600},1),600);assert.equal(lengthText(231),'3 min 51 s');assert.equal(lengthText(45),'45 s');assert.equal(lengthText(1500),'25 min');assert.equal(lengthText(7500),'2 h 5 min');
 assert.equal(sizeText(filmBytes(231,SHAPES[0])),'177 MB');assert.equal(sizeText(2.34e9),'2.3 GB');for(const s of SHAPES)assert.ok(s.width%2===0&&s.height%2===0);
});
test('a part of the journey fills the length asked for, and stays inside the journey',()=>{
 for(const speed of [1,5])for(const length of [15,60,300]){const p=partFrom(START+1800,length,speed);assert.equal(p.from,START+1800);assert.equal(filmSeconds(p,speed),length);}
 assert.deepEqual(partFrom(START,null,1),{from:START,to:END});assert.equal(partFrom(0,60,1).from,START);const late=partFrom(END+5,600,2);assert.ok(late.from<late.to&&late.to===END);
});
test('only public-domain recordings go into a film, and the map credit is on it',()=>{
 const rows=readFileSync('public/sounds/credits.html','utf8').split('\n');for(const f of FILM_TAPES)assert.ok(rows.find(l=>l.includes(`<td>${f}.mp3</td>`))?.includes('Public domain'),f);assert.match(CREDIT,/© OpenStreetMap contributors/);assert.match(CREDIT,/not real footage/);
});
test('the film sets the time the world moves by, and gives it back',()=>{ticker.set(1000/FPS);assert.equal(ticker.now(),1000/FPS);ticker.set(null);const a=ticker.now();assert.ok(Math.abs(a-performance.now())<50);});
