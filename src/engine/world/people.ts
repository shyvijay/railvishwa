import {Color3,Mesh,VertexData,type Scene,type StandardMaterial,type TransformNode} from '@babylonjs/core';
import {poseAtMeters,metersAtKm} from '../railway/geography';
import type {Part} from '../train/model';
import {look,type Air} from './look';
import {smooth} from './noise';
import {stationMeters} from './land';
import {kit,type Kit} from './kit';
import {act,cast,type Actor,type Cast,type Prop} from './boarding';
import type {Call} from '../status/call';
import {stops} from '../status/timetable';
import {crowdAt,crowdOver,crossAt,onFoot,walkAt,FIGURES,STEP_DOWN,type Person} from './crowd';
// People on platforms, in the coach and in the doorways of local trains. They are scenery.
type RGB=[number,number,number];
const rgb=(h:string):RGB=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255) as RGB;
const SKIN=['#a06c4a','#b98058','#865538','#c9946e','#6f452e'].map(rgb),SHIRT=['#e8e6e0','#9db7d3','#3f5f86','#c9b48a','#7d2f2f','#4f7358','#d9d2c0','#37404d','#c7793a'].map(rgb),TROUSER=['#2b303a','#3c4a63','#6a5b45','#1f2125','#54585c'].map(rgb),
 BRIGHT=['#b3263e','#d9822b','#1f7a6d','#7b2d74','#d4a72c','#2b5ea8','#c2437a','#4d8a3a','#e6dccb'].map(rgb),FIXED:Record<string,RGB>={hair:rgb('#1b1614'),black:rgb('#1c1b1c'),bag:rgb('#59302c'),white:rgb('#e9e6df'),lip:rgb('#8d4a40'),gold:rgb('#c9973a'),paper:rgb('#dcd8cc'),silver:rgb('#a5a5a3'),red:rgb('#a32a26')};
const pick=(l:RGB[],seed:number,k:number)=>l[Math.floor(seed/k)%l.length];
/** Clothes and skin for one person. Figures 2, 3 and 5 wear a sari or a kurta. */
const wear=(figure:number,seed:number)=>{const bright=figure===2||figure===3||figure===5;return {skin:pick(SKIN,seed,1),top:pick(bright?BRIGHT:SHIRT,seed,7),bottom:bright?pick(BRIGHT,seed,67):pick(TROUSER,seed,67)};};
const GROUPS=['skin','top','bottom','rest'] as const;type Group=typeof GROUPS[number];type Mats=Record<Group,StandardMaterial>;
/** Writes the place of copy `n`. `tilt` swings it about a joint at height `hinge`, `out` metres to the side. */
function pose(to:Float32Array,n:number,x:number,y:number,z:number,yaw:number,size:number,tilt:number,hinge:number,out:number){
 const c=Math.cos(yaw)*size,s=Math.sin(yaw)*size,a=Math.cos(tilt),b=Math.sin(tilt),h=hinge*size,ty=y+h-a*h,shift=b*hinge;
 to.set([c,0,-s,0,-s*b,a*size,-c*b,0,s*a,b*size,c*a,0,x+c*out+s*shift,ty,z-s*out+c*shift,1],n*16);
}
/** Things people carry, in the place of a standing person; the flag in that of an arm. */
const PROPS:Record<Prop,(k:Kit)=>Kit>={
 case:k=>k.box(.285,.44,.02,.17,.46,.36,[.16,.22,.40]).box(.285,.44,.02,.18,.03,.37,[.10,.11,.13]).box(.285,.72,.02,.03,.10,.16,[.10,.10,.10]),
 load:k=>k.tube(0,1.77,0,.05,.26,.22,[.55,.12,.10],10).box(0,1.91,0,.62,.24,.40,[.36,.14,.12]).box(0,1.91,.203,.10,.06,.01,[.75,.70,.50]).box(0,2.07,0,.48,.09,.32,[.20,.28,.42]),
 tea:k=>k.tube(-.225,.97,.43,.24,.24,.20,[.62,.62,.60],12).tube(-.225,1.10,.43,.03,.18,.06,[.45,.45,.44],10).tube(-.225,1.02,.60,.14,.05,.03,[.55,.55,.53],6,.7).box(-.225,1.16,.43,.015,.06,.14,[.15,.15,.15]).tube(.215,1.40,.53,.085,.05,.07,[.78,.50,.26],8),
 basket:k=>{k.tube(0,1.76,0,.04,.24,.22,[.80,.76,.66],10).tube(0,1.84,0,.13,.46,.62,[.62,.44,.22],14).tube(0,1.90,0,.02,.56,.56,[.80,.74,.60],14);for(let i=0;i<9;i++)k.ball(Math.cos(i*2.4)*.06*Math.sqrt(i+1),1.935,Math.sin(i*2.4)*.06*Math.sqrt(i+1),.055,[.80,.52,.16]);return k.box(.215,1.40,.54,.10,.05,.10,[.84,.58,.20]);},
 flag:k=>k.tube(.01,.86,.33,.62,.018,.018,[.60,.48,.30],6,Math.PI/2).box(.01,.66,.44,.012,.36,.40,[.05,.45,.14]),
};
/** One figure drawn many times: at most four meshes, coloured per person. */
function figure(scene:Scene,parts:Part[],name:string,mats:Mats,cap:number,parent?:TransformNode){
 const sets:{group:Group;mesh:Mesh;matrix:Float32Array;color:Float32Array}[]=[];let count=0;
 for(const group of GROUPS){
  const own=parts.filter(p=>p.vehicle===name&&(group==='rest'?p.material in FIXED:p.material===group));if(!own.length)continue;
  const pos:number[]=[],nor:number[]=[],col:number[]=[],idx:number[]=[];
  for(const p of own){const k=pos.length/3,c=FIXED[p.material]??[1,1,1];for(const v of p.positions)pos.push(v);for(const v of p.normals)nor.push(v);for(let i=0;i<p.positions.length/3;i++){const s=(j:number)=>p.colors?p.colors[i*4+j]:1;col.push(s(0)*c[0],s(1)*c[1],s(2)*c[2],1);}for(const i of p.indices)idx.push(i+k);}
  const d=new VertexData(),mesh=new Mesh(`people ${name} ${group}`,scene);d.positions=pos;d.normals=nor;d.colors=col;d.indices=idx;d.applyToMesh(mesh);mesh.material=mats[group];mesh.isPickable=false;mesh.receiveShadows=true;mesh.alwaysSelectAsActiveMesh=true;mesh.setEnabled(false);if(parent)mesh.parent=parent;
  const matrix=new Float32Array(cap*16),color=new Float32Array(cap*4).fill(1);mesh.thinInstanceSetBuffer('matrix',matrix,16,false);if(group!=='rest')mesh.thinInstanceSetBuffer('color',color,4,false);sets.push({group,mesh,matrix,color});
 }
 return {meshes:sets.map(s=>s.mesh),casters:sets.filter(s=>s.group!=='skin').map(s=>s.mesh),clear(){count=0;},
  /** Adds one person; `tilt` swings a limb about a joint at height `hinge`, `out` metres to the side. */
  add(x:number,y:number,z:number,yaw:number,size:number,colours:Partial<Record<Group,RGB>>,tilt=0,hinge=0,out=0){
   if(count>=cap)return;
   for(const q of sets){pose(q.matrix,count,x,y,z,yaw,size,tilt,hinge,out);const t=colours[q.group];if(t)q.color.set([...t,1],count*4);}count++;},
  done(){for(const q of sets){q.mesh.setEnabled(count>0);if(!count)continue;q.mesh.thinInstanceCount=count;q.mesh.thinInstanceBufferUpdated('matrix');if(q.group!=='rest')q.mesh.thinInstanceBufferUpdated('color');}}};
}
const GATHER=[...stationMeters,...onFoot];
/** Platform surface above the track datum. */
const FLOOR=.985;
/** Passengers in the coach: 0 on the phone, 1 in a sari, 2 reading the paper, 3 listening to music, 4 asleep, 5 with a book. */
export const RIDERS=6;
/** Seats taken in the coach, as [row, sideways position, passenger, seed]. The two seats beside the viewer stay free, and so does the one beside a newspaper. */
export const TAKEN:[number,number,number,number][]=[[2,1.245,1,31],[3,.755,0,407],[3,1.245,3,1222],[4,1.245,2,913],[5,1.245,4,58],[5,.755,5,2771]];
/** Seats across the aisle, ahead of a viewer at the left-hand window: filled for that view and for the drone. */
export const ACROSS:typeof TAKEN=[[2,-1.245,4,815],[3,-.755,2,950],[4,-1.245,1,1333],[4,-.755,5,583],[5,-1.245,0,2402]];
/** Seats behind the viewer, where only the drone passes. */
export const BEHIND:typeof TAKEN=[[1,-1.245,5,77],[1,-.755,3,690],[0,-.755,0,612],[-1,1.245,4,1501],[-1,-1.245,1,1260],[-2,.755,2,233],[-3,-1.245,0,908],[-3,-.755,1,1034],[-4,1.245,3,1717],[-4,.755,5,368],[-5,-.755,4,64],[-6,1.245,0,345],[-6,.755,1,1846],[-7,-1.245,2,2020],[-8,.755,3,1111],[-9,-1.245,5,496],[-9,.755,4,2205]];
const dressed=(kind:number,seed:number)=>kind===2?{skin:pick(SKIN,seed,1),top:rgb('#e6dfcf'),bottom:rgb('#ddd6c6')}:wear(kind===1||kind===3?2:0,seed);
export function createPeople(scene:Scene,air:Air,parts:Part[],root:TransformNode,interior:TransformNode|undefined,low:boolean){
 const wardrobe=(name:string)=>Object.fromEntries(GROUPS.map(g=>[g,look(scene,air,`${name} ${g}`,g==='top'||g==='bottom'?'cloth':'solid',{color:'#ffffff',spec:.03})])) as Mats;
 const mats=wardrobe('people'),riders=wardrobe('riders'),make=(n:string,cap:number)=>figure(scene,parts,n,mats,cap,root);
 const near=FIGURES.map(n=>make(n,low?110:200)),far=make('personfar',900),body=make('walkbody',330),leg=make('walkleg',660),arm=make('walkarm',660),all=[...near,far,body,leg,arm],doors=[0,1,3,2].map(k=>figure(scene,parts,FIGURES[k],mats,low?40:130)),beyond=figure(scene,parts,'personfar',mats,low?300:1300);
 const board=(list:typeof TAKEN)=>{if(!interior)return [];return Array.from({length:RIDERS},(_,k)=>{const own=list.filter(t=>t[2]===k),f=figure(scene,parts,`rider${k}`,riders,own.length,interior);for(const [row,x,,seed] of own)f.add(x,1.02,2.42+row*.98-.07,((seed%7)-3)*.02,.97+(seed%5)*.012,dressed(k,seed));f.done();return f;});};
 board(TAKEN);type Riders=ReturnType<typeof board>;let behind:Riders|undefined,across:Riders|undefined;const seat=(r:Riders|undefined,on:boolean)=>{for(const f of r??[])for(const m of f.meshes)if(m.isEnabled(false)!==on)m.setEnabled(on);};
 const things=look(scene,air,'things carried','solid',{color:'#ffffff',spec:.08}),carried=Object.fromEntries((Object.keys(PROPS) as Prop[]).map(k=>{const mesh=PROPS[k](kit()).mesh('carried '+k,scene),cap=k==='case'?140:4,matrix=new Float32Array(cap*16);mesh.material=things;mesh.parent=root;mesh.alwaysSelectAsActiveMesh=true;mesh.setEnabled(false);mesh.thinInstanceSetBuffer('matrix',matrix,16,false);return [k,{mesh,matrix,cap,count:0}];})) as Record<Prop,{mesh:Mesh;matrix:Float32Array;cap:number;count:number}>;
 const calls=new Set(stops.map(s=>s.name)),halt=(s:{name:string;m:number})=>{const p=stops.find(q=>q.name===s.name);return p?metersAtKm(p.km):s.m;};let parts_:Cast|undefined;
 let name='',split=1e9,level=0,origin=poseAtMeters(0),crowd:ReturnType<typeof crowdAt>={people:[],walkers:[],crossers:[]},close:typeof spots=[],spots:{p:Person;x:number;y:number;z:number;a:number}[]=[];
 const at=(m:number,side:number)=>{const p=poseAtMeters(m);return {x:p.x-origin.x+Math.cos(p.heading)*side,y:p.y-origin.y+FLOOR,z:p.z-origin.z-Math.sin(p.heading)*side,a:p.heading};};
 const RANGE=low?27:110,SHOW=low?330:620;
  /** Someone with a part to play: walking limbs, or a whole figure where a sari or kurta hides the legs. */
 function play(a:Actor,o:{x:number;y:number;z:number;a:number},seconds:number){
  const yaw=o.a+a.yaw,y=o.y+a.up,c=a.uniform==='porter'?{skin:SKIN[2],top:rgb('#a8231c'),bottom:rgb('#8f7f66')}:a.uniform==='guard'?{skin:SKIN[1],top:rgb('#f0eee8'),bottom:rgb('#e9e6de')}:wear(a.figure,a.seed),limbs=!!a.arms||a.figure<2&&a.swing>.05,t=.38*a.swing*Math.sin(a.phase),k=(a.seed%997)/997*6.283;
  if(!limbs)near[a.figure].add(o.x,y+(a.swing>.05?.022*Math.abs(Math.sin(a.phase)):0),o.z,yaw+(a.swing>.05?.05*Math.sin(a.phase):.22*smooth(.1,.7,Math.sin(seconds*.23+k*3))),a.size,c,a.swing>.05?0:.022*Math.sin(seconds*.8+k*2));
  else{const low_=y-.9*(1-Math.cos(t));body.add(o.x,low_,o.z,yaw,a.size,c);for(const e of [-1,1]){leg.add(o.x,low_,o.z,yaw,a.size,c,t*e,.93,e*.09);arm.add(o.x,low_,o.z,yaw,a.size,c,a.arms?a.arms[e<0?0:1]:-t*e*.8,1.385,e*.205);}}
  if(a.prop){const p=carried[a.prop];if(p.count<p.cap){if(a.prop==='flag')pose(p.matrix,p.count++,o.x,y,o.z,yaw,a.size,a.arms![1],1.385,.205);else pose(p.matrix,p.count++,o.x,y,o.z,yaw,a.size,0,0,0);}}
 }
 const carry=()=>{for(const p of Object.values(carried)){p.mesh.setEnabled(p.count>0);if(p.count){p.mesh.thinInstanceCount=p.count;p.mesh.thinInstanceBufferUpdated('matrix');}p.count=0;}};
 return {shadow:[...[...near,body,leg].flatMap(f=>f.casters),...Object.values(carried).map(p=>p.mesh)],
  /** Fills the seats behind the viewer while the drone is in the coach. */full(on:boolean){if(on){behind??=board(BEHIND);across??=board(ACROSS);}seat(behind,on);seat(across,on);},
  /** Fills the seats ahead of a viewer at the left-hand window. */across(on:boolean){if(on)across??=board(ACROSS);seat(across,on);},
  light(dusk:number){things.emissiveColor=new Color3(1,.80,.52).scale(.16*dusk);for(const g of GROUPS){mats[g].emissiveColor=new Color3(1,.80,.52).scale(.20*dusk);riders[g].emissiveColor=new Color3(1,1-.18*dusk,.95-.38*dusk).scale(.13+.06*dusk);}},
  /** `eye` is how far ahead of the train's origin the viewer is, `high` how far above the platforms. */
  update(meters:number,eye:number,high:number,seconds:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void,/** The stop the train is making, if it is near one. */call:Call|null=null){
   const s=GATHER.reduce((a,b)=>Math.abs(b.m-meters)<Math.abs(a.m-meters)?b:a);
   if(Math.abs(s.m-meters)>SHOW+140){if(name){name='';parts_=undefined;for(const f of all){f.clear();f.done();}carry();}return;}
   if(s.name!==name){name=s.name;split=1e9;origin=poseAtMeters(s.m);crowd=onFoot.includes(s)?crowdOver(s.m,low):crowdAt(name,s.m,low);parts_=calls.has(name)&&!onFoot.includes(s)?cast(crowd.people,halt(s),stationMeters.find(p=>p.m===s.m)!):undefined;for(const p of Object.values(carried))place(p.mesh,origin.x,origin.z,origin.y);
    spots=(parts_?.rest??crowd.people).map(p=>{const q=at(p.m,p.side);if(p.outside)q.y+=STEP_DOWN;return {p,...q};});for(const f of all)for(const m of f.meshes)place(m,origin.x,origin.z,origin.y);}
   const from=meters+eye;
   if(Math.abs(from-split)>6||Math.abs(high-level)>4){split=from;level=high;close=[];far.clear();const v=at(from,4);
    for(const {p,x,y,z,a} of spots){const d=Math.hypot(x-v.x,z-v.z,high);if(d>SHOW)continue;const w=wear(p.figure,p.seed);if(d<RANGE)close.push({p,x,y,z,a});else if(p.bench)far.add(x,y-.42,z,a+p.turn,p.size,w);else far.add(x,y,z,a+p.turn,p.size,w);}
    far.done();}
   // Nobody stands quite still: people shift their weight, look down the line and turn to each other.
   for(const f of [...near,body,leg,arm])f.clear();for(const {p,x,y,z,a} of close){const k=(p.seed%997)/997*6.283,look=p.bench?.10:.30;near[p.figure].add(x+(p.bench?0:.025*Math.sin(seconds*.55+k)),y,z,a+p.turn+look*smooth(.1,.7,Math.sin(seconds*.23+k*3))-look*smooth(.2,.8,Math.sin(seconds*.17+k*5)),p.size,wear(p.figure,p.seed),p.bench?0:.022*Math.sin(seconds*.8+k*2));}
   if(parts_){ // those who wait for this train, and what happens while it stands
    const c=call?.name===name?call:null;if(c)for(const a of act(parts_,c.t,c.stay,c.kind)){const o=at(a.m,a.side);if(Math.hypot(o.x-at(from,4).x,o.z-at(from,4).z)<RANGE+30)play(a,o,seconds);}
    else if(meters<parts_.m)for(const {p} of parts_.boarders)play({m:p.m,side:p.side,up:0,yaw:p.turn,phase:0,swing:0,figure:p.figure,size:p.size,seed:p.seed},at(p.m,p.side),seconds);}
   for(const w of crowd.walkers){const k=walkAt(w,seconds),q=at(s.m+k.m,k.side),t=.38*k.swing*Math.sin(k.phase),yaw=q.a+k.yaw,c=wear(0,w.seed),y=q.y+(w.outside?STEP_DOWN:0)-.9*(1-Math.cos(t));
    body.add(q.x,y,q.z,yaw,w.size,c);for(const e of [-1,1]){leg.add(q.x,y,q.z,yaw,w.size,c,t*e,.93,e*.09);arm.add(q.x,y,q.z,yaw,w.size,c,-t*e*.8,1.385,e*.205);}}
   for(const w of crowd.crossers){const k=crossAt(w,seconds),q=at(k.m,k.side),t=.38*Math.sin(k.phase),yaw=q.a+k.yaw,c=wear(0,w.seed),y=q.y-FLOOR+k.up-.9*(1-Math.cos(t));body.add(q.x,y,q.z,yaw,w.size,c);for(const e of [-1,1]){leg.add(q.x,y,q.z,yaw,w.size,c,t*e,.93,e*.09);arm.add(q.x,y,q.z,yaw,w.size,c,-t*e*.8,1.385,e*.205);}}
   for(const f of [...near,body,leg,arm])f.done();carry();
  },
  /** People standing in the open doorways of passing local trains. */
  doorways:{clear(){for(const f of doors)f.clear();beyond.clear();},add(x:number,y:number,z:number,yaw:number,seed:number,far:boolean){const k=[0,1,0,2,0,1,3][seed%7];(far?beyond:doors[k]).add(x,y,z,yaw,.95+(seed%5)*.016,wear(k===3?2:k===2?3:k,seed*137));},done(){for(const f of doors)f.done();beyond.done();}}};
}
export type Doorways=ReturnType<typeof createPeople>['doorways'];
