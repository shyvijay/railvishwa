import {Color3,Mesh,type Scene,type TransformNode,type Material,type StandardMaterial} from '@babylonjs/core';
import {poseAtMeters,metersAtKm,kmAtMeters,totalGeometryM} from '../railway/geography';
import {tunnelAt,bridgeAt} from '../railway/structures';
import {lastTrack,outside} from './corridor';
import type {Land} from './land';
import {stationGap} from './stations';
import {chosen,inCity,TAIL} from '../railway/active';
import {underOverpass} from './overpasses';
import {SERVICE,onRoad} from './roads';
import {inYard} from './yard';
import {onTerminus,CSMT} from './stationplan';
import {fill,type Spot} from './plants';
import {kit,type RGB} from './kit';
import {noise,random} from './noise';
// The edge of the city: a boundary wall beside the line, small homes behind it, and street
// lamps and parked vehicles on the streets. Generated scenery, not real places.
/** From the outermost track to the wall. */
export const WALL=7.6;
const PANEL=6,TOWN=.42;
export type Edge={kind:'wall'|'home'|'floors';m:number;side:number;turn:number;tint:RGB;/** Along the line, out from it, and up, as shares of the model. */size?:RGB};
const paint:RGB[]=[[.36,.56,.60],[.78,.62,.38],[.66,.40,.30],[.48,.58,.38],[.74,.70,.62],[.36,.44,.62],[.70,.46,.42],[.56,.50,.44],[.62,.60,.56]];
/** Walls and homes for a stretch, without looking at the ground: whether it is town is checked when they are placed. */
export function edgesBetween(from:number,to:number):Edge[]{
 const out:Edge[]=[];
 for(let k=Math.ceil(from/PANEL);k*PANEL<to;k++){const m=k*PANEL;if(m<0||m>totalGeometryM||Math.abs(m-CSMT.m)<330||tunnelAt(m,12)||bridgeAt(m,10)||stationGap(m)<185)continue;
  for(const e of [-1,1]){const r=random(k,e+5,911),at=(d:number)=>e>0?lastTrack(m)+d:-d,crowd=noise(m/210,e*7.3,57)+(inCity(kmAtMeters(m))||stationGap(m)<2500?.5:0);
   // Now and then a panel has fallen, where people have made a path.
   if(r()>.045&&!underOverpass(m,0,-10))out.push({kind:'wall',m,side:at(WALL),turn:e>0?0:Math.PI,tint:(g=>[g,g*.98,g*.93] as RGB)(.72+.2*noise(m/40,e*3,58)+.08*r())});
   if(crowd<-.10||underOverpass(m,14,5))continue;
   for(const [d,odds] of [[12.6,.96],[18.4,.93]] as const){const q=r(),tall=r(),shift=(r()-.5)*.8,tone=paint[Math.floor(r()*paint.length)],g=.72+.26*r();if(q<odds)out.push({kind:tall<.34?'floors':'home',m:m+shift,side:at(d+shift),turn:(e>0?0:Math.PI)+(r()-.5)*.24,tint:tone.map(c=>c*g) as RGB,size:[.72+.34*r(),.80+.35*r(),.82+.28*r()]});}
  }}
 return out;
}
/** A block of the street grid, and the lamps and parked vehicles on its two streets. */
export const TILE=[160,192] as const;
export type Place={kind:'lamp'|'car'|'auto';x:number;z:number;a:number;tint:RGB};
const cars:RGB[]=[[.86,.86,.84],[.80,.80,.80],[.22,.24,.27],[.50,.10,.10],[.16,.24,.42],[.62,.62,.60]];
export function onStreets(i:number,j:number):Place[]{
 const out:Place[]=[],r=random(i,j,717),x0=i*TILE[0],z0=j*TILE[1];
 for(const across of [false,true])for(let k=0;k<(across?5:6);k++){const s=k*32+16,left=(k+(across?j:i))%2?1:-1; // plots are 32 m, streets run down the middle of the first
  const put=(along:number,off:number,kind:Place['kind'],turn:number,tint:RGB=[1,1,1])=>out.push(across?{kind,x:x0+along,z:z0+16+off,a:turn+Math.PI/2,tint}:{kind,x:x0+16+off,z:z0+along,a:turn,tint});
  if(k)put(s,6.2*left,'lamp',across===left>0?Math.PI:0);
  if(k)for(let n=0;n<3;n++){const q=r(),side=r()<.5?1:-1,at=s-11+n*8+r()*3;if(q<.66)put(at,3.9*side,q<.15?'auto':'car',side>0?0:Math.PI,cars[Math.floor(r()*cars.length)]);}}
 return out;
}
const grey:RGB=[.46,.48,.49],dark:RGB=[.10,.10,.11],glass:RGB=[.13,.17,.20],tin:RGB=[.52,.55,.56],blue:RGB=[.12,.30,.62];
const wheelsOf=(low:boolean)=>(k:ReturnType<typeof kit>,list:number[][],d:number)=>{for(const [x,z] of list)k.tube(x,d/2,z,.18,d,d,[.05,.05,.05],low?6:8,0,Math.PI/2);return k;};
export function createCity(scene:Scene,root:TransformNode,land:Land,mats:{solid:Material;home:Material;light:StandardMaterial},low:boolean){
 const wheels=wheelsOf(low);
 // Homes face the line: their fronts are at local -x, which is turned to the track.
 const home=()=>{const k=kit().box(0,1.35,0,4.6,3.0,5.4,[1,1,1]).box(.1,2.98,0,5.5,.09,5.8,tin,0,-.09).box(-2.32,.98,-1.3,.05,1.95,.9,[.20,.26,.34]).box(-2.32,.12,0,.10,.55,5.42,[.42,.36,.32]);k.box(-3.0,2.32,.9,1.5,.05,3.2,blue,0,.16);for(const z of [-.4,2.2])k.box(-3.6,1.1,z+.2,.06,2.3,.06,[.36,.28,.20]);return k.box(1.2,3.35,1.2,.9,.8,.9,dark);};
 const floors=()=>{const k=kit().box(0,2.7,0,4.8,5.6,5.4,[1,1,1]).box(.1,5.62,0,5.6,.09,5.9,tin,0,-.07).box(-2.75,2.82,0,.9,.10,5.4,[.60,.58,.54]).box(-2.42,.98,1.5,.05,1.95,.95,[.34,.22,.16]).box(-2.42,.12,0,.08,.55,5.42,[.42,.36,.32]);for(let i=0;i<=6;i++)k.box(-3.16,3.32,-2.6+i*.866,.04,.95,.04,grey);k.box(-3.16,3.8,0,.05,.05,5.3,grey);for(const z of [-2.55,2.55])k.box(-3.12,1.4,z,.08,2.8,.08,grey);for(const [z,c] of [[-1.7,[.70,.20,.22]],[-.7,[.86,.80,.66]],[.4,[.20,.40,.56]]] as [number,RGB][])k.box(-3.22,3.34,z,.03,.85,.72,c);return k.box(1.3,6.05,-1.4,1.1,1.0,1.1,dark);};
 const make={
  wall:()=>kit().box(0,.85,0,.20,2.3,PANEL-.28,[1,1,1]).box(0,2.03,0,.30,.10,PANEL-.2,[.80,.78,.74]).box(0,.95,-PANEL/2,.34,2.5,.34,[.86,.84,.80]).box(0,-.05,0,.26,.7,PANEL-.2,[.56,.50,.44]),
  home,floors,
  lamp:()=>kit().tube(0,3.5,0,7.4,.17,.10,grey,7).box(0,.25,0,.36,.6,.36,[.5,.5,.48]).box(-.85,7.28,0,1.8,.07,.07,grey,0,-.10).box(-1.8,7.36,0,.75,.10,.26,grey),
  car:()=>wheels(kit().box(0,.72,0,1.62,.58,3.8,[1,1,1]).box(0,1.20,.25,1.42,.44,2.0,glass).box(0,1.45,.30,1.40,.10,1.75,[1,1,1]).box(0,.46,0,1.64,.14,3.9,dark).box(0,.78,-1.9,1.3,.14,.05,[.86,.86,.82]).box(0,.80,1.9,1.3,.12,.05,[.55,.06,.05]),[[-.72,-1.18],[.72,-1.18],[-.72,1.18],[.72,1.18]],.58),
  auto:()=>wheels(kit().box(0,.62,.25,1.28,.52,1.7,[.10,.36,.20]).box(0,1.62,.2,1.30,.07,1.95,[.95,.78,.12]).box(0,1.2,1.12,1.26,.8,.06,[.95,.78,.12]).box(0,.70,-.95,.86,.62,.6,[.95,.78,.12]).box(0,1.28,-.76,1.1,.62,.03,glass,.18),[[-.55,.75],[.55,.75],[0,-1.12]],.46),
 };
 const ready=(name:string,k:ReturnType<typeof kit>,m:Material)=>{const x=k.mesh(name,scene);x.material=m;x.parent=root;x.setEnabled(false);x.alwaysSelectAsActiveMesh=true;return x;};
 const body=Object.fromEntries(Object.entries(make).map(([k,f])=>[k,ready('city '+k,f(),k==='home'||k==='floors'?mats.home:mats.solid)])) as Record<keyof typeof make,Mesh>;
 // What lights up after dark: lamp heads and windows, dark by day.
 const lit={lamp:ready('street lamp',kit().box(-1.8,7.29,0,.62,.05,.20,[1,1,1]),mats.light),home:ready('home window',kit().box(-2.33,1.55,1.1,.04,.8,1.0,[1,1,1]),mats.light),floors:ready('upper windows',kit().box(-2.43,1.5,-1.2,.04,.8,1.1,[.9,.9,.9]).box(-2.43,4.2,1.3,.04,.95,1.0,[1,1,1]),mats.light)};
 const all=[...Object.values(body),...Object.values(lit)],back=Math.max(low?240:400,TAIL+(low?120:260)),ahead=low?600:1300,R=low?520:950,tiles=new Map<string,(Place&{y:number})[]>();let last=NaN,grid='',pending:[number,number][]=[];
 const show=(m:Mesh,list:Spot[])=>{m.setEnabled(list.length>0);if(list.length)fill(m,list);};
 const town=(x:number,z:number)=>{const p=land.nearest(x,z);return {p,v:land.wet(p,x,z)?0:land.town(x,z,p)};};
 // The edge is worked out one piece of 120 m at a time and kept, so that no single frame does much.
 type Piece=Record<Edge['kind'],Spot[]>;const pieces=new Map<number,Piece>();let wanted:number[]=[];
 function piece(n:number){const lists:Piece={wall:[],home:[],floors:[]};
  for(const i of edgesBetween(n*120,n*120+120)){const p=poseAtMeters(i.m),x=p.x+Math.cos(p.heading)*i.side,z=p.z-Math.sin(p.heading)*i.side;if(town(x,z).v<TOWN)continue;const y=land.height(x,z);if(i.kind!=='wall'&&Math.abs(land.height(x+3,z)-y)+Math.abs(land.height(x,z+3)-y)>1.1)continue;
   lists[i.kind].push({x,y,z,s:1,d:i.size?.[0],w:i.size?.[1],tall:i.size?.[2],a:p.heading+i.turn,r:i.tint[0],g:i.tint[1],b:i.tint[2]});}
  return lists;}
 const near=(list:Spot[],o:{x:number;y:number;z:number})=>list.map(s=>({...s,x:s.x-o.x,y:s.y-o.y,z:s.z-o.z}));
 function edges(at:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
  const o=poseAtMeters(at*120),lists=(k:Edge['kind'])=>near([...pieces.values()].flatMap(p=>p[k]),o);
  show(body.wall,lists('wall'));place(body.wall,o.x,o.z,o.y);
  // Not every home has its lights on.
  for(const k of ['home','floors'] as const){const all=lists(k);show(body[k],all);place(body[k],o.x,o.z,o.y);show(lit[k],all.filter(s=>s.a*1e4%10<6).map(s=>({...s,r:.42,g:.42,b:.42})));place(lit[k],o.x,o.z,o.y);}
 }
 function tile(i:number,j:number){return onStreets(i,j).map(s=>({...s,y:0})).filter(s=>{const {p,v}=town(s.x,s.z);if(v<TOWN||p.d<200&&(outside(p.side,p.m)<SERVICE+9||inYard(p.m,outside(p.side,p.m),8))||onRoad(s.x,s.z,8)||onTerminus(p.m,p.side,40)&&p.d<200||p.d<200&&underOverpass(p.m,outside(p.side,p.m),s.kind==='lamp'?1:3))return false;const h=s.y=land.height(s.x,s.z);return Math.abs(land.height(s.x+5,s.z)-h)+Math.abs(land.height(s.x,s.z+5)-h)<.6;});}
 function streets(x:number,z:number,y:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
  const lists:Record<Place['kind'],Spot[]>={lamp:[],car:[],auto:[]};for(const t of tiles.values())for(const s of t)if(s.kind==='lamp'||Math.hypot(s.x-x,s.z-z)<(low?300:700))lists[s.kind].push({x:s.x-x,y:s.y-y,z:s.z-z,s:1,a:s.a,r:s.tint[0],g:s.tint[1],b:s.tint[2]});
  for(const k of ['lamp','car','auto'] as const){show(body[k],lists[k]);place(body[k],x,z,y);}show(lit.lamp,lists.lamp);place(lit.lamp,x,z,y);
 }
 const from=chosen?-1e4:metersAtKm(100),shadow=low?[body.home,body.floors]:[body.wall,body.home,body.floors,body.car,body.auto,body.lamp];
 return {shadow,lamps:lit.lamp,meshes:all,/** 0 by day to 1 at night. */light(on:number){mats.light.emissiveColor=new Color3(1.9*on,1.36*on,.76*on);},
  update(x:number,z:number,y:number,meters:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
   if(meters<from-3000){if(!Number.isNaN(last)){last=NaN;grid='';tiles.clear();pieces.clear();wanted=[];pending=[];all.forEach(m=>m.setEnabled(false));}return 0;}
   const at=Math.round(meters/120);if(at!==last){last=at;const a=at-Math.ceil(back/120),b=at+Math.ceil(ahead/120);wanted=[];for(let n=a;n<b;n++)if(!pieces.has(n))wanted.push(n);wanted.sort((p,q)=>Math.abs(p-at)-Math.abs(q-at));for(const n of pieces.keys())if(n<a||n>=b)pieces.delete(n);if(!wanted.length)edges(at,place);}
   if(wanted.length){const n=wanted.shift()!;pieces.set(n,piece(n));if(!wanted.length)edges(last,place);}
   const ci=Math.floor(x/TILE[0]),cj=Math.floor(z/TILE[1]),id=ci+','+cj;
   if(id!==grid){grid=id;const n=Math.ceil(R/TILE[0]);pending=[];for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)if(Math.hypot(i*TILE[0],j*TILE[1])<R&&!tiles.has((ci+i)+','+(cj+j)))pending.push([ci+i,cj+j]);for(const k of tiles.keys()){const [i,j]=k.split(',').map(Number);if(Math.hypot((i-ci)*TILE[0],(j-cj)*TILE[1])>R+TILE[1])tiles.delete(k);}if(!pending.length)streets(x,z,y,place);}
   if(pending.length){for(let k=0;k<3&&pending.length;k++){const [i,j]=pending.shift()!;tiles.set(i+','+j,tile(i,j));}if(!pending.length)streets(x,z,y,place);}
   return pending.length+wanted.length;
  }};
}
