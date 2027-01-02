import {Mesh,type Material,type Scene,type TransformNode} from '@babylonjs/core';
import {poseAtMeters} from '../railway/geography';
import {region} from '../railway/active';
import {tunnels} from '../railway/structures';
import {BORE,bore} from './works';
import {kit,type Kit,type RGB} from './kit';
import {random,smooth} from './noise';
// Winter on the line to Srinagar: snow on the Pir Panjal and in the valley, ice on rocks and tunnel mouths.
// A picture of the season, drawn by height above the sea. It is not a weather report.
/** Metres above the sea where snow begins to lie, and where it covers the ground. */
export const SNOW:[number,number]=region==='kashmir'?[1000,1520]:[1e6,1e6+1];
/** 0 to 1: how much snow lies at a height. */
export const snowAt=(y:number)=>smooth(SNOW[0],SNOW[1],y);
const ICE:RGB=[.72,.84,.93];
/** One icicle that hangs from a point. */
export function icicle(k:Kit,x:number,y:number,z:number,long:number,thick:number){k.tube(x,y-long/2,z,long,.01,thick,ICE,6);}
/** Icicles along the arch and the coping of one tunnel mouth, in the track's own frame there: right, up, and out of the tunnel. */
export function iceAtMouth(m:number,out:1|-1,much:number){
 const k=kit(),r=random(Math.round(m),3,1721);let n=0;
 const ring=bore(.05,26).slice(5,-5);for(const [s,y] of ring)for(let j=0;j<2;j++){if(r()>much)continue;n++;icicle(k,s+(r()-.5)*.4,y+.05,out*(.75+r()*.12),(.25+r()**2*1.25)*Math.min(1,(y-3.6)/2.5),.06+r()*.07);}
 for(let x=-11.6;x<11.6;x+=.34){if(r()>much)continue;n++;icicle(k,BORE.middle+x,10.02,out*(.92+r()*.1),.2+r()**2*1.5,.07+r()*.08);}
 return n?k:undefined;
}
export function createWinter(scene:Scene,root:TransformNode,ice:Material,low:boolean){
 const live=new Map<string,Mesh|null>(),reach=low?500:1100;
 return {live,update(meters:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
  if(region!=='kashmir')return 0;let busy=0;
  for(const t of tunnels)for(const [m,out] of [[t.from,-1],[t.to,1]] as const){const id=m+'',d=Math.abs(m-meters),have=live.get(id);
   if(d<reach&&have===undefined){if(busy++)continue;const p=poseAtMeters(m),much=snowAt(p.y+120);if(much<.05){live.set(id,null);continue;}
    const k=iceAtMouth(m,out,much*.9);if(!k){live.set(id,null);continue;}const mesh=k.mesh('icicles',scene);mesh.material=ice;mesh.parent=root;mesh.rotation.y=p.heading;place(mesh,p.x,p.z,p.y);live.set(id,mesh);}
   else if(d>reach+300&&have!==undefined){have?.dispose();live.delete(id);}}
  return busy;
 }};
}
