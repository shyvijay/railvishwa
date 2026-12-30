import test from 'node:test';
import assert from 'node:assert/strict';
import {clampKm,currentLeg,landscape,route} from '../src/engine/railway/route';
import {advance,speedAt} from '../src/engine/simulation/clock';
test('route points sorted, boundaries correct',()=>{assert.equal(route.points[0].km,0);assert.equal(route.points.at(-1)?.km,route.distance);assert.ok(route.points.every((p,i)=>!i||p.km>route.points[i-1].km));});
test('clamped seeking and arrival',()=>{assert.equal(clampKm(-3),0);assert.equal(clampKm(Infinity),0);assert.equal(clampKm(999),192);assert.equal(currentLeg(192).complete,true);});
test('ghat segment and speed',()=>{assert.equal(currentLeg(65).from.name,'Lonavala');assert.equal(landscape(65),'Western Ghats');assert.ok(speedAt(65)<speedAt(40));});
test('paused, playback and finish',()=>{assert.equal(advance(65,1,10,false),65);assert.ok(advance(65,1,10,true)>advance(65,1,1,true));assert.equal(advance(191.9999,1,10,true),192);assert.equal(speedAt(192),0);});
