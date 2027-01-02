import {cutBox,doorway} from '../src/engine/train/through';
import {ACROSS,BEHIND,RIDERS,TAKEN} from '../src/engine/world/people';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {NullEngine,Scene,Texture,TransformNode} from '@babylonjs/core';
import {createCurtain} from '../src/engine/cinematic/cloth';
import {createTrain} from '../src/engine/train/coach';
import {fitModel,readModel,HEAD,PITCH} from '../src/engine/train/model';
import {createAir} from '../src/engine/world/look';
const file=gunzipSync(fs.readFileSync(new URL('../public/models/train.glb.gz',import.meta.url)));
const parts=readModel(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength) as ArrayBuffer);
function box(vehicle:string,only?:RegExp){const lo=[9e9,9e9,9e9],hi=[-9e9,-9e9,-9e9];for(const p of parts)if(p.vehicle===vehicle&&(!only||only.test(p.material)))p.positions.forEach((v,i)=>{lo[i%3]=Math.min(lo[i%3],v);hi[i%3]=Math.max(hi[i%3],v);});return {lo,hi};}
test('the model stands on the rails, reaches the wire and stays light',()=>{
 for(const v of ['loco','coach']){const {lo}=box(v,/steel/);assert.ok(lo[1]>0&&lo[1]<.05,`${v} wheels at ${lo[1]}`);}
 const top=box('loco').hi[1];assert.ok(top>5.1&&top<5.2,`pantograph at ${top}`);
 assert.ok(HEAD-box('loco').hi[2]>box('coach').hi[2]-.6);assert.ok(box('coach').hi[2]*2-PITCH<.6);
 const size=(v:RegExp)=>parts.filter(p=>v.test(p.vehicle)).reduce((n,p)=>n+p.indices.length/3,0);assert.ok(size(/^(loco|coach)$/)<70000);assert.ok(size(/^passloco$/)<16000&&size(/^passcoach$/)<7000&&size(/^passwagon$/)<4000);assert.ok(size(/saloon|cab/)<45000&&size(/seat/)<13000);assert.ok(fs.statSync(new URL('../public/models/train.glb.gz',import.meta.url)).size<2150000);for(const v of new Set(parts.map(p=>p.vehicle).filter(v=>v.startsWith('person'))))assert.ok(size(new RegExp('^'+v+'$'))<2400,v);for(let k=0;k<RIDERS;k++){const n=size(new RegExp(`^rider${k}$`));assert.ok(n>4000&&n<8500,`rider ${k}: ${n}`);};
});
test('faces point outwards and lettering reads the right way round',()=>{
 for(const p of parts){let good=0,all=0;for(let i=0;i<p.indices.length;i+=3){const [a,b,c]=[0,1,2].map(k=>{const q=p.indices[i+k]*3;return [p.positions[q],p.positions[q+1],p.positions[q+2]];});
  const u=b.map((v,k)=>v-a[k]),w=c.map((v,k)=>v-a[k]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],size=Math.hypot(...n);if(size<1e-7)continue;
  const q=p.indices[i]*3;all++;if(-(n[0]*p.normals[q]+n[1]*p.normals[q+1]+n[2]*p.normals[q+2])>0)good++;}
  assert.ok(good/all>.97,`${p.vehicle} ${p.material}: ${good}/${all}`);
  if(p.material==='decal')for(let i=0;i<p.uvs.length/2;i++)assert.ok(p.uvs[i*2]>=0&&p.uvs[i*2]<=1&&p.uvs[i*2+1]>=0&&p.uvs[i*2+1]<=1);}
 // On the side facing +x, a reader sees +z on their right in Babylon's left-handed space.
 const d=parts.find(p=>p.vehicle==='loco'&&p.material==='decal')!;let sum=0;for(let i=0;i<d.uvs.length/2;i++)if(d.positions[i*3]>1.5&&Math.abs(d.positions[i*3+2])<3)sum+=(d.uvs[i*2]-.375)*d.positions[i*3+2];assert.ok(sum>0);
});
test('the model replaces the plain train at the right spacing and hides with each view',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),train=createTrain(scene),curtain=createCurtain(scene,train.interior,false),fit=fitModel(scene,createAir(scene,new Texture(null,scene)),train,parts,5),z=(g:TransformNode)=>g.position.z;
 const seen:number[]=[];train.setAlignment((o:number)=>{seen.push(o);return {x:0,y:0,z:o,yaw:0,pitch:0,heading:0} as never;});
 for(const o of [HEAD,-PITCH,-2*PITCH,-3*PITCH,-4*PITCH])assert.ok(seen.some(s=>Math.abs(s-o)<1e-6),`no vehicle at ${o}: ${seen}`);
 assert.ok(!seen.includes(-20)&&Number.isFinite(z(train.exterior)));fit.light(1);fit.desk(80,'Next Dadar');assert.ok(fit.furnished&&!scene.meshes.some(m=>/window pillar|cab side pillar/.test(m.name)));assert.ok(!curtain.mesh.isDisposed()&&curtain.mesh.position.z>3);assert.ok(fit.casters.length>20);assert.ok(!scene.meshes.some(m=>/person|rider|walk/.test(m.name)),'people are placed elsewhere');
 train.setView('passenger');assert.equal(train.exterior.getChildMeshes()[0].isEnabled(),false);train.setView('aerial');assert.equal(train.exterior.getChildMeshes()[0].isEnabled(),true);scene.dispose();engine.dispose();
});

test('the walk-through coach has open doors and closes again',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),train=createTrain(scene),fit=fitModel(scene,createAir(scene,new Texture(null,scene)),train,parts,3),t=fit.through()!;assert.ok(t);
 // No triangle is left in the middle of either doorway.
 for(const p of parts.filter(p=>p.vehicle==='coach')){let q=p;for(const z of [9.72,-9.72])q=cutBox(q,doorway(z));assert.equal(q.positions.length/3,q.normals.length/3);for(let i=0;i<q.indices.length;i+=3){const c=[0,1,2].map(a=>(q.positions[q.indices[i]*3+a]+q.positions[q.indices[i+1]*3+a]+q.positions[q.indices[i+2]*3+a])/3);assert.ok(!(c[0]>1.25&&c[1]>1&&c[1]<2.95&&Math.abs(Math.abs(c[2])-9.72)<.42),`${p.material} at ${c}`);}}
 const open=()=>[train.exterior.isEnabled(),t.groups[0].isEnabled(),t.groups[1].isEnabled()];train.setView('aerial');t.show(0,true);assert.deepEqual(open(),[true,false,false]);t.show(1,true);assert.deepEqual(open(),[false,true,true]);t.show(2,true);assert.deepEqual(open(),[false,true,false]);
 t.show(0,true);train.setView('passenger');assert.ok(train.interior.isEnabled()&&!train.exterior.isEnabled()&&scene.meshes.some(m=>/^train saloon/.test(m.name)&&m.isEnabled()));engine.dispose();
});
test('every passenger has a seat, with room to hold a newspaper',()=>{
 const all=[...TAKEN,...ACROSS,...BEHIND],seat=(t:typeof all[number])=>`${t[0]} ${t[1]}`;assert.equal(new Set(all.map(seat)).size,all.length);
 for(const t of all){assert.ok(t[0]>=-11&&t[0]<6&&[.755,1.245].includes(Math.abs(t[1]))&&t[2]<RIDERS);if(t[2]===2)assert.ok(!all.some(o=>o!==t&&o[0]===t[0]&&o[1]*t[1]>0),`no elbow room at ${seat(t)}`);}
});
