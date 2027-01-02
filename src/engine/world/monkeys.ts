import {Mesh,type Material,type Scene} from '@babylonjs/core';
import {poseAtMeters,relativePose,kmAtMeters,totalGeometryM,setVehicle} from '../railway/geography';
import {inCity,inGhats,region} from '../railway/active';
import {tunnels,tunnelAt,bridgeAt} from '../railway/structures';
import {stationGap} from './stations';
import {lastTrack} from './corridor';
import {BORE} from './works';
import {onRoad} from './roads';
import {kit,type RGB} from './kit';
import {mix,random,smooth} from './noise';
import type {Land} from './land';
// Monkeys in the hills: troops of macaques and grey langurs beside the line and on top of tunnel mouths. Scenery: no real troop is meant.
export type Troop={kind:'macaque'|'langur';m:number;/** Metres right of the first track. */side:number;count:number;seed:number;/** Sitting along the coping of a tunnel mouth, this high. */wall?:number};
/** One monkey at one moment: where it is from the troop's middle, which way it faces, and how upright it sits (1) or walks (0). */
export type Pose={m:number;side:number;up:number;yaw:number;sit:number;/** Where its legs are in their stride, and how far they swing. */stride:number;swing:number;look:number;nod:number;size:number;hand:number};
export const TROOPS=310;
/** Snow lies above this, and the troops stay below it. */
const COLD=1250;
/** The troop beside stretch `k` of the line, if there is one. */
export function troopAt(k:number):Troop|undefined{
 const r=random(k,5,1801),m=k*TROOPS+30+r()*(TROOPS-60),q=r(),right=r()<.55,d=5.6+r()*2.2,count=5+Math.floor(r()*6),seed=Math.floor(r()*1e6),kind=region==='kashmir'||r()<.55?'macaque':'langur';
 if(q>.78||m<0||m>totalGeometryM)return;const km=kmAtMeters(m);
 if(!inGhats(km)||inCity(km)||stationGap(m)<420||tunnelAt(m,26)||bridgeAt(m,26)||poseAtMeters(m).y>COLD)return;
 const side=right?lastTrack(m)+d:-d,p=poseAtMeters(m);if(onRoad(p.x+Math.cos(p.heading)*side,p.z-Math.sin(p.heading)*side,16))return;
 return {kind,m,side,count,seed};
}
/** Some of the tunnel mouths have a few of them on top. `i` counts the mouths: two to each tunnel. */
export function troopOnMouth(i:number):Troop|undefined{
 const t=tunnels[i>>1];if(!t||t.to-t.from<30)return;const r=random(i,7,1803),m=i%2?t.to:t.from,km=kmAtMeters(m);if(r()>.6||!inGhats(km)||poseAtMeters(m).y>COLD)return;
 return {kind:region==='kashmir'||r()<.5?'macaque':'langur',m:m+(i%2?-.9:.9),side:BORE.middle,count:3+Math.floor(r()*4),seed:Math.floor(r()*1e6),wall:10.87};
}
/** Seconds between one change of mind and the next. */
const TURN=15;
export function monkeyAt(t:Troop,i:number,time:number):Pose{
 const r=random(t.seed,i,1805),a=r(),b=r(),c=r(),d=r(),e=r(),look=Math.sin(time*.45+a*20)*.75+Math.sin(time*.17+b*30)*.45,young=i%4===3,size=young?.56:.92+.2*c;
 if(t.wall!==undefined){const out=(i-(t.count-1)/2)*(2+.5*((t.seed%7)/7))+(a-.5)*.7;return {m:0,side:out,up:t.wall,yaw:(a<.5?0:Math.PI)+(b-.5)*.8,sit:1,stride:0,swing:0,look,nod:.1*Math.sin(time*1.1+c*9),size,hand:smooth(.3,.9,Math.sin(time*.8+d*20))};}
 // Two sit close together and one picks through the other's fur.
 if(i<2){const g=(t.seed%13)*.3;return {m:i?.52:0,side:0,up:0,yaw:g*0+(i?Math.PI+.25:.1),sit:1,stride:0,swing:0,look:i?.0:.5*Math.sin(time*.3),nod:i?-.22+.05*Math.sin(time*2.3):.05,size:1,hand:i?.72+.28*Math.sin(time*3.1):0};}
 if(i%3===0||young){ // these walk round a loop of their own, and sit down between walks
  const R=1.3+1.5*b,q=time/TURN+c,n=Math.floor(q),f=q-n,go=smooth(0,.5,f),way=i%2?1:-1,at=way*(n+go)*Math.PI*.8+d*6.28,speed=f<.5?4*f*(1-2*f)*2:0,x=Math.cos(at)*R,z=Math.sin(at)*R*1.5,yaw=Math.atan2(-Math.sin(at)*way*R,Math.cos(at)*way*R*1.5);
  const sit=smooth(.50,.56,f)*(1-smooth(.95,1,f)),hop=young?Math.abs(Math.sin(go*Math.PI*6))*.16*Math.min(1,speed*1.4):0;
  return {m:(i-t.count/2)*1.9+z,side:x*.62+(b-.5),up:hop,yaw,sit,stride:go*Math.PI*.8*R/(.15*size),swing:Math.min(1,speed*1.5),look:look*sit,nod:0,size,hand:0};}
 // The others sit, look about and eat.
 return {m:(i-t.count/2)*1.9+(a-.5),side:(b-.5)*2.4,up:0,yaw:e*6.28,sit:1,stride:0,swing:0,look,nod:.08*Math.sin(time*.9+c*9),size,hand:smooth(.1,.7,Math.sin(time*.9+d*20))};
}
const FACE:RGB=[.62,.42,.36],DARK:RGB=[.05,.045,.045],FUR:RGB=[1,1,1],PALE:RGB=[1.25,1.22,1.15],SKIN:RGB=[.5,.42,.4];
/** Drawn half as large again as life, like the birds: at the speed of a train their true size is a speck. */
const BIG=1.5;
export function createMonkeys(scene:Scene,land:Land,mat:Material,low:boolean){
 const CAP=low?60:120,reach=low?300:520;
 const part=(name:string,k:ReturnType<typeof kit>,each:number)=>{const m=k.mesh('monkey '+name,scene);m.material=mat;m.alwaysSelectAsActiveMesh=true;m.setEnabled(false);const matrix=new Float32Array(CAP*each*16),color=new Float32Array(CAP*each*4).fill(1);m.thinInstanceSetBuffer('matrix',matrix,16,false);m.thinInstanceSetBuffer('color',color,4,false);return {m,matrix,color,n:0};};
 // The body lies along +z from the hips; limbs hang down from their joints.
 const H=Math.PI/2,torso=kit().tube(0,0,.17,.34,.21,.23,FUR,10,H).ball(0,0,0,.108,FUR).ball(0,0,.34,.117,FUR).tube(0,-.05,.18,.30,.15,.17,PALE,8,H).ball(0,-.02,-.085,.045,SKIN);
 const head=(face:RGB,tuft:RGB)=>kit().tube(0,.0,.0,.14,.13,.15,FUR,8).ball(0,.10,.03,.098,tuft).ball(0,.085,.085,.068,face).ball(0,.055,.135,.043,face).box(-.032,.105,.148,.018,.018,.012,DARK).box(.032,.105,.148,.018,.018,.012,DARK).ball(-.098,.10,.02,.030,face).ball(.098,.10,.02,.030,face);
 const limb=kit().tube(0,-.09,0,.18,.065,.095,FUR,7).tube(0,-.25,0,.16,.045,.062,FUR,7).box(0,-.335,.03,.055,.03,.11,DARK);
 const tail=kit();{let y=0,z=0;for(let j=0;j<9;j++){const a=-.9+j*.27,b=[0,y+Math.sin(a)*.085,z-Math.cos(a)*.085];tail.bar([0,y,z],b,.036-.002*j,FUR);y=b[1];z=b[2];}}
 const parts={torso:part('body',torso,1),pink:part('pink head',head(FACE,[1,.95,.85]),1),black:part('black head',head(DARK,[1.15,1.15,1.12]),1),limb:part('limbs',limb,4),tail:part('tail',tail,1)},all=Object.values(parts);
 const ground=new Map<string,number>();let count=0;
 /** Troops keep to open country, away from walls and homes. */
 const open=new Map<number,boolean>(),wild=(t:Troop,k:number)=>{let v=open.get(k);if(v===undefined){const p=poseAtMeters(t.m),x=p.x+Math.cos(p.heading)*t.side,z=p.z-Math.sin(p.heading)*t.side;open.set(k,v=land.town(x,z,land.nearest(x,z))<.2&&!land.wet(land.nearest(x,z),x,z));}return v;};
 const put=(p:typeof parts.torso,x:number,y:number,z:number,yaw:number,pitch:number,s:number,t:RGB)=>{const o=p.n*16;setVehicle(p.matrix,o,x,y,z,yaw,pitch);for(let i=0;i<11;i++)if(i%4!==3)p.matrix[o+i]*=s;p.color.set([t[0],t[1],t[2],1],p.n*4);p.n++;};
 return {/** How many were drawn in the last frame. */get count(){return count;},shadow:all.map(p=>p.m),update(meters:number,time:number,rail:number){
  for(const p of all)p.n=0;count=0;const o=poseAtMeters(meters),near:Troop[]=[];
  for(let k=Math.floor((meters-reach)/TROOPS)-1;k<=Math.ceil((meters+reach)/TROOPS);k++){const t=troopAt(k);if(t&&Math.abs(t.m-meters)<reach&&wild(t,k))near.push(t);}
  tunnels.forEach((t,i)=>{for(const j of [0,1])if(Math.abs((j?t.to:t.from)-meters)<reach){const q=troopOnMouth(i*2+j);if(q)near.push(q);}});
  near.sort((a,b)=>Math.abs(a.m-meters)-Math.abs(b.m-meters));if(ground.size>4000)ground.clear();
  for(const t of near){const a=poseAtMeters(t.m),p=relativePose(a,o),c=Math.cos(p.yaw),s=Math.sin(p.yaw),ac=Math.cos(a.heading),as=Math.sin(a.heading);
   for(let i=0;i<t.count&&count<CAP;i++){const q=monkeyAt(t,i,time),side=t.side+q.side,k=q.size*BIG;let y=a.y+q.up;
    if(t.wall===undefined){ // heights on a grid of 25 cm, eased in between, so that a walk costs next to nothing
     const at=(u:number,v:number)=>{const id=`${t.seed},${u},${v}`;let h=ground.get(id);if(h===undefined)ground.set(id,h=land.height(a.x+ac*v*.5+as*u*.5,a.z-as*v*.5+ac*u*.5));return h;},u=q.m*2,v=side*2,U=Math.floor(u),V=Math.floor(v);y=mix(mix(at(U,V),at(U+1,V),u-U),mix(at(U,V+1),at(U+1,V+1),u-U),v-V)+q.up;}
    const x=p.x+c*side+s*q.m,z=p.z-s*side+c*q.m,yaw=p.yaw+q.yaw,C=Math.cos(yaw),S=Math.sin(yaw),base=y-o.y-rail;
    const tint:RGB=t.kind==='langur'?[.50+.06*q.size,.49+.05*q.size,.45]:[.30+.05*((t.seed+i*7)%5)/5,.215,.13];
    const spot=(up:number,fwd:number,out=0):[number,number,number]=>[x+(S*fwd+C*out)*k,base+up*k,z+(C*fwd-S*out)*k];
    const lean=mix(.02,1.12,q.sit),hipUp=mix(.36,.115,q.sit),hipAt=mix(-.17,-.12,q.sit),su=hipUp+.34*Math.sin(lean),sf=hipAt+.34*Math.cos(lean);
    put(parts.torso,...spot(hipUp,hipAt),yaw,lean,k,tint);
    put(t.kind==='langur'?parts.black:parts.pink,...spot(su+mix(.05,.10,q.sit),sf+mix(.12,.03,q.sit)),yaw+q.look,q.nod,k,tint);
    put(parts.tail,...spot(hipUp+.02,hipAt-.07),yaw,mix(-.9,.15,q.sit)*(t.kind==='langur'?1:.3),k*(t.kind==='langur'?1.35:.75),tint);
    for(const e of [-1,1]){const beat=Math.sin(q.stride+(e>0?0:Math.PI))*.55*q.swing;
     // `setVehicle` lifts what points ahead; a limb hangs down, so lifting swings it forwards.
     put(parts.limb,...spot(hipUp,hipAt,e*.085),yaw+e*.45*q.sit,mix(beat,1.28,q.sit),k,tint);
     put(parts.limb,...spot(su-.02,sf-.01,e*.10),yaw+e*.1*q.sit,mix(-beat,e>0?mix(.42,1.75,q.hand):.42,q.sit),k,tint);}
    count++;}}
  for(const p of all){p.m.setEnabled(p.n>0);if(p.n){p.m.thinInstanceCount=p.n;p.m.thinInstanceBufferUpdated('matrix');p.m.thinInstanceBufferUpdated('color');}}
 }};
}
