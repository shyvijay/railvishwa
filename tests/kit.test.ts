import test from 'node:test';
import assert from 'node:assert/strict';
import {kit} from '../src/engine/world/kit';
import {terminus,forecourt,taxi,buffer} from '../src/engine/world/csmt';
/** Babylon draws a face when its corners run clockwise, so the cross product points away from the normal. */
function outward(k:ReturnType<typeof kit>,name:string){const d=k.data(),p=d.positions!,n=d.normals!,x=d.indices!;let bad=0;
 for(let i=0;i<x.length;i+=3){const [a,b,c]=[x[i]*3,x[i+1]*3,x[i+2]*3],u=[0,1,2].map(j=>p[b+j]-p[a+j]),v=[0,1,2].map(j=>p[c+j]-p[a+j]),q=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...q);if(l>1e-7&&[0,1,2].reduce((s,j)=>s+q[j]*(n[a+j]+n[b+j]+n[c+j]),0)>-1e-9*l)bad++;}
 assert.equal(bad,0,`${name}: ${bad} of ${x.length/3} faces point inwards`);assert.ok([...p,...n].every(Number.isFinite));return x.length/3;}
test('every shape faces outwards',()=>{
 const c:[number,number,number]=[1,1,1];
 outward(kit().box(0,0,0,1,1,1,c,.3,.2),'box');outward(kit().tube(0,0,0,1,2,1,c,8),'tube');outward(kit().tube(0,0,0,1,2,2,c,12,0,1),'round');outward(kit().lathe(0,0,[[2,0],[1.5,1],[.2,2]],c),'dome');outward(kit().arch(0,0,0,1,2,c).disc(0,0,0,1,c),'arch');outward(kit().gable(0,0,0,2,1,1,c),'gable');outward(kit().ridge(0,0,0,2,1,1,c),'ridge');outward(kit().move(3,1,2,.7).arch(0,0,0,1,2,c).box(0,0,0,1,1,1,c),'moved');
});
test('the terminus is whole and within its budget',()=>{const n=outward(terminus(),'terminus');assert.ok(n>8000&&n<60000,String(n));outward(forecourt(),'forecourt');outward(taxi(),'taxi');outward(buffer(),'buffer');console.log('terminus triangles',n);});
