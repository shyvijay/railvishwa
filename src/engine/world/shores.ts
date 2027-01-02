import {Mesh,VertexData,type Material,type Scene,type TransformNode} from '@babylonjs/core';
import {poseAtMeters} from '../railway/geography';
import {bridges,surfaceOf} from '../railway/structures';
import {clamp,mix,smooth} from './noise';
import {torrent} from './gorge';
// Rivers, lakes and creeks with their mapped shorelines, from scripts/geo-processing/build_scenic.py. Each tile of
// 768 m holds the distance to the shore at 32 by 32 points, and the height of the water at 5 by 5.
const STEP=24,Q=32,SIZE=STEP*Q,N=5,NODE=192;
/** As far as the distance to a shore is known, in metres. */
export const KNOWN=60;
/** `tiles` are pairs of tile numbers; the bytes hold all distances, then all heights in decimetres. */
export function unpackShores(raw:Uint8Array,tiles:number[]){
 const count=tiles.length/2,sd=new Int8Array(raw.buffer,raw.byteOffset,count*Q*Q),view=new DataView(raw.buffer,raw.byteOffset+count*Q*Q),level=new Float32Array(count*N*N),slot=new Map<number,number>(),key=(i:number,j:number)=>i*65536+j;
 for(let k=0;k<level.length;k++)level[k]=view.getInt16(k*2,true)/10;for(let k=0;k<count;k++)slot.set(key(tiles[k*2],tiles[k*2+1]),k);
 // Below a bridge the water lies where the bridge expects it, and further off it eases to the height of the map.
 const fix=new Float32Array(level.length),weight=new Float32Array(level.length);
 for(const b of bridges){if(!b.water||b.known)continue;const p=poseAtMeters((b.from+b.to)/2),want=p.y-surfaceOf(b),have=height(p.x,p.z);if(have===undefined)continue;
  for(let i=Math.floor((p.x-1700)/SIZE);i<=(p.x+1700)/SIZE;i++)for(let j=Math.floor((p.z-1700)/SIZE);j<=(p.z+1700)/SIZE;j++){const k=slot.get(key(i,j));if(k===undefined)continue;
   for(let v=0;v<N;v++)for(let u=0;u<N;u++){const w=1-smooth(350,1700,Math.hypot(i*SIZE+u*NODE-p.x,j*SIZE+v*NODE-p.z)),n=k*N*N+v*N+u;fix[n]+=w*(want-level[n]);weight[n]+=w;}}}
 for(let k=0;k<level.length;k++)if(weight[k])level[k]+=fix[k]/Math.max(1,weight[k]);
 function height(x:number,z:number):number|undefined{const i=Math.floor(x/SIZE),j=Math.floor(z/SIZE),k=slot.get(key(i,j));if(k===undefined)return undefined;const u=(x-i*SIZE)/NODE,v=(z-j*SIZE)/NODE,a=Math.min(N-2,Math.floor(u)),b=Math.min(N-2,Math.floor(v)),o=k*N*N+b*N+a;return mix(mix(level[o],level[o+1],u-a),mix(level[o+N],level[o+N+1],u-a),v-b);}
 function point(i:number,j:number){const k=slot.get(key(i>>5,j>>5));return k===undefined?-KNOWN:sd[k*Q*Q+(j&31)*Q+(i&31)];}
 return {tiles,/** Metres from the shore: positive in the water, -60 wherever no water is near. */inside(x:number,z:number){if(torrent(x,z))return -KNOWN;const u=x/STEP,v=z/STEP,i=Math.floor(u),j=Math.floor(v);if(!slot.has(key(i>>5,j>>5)))return -KNOWN;return mix(mix(point(i,j),point(i+1,j),u-i),mix(point(i,j+1),point(i+1,j+1),u-i),v-j);},
  /** Height of the water surface. */height,
  /** The ground beside and below the water. `free` is 0 where the railway's own bank must stay. */
  bed(h:number,x:number,z:number,s:number,free:number){const top=height(x,z);if(top===undefined)return h;
   if(s>0)return mix(h,Math.min(h,top-.3-Math.min(3.4,s*.14)),free);
   const near=1-smooth(KNOWN-26,KNOWN-3,-s),shore=clamp(h,top+Math.min(1.1,.05-s*.05),top+.5-s*.62);return mix(h,shore,near*free);}};
}
export type Shores=ReturnType<typeof unpackShores>;
/** Surfaces for the tiles near the train, in squares of 48 m wherever there is water or a shore. */
export function createShores(scene:Scene,root:TransformNode,shores:Shores|undefined,material:Material,low:boolean){
 const live=new Map<number,Mesh|null>(),reach=low?2300:3300;let last='';
 function build(k:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){
  const x0=shores!.tiles[k*2]*SIZE,z0=shores!.tiles[k*2+1]*SIZE,C=48,n=SIZE/C,cx=x0+SIZE/2,cz=z0+SIZE/2,pos:number[]=[],nor:number[]=[],uv:number[]=[],idx:number[]=[],ids=new Map<number,number>();
  const at=(i:number,j:number)=>{const key=j*(n+1)+i;let v=ids.get(key);if(v===undefined){v=pos.length/3;ids.set(key,v);const x=x0+Math.min(i*C,SIZE-.01),z=z0+Math.min(j*C,SIZE-.01);pos.push(x0+i*C-cx,shores!.height(x,z)!,z0+j*C-cz);nor.push(0,1,0);uv.push(i,j);}return v;};
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){let wet=false;for(let b=0;b<3&&!wet;b++)for(let a=0;a<3&&!wet;a++)wet=shores!.inside(x0+(i+a/2)*C,z0+(j+b/2)*C)>-8;if(!wet)continue;const a=at(i,j),b=at(i+1,j),c=at(i+1,j+1),d=at(i,j+1);idx.push(a,b,c,a,c,d);}
  if(!idx.length)return null;const d=new VertexData(),m=new Mesh('river',scene);d.positions=pos;d.normals=nor;d.uvs=uv;d.indices=idx;d.applyToMesh(m);m.parent=root;m.material=material;m.isPickable=false;m.receiveShadows=true;place(m,cx,cz);return m;
 }
 return {live,update(x:number,z:number,place:(m:TransformNode,x:number,z:number,y?:number)=>void){if(!shores)return;const id=`${Math.floor(x/200)},${Math.floor(z/200)}`;if(id===last)return;last=id;
  for(let k=0;k<shores.tiles.length/2;k++){const d=Math.hypot((shores.tiles[k*2]+.5)*SIZE-x,(shores.tiles[k*2+1]+.5)*SIZE-z),have=live.has(k);if(d<reach&&!have)live.set(k,build(k,place));else if(d>reach+500&&have){live.get(k)?.dispose();live.delete(k);}}}};
}
