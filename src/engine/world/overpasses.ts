import {Color3,Mesh,type Material,type Scene,type StandardMaterial,type TransformNode} from '@babylonjs/core';
import {poseAtMeters,kmAtMeters,totalGeometryM} from '../railway/geography';
import {tunnelAt,bridgeAt} from '../railway/structures';
import {inCity,inGhats} from '../railway/active';
import {stationGap,stationMeters} from './stations';
import {SECOND_TRACK,extraPairs,pairOffset,lastTrack} from './corridor';
import {CSMT} from './stationplan';
import {footbridge} from './furniture';
import {fill,type Spot} from './plants';
import {kit,type RGB} from './kit';
import {random,mix} from './noise';
import type {Land} from './land';
// Road flyovers and public footbridges over the line. Placed by a repeatable pattern in towns: generated scenery,
// not surveyed bridges.
/** Top of the road above the track datum, clear of the overhead wires. */
export const ROAD=8.9;
const LEVEL=13,RAMP=128,WIDTH=9.6;
const open=(m:number,by:number)=>m>500&&m<totalGeometryM-500&&Math.abs(m-CSMT.m)>650&&!tunnelAt(m,by)&&!bridgeAt(m,by);
/** Half-way between two masts, which stand every 60 m. */
const between=(m:number)=>Math.floor(m/60)*60+30;
const town=(m:number)=>[-400,0,400].every(d=>inCity(kmAtMeters(m+d)));
export const flyovers:number[]=[],footovers:number[]=[];
for(let k=0;k*1800<totalGeometryM;k++){const r=random(k,3,1301),m=between(k*1800+200+r()*700);if(town(m)&&stationGap(m)>330&&open(m,60))flyovers.push(m);}
// Smaller towns have one beside some of their stations.
for(const s of stationMeters){const r=random(Math.round(s.m),9,1303);if(r()>.55)continue;const m=between(s.m+(r()<.5?-1:1)*(430+r()*130));if(!town(m)&&!inGhats(kmAtMeters(m),-1,1)&&stationGap(m)>330&&open(m,60)&&!flyovers.some(f=>Math.abs(f-m)<700))flyovers.push(m);}
flyovers.sort((a,b)=>a-b);
for(let k=0;k*900<totalGeometryM;k++){const m=between(k*900+450);if(town(m)&&stationGap(m)>330&&open(m,30)&&!flyovers.some(f=>Math.abs(f-m)<150))footovers.push(m);}
const closest=(list:number[],m:number)=>{let a=0,b=list.length;while(a<b){const c=(a+b)>>1;if(list[c]<m)a=c+1;else b=c;}return Math.min(a<list.length?list[a]-m:Infinity,a?m-list[a-1]:Infinity);};
/** Whether a spot near the line, `out` metres outside the outer tracks, lies under or beside an overpass. */
export const underOverpass=(m:number,out:number,by=0)=>closest(flyovers,m)<WIDTH/2+1.5+by&&out<LEVEL+RAMP+8||closest(footovers,m)<15+by&&out<15+by;
/** Stairs of a public footbridge, outside the boundary walls. */
export const footoverStairs=(m:number):[number,number]=>[-10.6,lastTrack(m)+10.6];
/** Height of the road `d` metres beyond the outer track; it comes down to `ground`. */
export function roadHeight(d:number,ground:number){const u=Math.max(0,Math.min(1,(d-LEVEL)/RAMP));return mix(ROAD,ground,u*u*(3-2*u)*.5+u*.5);}
const concrete:RGB=[.60,.59,.56],worn:RGB=[.50,.49,.46],tar:RGB=[.19,.19,.19],white:RGB=[.82,.82,.80],dark:RGB=[.09,.09,.10],glass:RGB=[.13,.17,.20],yellow:RGB=[.90,.72,.12];
type Wheels={kind:number;tint:RGB;x0:number;gap:number};
const KINDS=[{len:3.9},{len:10.2},{len:2.7},{len:1.9},{len:7.6}],PAINT:RGB[]=[[.86,.86,.84],[.72,.73,.75],[.22,.24,.27],[.52,.10,.10],[.16,.26,.46],[.62,.60,.54]];
type Fly={m:number;from:number;to:number;y:(x:number)=>number;o:{x:number;y:number;z:number;heading:number};meshes:Mesh[];lamps:Mesh;lanes:Wheels[][]};
export function createOverpasses(scene:Scene,root:TransformNode,land:Land,mats:{solid:StandardMaterial;paint:Material;road:StandardMaterial;light:StandardMaterial},low:boolean){
 const reach=low?1100:2200,drive=low?330:800,CAP=low?60:150,built=new Map<number,Fly|{meshes:Mesh[]}>(),shadow=new Set<Mesh>();
 const ready=(name:string,k:ReturnType<typeof kit>,m:Material)=>{const x=k.mesh(name,scene);x.material=m;x.alwaysSelectAsActiveMesh=true;return x;};
 const wheels=(k:ReturnType<typeof kit>,list:number[][],d:number)=>{for(const [x,z] of list)k.tube(x,d/2,z,.2,d,d,[.05,.05,.05],low?6:9,0,Math.PI/2);return k;};
 // Fronts face local -z.
 const models=[
  wheels(kit().box(0,.72,0,1.62,.58,3.8,[1,1,1]).box(0,1.20,.25,1.42,.44,2.0,glass).box(0,1.45,.30,1.40,.10,1.75,[1,1,1]).box(0,.46,0,1.64,.14,3.9,dark),[[-.72,-1.18],[.72,-1.18],[-.72,1.18],[.72,1.18]],.58),
  (()=>{const k=kit().box(0,1.10,0,2.4,1.3,10,[.72,.10,.09]).box(0,2.15,0,2.34,.80,9.9,glass).box(0,2.78,0,2.4,.46,10,[.72,.10,.09]).box(0,1.66,0,2.44,.10,10.02,[.88,.86,.78]).box(0,2.80,-5.03,1.6,.28,.04,yellow).box(0,.42,0,2.2,.2,9.8,dark);for(let i=-4;i<=4;i++)k.box(0,2.15,i*1.1,2.38,.82,.10,[.72,.10,.09]);return wheels(k,[[-1.05,-3.1],[1.05,-3.1],[-1.05,2.9],[1.05,2.9]],.95);})(),
  wheels(kit().box(0,.62,.25,1.28,.52,1.7,[.10,.10,.10]).box(0,1.62,.2,1.30,.07,1.95,[.95,.78,.12]).box(0,1.2,1.12,1.26,.8,.06,[.95,.78,.12]).box(0,.70,-.95,.86,.62,.6,[.95,.78,.12]).box(0,1.28,-.76,1.1,.62,.03,glass,.18),[[-.55,.75],[.55,.75],[0,-1.12]],.46),
  wheels(kit().box(0,.62,0,.28,.30,1.1,[1,1,1]).box(0,.95,-.55,.62,.05,.08,dark).box(0,1.12,.18,.42,.62,.26,[.30,.42,.62]).box(0,1.56,.12,.24,.26,.28,[.78,.14,.12]).box(0,.80,-.06,.40,.16,.5,[.16,.17,.20]),[[0,-.66],[0,.66]],.60),
  (()=>{const k=kit().box(0,1.45,-2.75,2.2,1.9,1.7,[.84,.52,.10]).box(0,1.85,-3.62,1.9,.7,.04,glass).box(0,1.75,1.0,2.35,2.1,5.3,[.22,.34,.24]).box(0,.62,0,2.0,.25,7.3,dark);return wheels(k,[[-1,-2.6],[1,-2.6],[-1,1.9],[1,1.9],[-1,2.9],[1,2.9]],.95);})(),
 ].map((k,i)=>ready('road vehicle '+i,k,mats.solid)),eyes=ready('road vehicle lights',kit().box(-.55,.72,-.5,.26,.14,.02,[1,.95,.80]).box(.55,.72,-.5,.26,.14,.02,[1,.95,.80]).box(-.6,.8,.5,.22,.12,.02,[.85,.05,.03]).box(.6,.8,.5,.22,.12,.02,[.85,.05,.03]),mats.light);
 const sets=[...models,eyes].map(mesh=>{mesh.parent=root;const matrix=new Float32Array(CAP*16),color=new Float32Array(CAP*4).fill(1);mesh.thinInstanceSetBuffer('matrix',matrix,16,false);mesh.thinInstanceSetBuffer('color',color,4,false);mesh.setEnabled(false);return {mesh,matrix,color,n:0};});
 const head=kit().box(0,0,0,1.2,.12,.46,[1,1,1]);
 function flyover(m:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void):Fly|{meshes:Mesh[]}{
  const o=poseAtMeters(m),R=lastTrack(m),c=Math.cos(o.heading),s=Math.sin(o.heading),ground=(x:number)=>land.height(o.x+c*x,o.z-s*x)-o.y,end=LEVEL+RAMP,gl=ground(-end)+.25,gr=ground(R+end)+.25;
  if(Math.max(gl,gr)>6||Math.min(gl,gr)<-9)return {meshes:[]}; // the land does not suit a road here
  const y=(x:number)=>x<0?roadHeight(-x,gl):x>R?roadHeight(x-R,gr):ROAD,k=kit(),t=kit(),from=-end,to=R+end;
  // Deck in short straight pieces: slab, road, kerbs and railings, with deep girders over the tracks.
  const cuts:number[]=[];for(let x=from;x<-LEVEL;x+=8)cuts.push(x);cuts.push(-LEVEL,-5.4,R+5.4,R+LEVEL);for(let x=R+LEVEL+8;x<to;x+=8)cuts.push(x);cuts.push(to);
  for(let i=1;i<cuts.length;i++){const a=cuts[i-1],b=cuts[i],ya=y(a),yb=y(b),l=Math.hypot(b-a,yb-ya)+.06,tilt=Math.atan2(yb-ya,b-a),x=(a+b)/2,h=(ya+yb)/2;
   k.box(x,h-.24,0,l,.44,WIDTH,concrete,0,tilt);t.box(x,h+.01,0,l,.05,WIDTH-1.5,tar,0,tilt);
   for(const e of [-1,1]){k.box(x,h+.42,e*(WIDTH/2-.16),l,.90,.26,concrete,0,tilt).box(x,h+.98,e*(WIDTH/2-.16),l,.10,.12,[.36,.44,.48],0,tilt).box(x,h+.10,e*(WIDTH/2-.5),l,.18,.36,i%2?yellow:dark,0,tilt);}
   const over=b>-LEVEL&&a<R+LEVEL;if(over)for(const z of [-3.4,-1.1,1.1,3.4])k.box(x,h-.86,z,l,.82,.46,worn);
   // Near the ground the ramp is a walled bank instead of a bridge.
   const g=Math.min(ground(a),ground(b));if(!over&&Math.max(ya,yb)-g<3.6)k.box(x,(g-1+h)/2-.2,0,l,Math.max(.2,h-g+.6),WIDTH-.5,worn);}
  const stripe=Math.floor((to-from)/6);for(let i=1;i<stripe;i++){const x=from+i*6;t.box(x,y(x)+.045,0,2.4,.02,.13,white,0,Math.atan2(y(x+1)-y(x-1),2));}
  const pier=(x:number,slim:boolean)=>{const g=ground(x),top=y(x)-(slim||x>-LEVEL&&x<R+LEVEL?1.27:.46),low_=Math.min(g,-.9)-1;if(top-g<3)return;if(slim)for(const z of [-3.2,0,3.2])k.box(x,(top+low_)/2,z,.8,top-low_,.9,concrete);else k.tube(x,(top+low_)/2,0,top-low_,1.9,1.9,concrete,low?10:16);k.box(x,top-.35,0,slim?.9:1.5,.75,WIDTH-1,concrete);};
  pier(-5.4,false);pier(R+5.4,false);{let last=SECOND_TRACK;for(const q of extraPairs(m-5,m+5)){const p=pairOffset(q,m);if(p-last>5)pier((p+last)/2,true);last=p+SECOND_TRACK;}}
  for(let d=LEVEL+6;d<end;d+=17){pier(-d,false);pier(R+d,false);}
  const lamps:Spot[]=[];for(let x=from+14,i=0;x<to-10;x+=27,i++){const e=i%2?1:-1,z=e*(WIDTH/2-.2),h=y(x);k.tube(x,h+4,z,7.4,.24,.15,[.46,.48,.49],6).box(x,h+7.62,z-e*.9,.11,.10,1.9,[.46,.48,.49]);lamps.push({x:c*x+s*(z-e*1.75),y:h+7.56,z:-s*x+c*(z-e*1.75),s:1,a:o.heading+Math.PI/2});}
  const meshes=[ready('flyover',k,mats.solid),ready('flyover road',t,mats.road)];for(const x of meshes){x.parent=root;x.rotation.y=o.heading;}
  const lit=ready('overpass lamp',head,mats.light);lit.parent=root;fill(lit,lamps);meshes.push(lit);for(const x of meshes)place(x,o.x,o.z,o.y);shadow.add(meshes[0]);
  const r=random(Math.round(m),5,1307),lanes=[0,1].map(()=>{const out:Wheels[]=[];let x=0;while(x<to-from-8){const q=r(),kind=q<.44?0:q<.53?1:q<.72?2:q<.92?3:4,gap=KINDS[kind].len+6+r()*r()*34;out.push({kind,tint:kind===0||kind===3?PAINT[Math.floor(r()*PAINT.length)]:[1,1,1],x0:x,gap});x+=gap;}return out;});
  return {m,from,to,y,o,meshes,lamps:lit,lanes};
 }
 function footover(m:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
  const o=poseAtMeters(m),[a,b]=footoverStairs(m),x=ready('footover',footbridge(a-1.3,b+1.3,[a,b],1),mats.paint);x.parent=root;x.rotation.y=o.heading;place(x,o.x,o.z,o.y);shadow.add(x);
  // The stairs end at platform height, so each has a plinth down to the ground.
  const k=kit();for(const s of [a,b])k.box(s,-.6,13.9,2.3,3.1,1.4,concrete).box(s,-.75,15.2,2.3,2.2,1.2,concrete).box(s,-1,0,2.4,3.9,3.2,worn);const p=ready('footover base',k,mats.solid);p.parent=root;p.rotation.y=o.heading;place(p,o.x,o.z,o.y);return {meshes:[x,p]};
 }
 return {shadow,meshes:sets.map(s=>s.mesh),lamps:()=>[...built.values()].flatMap(b=>'lamps' in b?[b.lamps]:[]),
  light(on:number){mats.road.emissiveColor=new Color3(1,.72,.42).scale(.34*on);mats.solid.emissiveColor=new Color3(1,.76,.48).scale(.045*on);},
  update(meters:number,time:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
   for(const [m,b] of built)if(Math.abs(m-meters)>reach+300){b.meshes.forEach(x=>{shadow.delete(x);x.dispose();});built.delete(m);}
   // One new bridge at a time, so that no single frame does much.
   let left=0;for(const [list,make] of [[flyovers,flyover],[footovers,footover]] as const)for(const m of list)if(Math.abs(m-meters)<reach&&!built.has(m)){if(!left)built.set(m,make(m,place));left++;}
   for(const s of sets)s.n=0;const near=[...built.values()].filter((b):b is Fly=>'lanes' in b&&Math.abs(b.m-meters)<drive).sort((a,b)=>Math.abs(a.m-meters)-Math.abs(b.m-meters))[0];
   if(near){const {o,from,to,y}=near,L=to-from,c=Math.cos(o.heading),s=Math.sin(o.heading);
    near.lanes.forEach((lane,e)=>{const dir=e?-1:1,total=lane.reduce((v,w)=>v+w.gap,0);for(const w of lane){const at=((w.x0+time*9.5)%total+total)%total;if(at>L||at<0)continue;const x=dir>0?from+at:to-at,z=dir*2.1,h=y(x)+.04,pitch=Math.atan2(y(x+1.5)-y(x-1.5),3)*dir,set=sets[w.kind];
      // Axes of the vehicle: its front is local -z, turned to face along the road and tilted to the slope.
      const f=[dir*Math.cos(pitch),Math.sin(pitch),0],u=[-dir*Math.sin(pitch),Math.cos(pitch),0],turn=(v:number[])=>[v[0]*c+v[2]*s,v[1],-v[0]*s+v[2]*c],X=turn([0,0,dir]),Y=turn(u),Z=turn(f).map(v=>-v),pos=turn([x,h,z]);
      for(const [q,len] of [[set,1],[sets[5],KINDS[w.kind].len+.06]] as const){if(q.n>=CAP||q===sets[5]&&w.kind===3)continue;q.matrix.set([...X,0,...Y,0,...Z.map(v=>v*len),0,...pos,1],q.n*16);if(q===set)q.color.set([...w.tint,1],q.n*4);q.n++;}}});
    for(const q of sets)place(q.mesh,o.x,o.z,o.y);}
   for(const q of sets){q.mesh.setEnabled(q.n>0);if(q.n){q.mesh.thinInstanceCount=q.n;q.mesh.thinInstanceBufferUpdated('matrix');q.mesh.thinInstanceBufferUpdated('color');}}
   return left;
  }};
}
