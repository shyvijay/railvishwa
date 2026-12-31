import type {LineFile} from '../railway/active';
import {smooth} from './noise';
// Measured heights beside a mapped line: tiles of 32 by 32 points, 48 m apart near the track and 192 m further out.
const Q=32,MASK=31;
type Grid={step:number;x0:number;z0:number;w:number;h:number;slot:Int32Array;data:Int16Array};
export type Relief={/** Height in metres, or nothing where no tile reaches. `away` is the distance from the line. */height:(x:number,z:number,away:number)=>number|undefined};
export function unpackRelief(raw:Uint8Array,grids:LineFile['grids']):Relief{
 // The file holds all low bytes, then all high bytes, of the differences between neighbours.
 const n=raw.length/2,all=new Int16Array(n);for(let i=0;i<n;i++)all[i]=raw[i]|raw[i+n]<<8;
 let at=0;const made=grids.map(({step,tiles}):Grid=>{
  let x0=1e9,z0=1e9,x1=-1e9,z1=-1e9;for(let k=0;k<tiles.length;k+=2){x0=Math.min(x0,tiles[k]);x1=Math.max(x1,tiles[k]);z0=Math.min(z0,tiles[k+1]);z1=Math.max(z1,tiles[k+1]);}
  const w=x1-x0+1,h=z1-z0+1,slot=new Int32Array(w*h).fill(-1),count=tiles.length/2,data=all.subarray(at,at+=count*Q*Q);
  for(let k=0;k<count;k++){slot[(tiles[k*2+1]-z0)*w+tiles[k*2]-x0]=k;const o=k*Q*Q;for(let j=0;j<Q;j++){if(j)data[o+j*Q]+=data[o+(j-1)*Q];for(let i=1;i<Q;i++)data[o+j*Q+i]+=data[o+j*Q+i-1];}}
  return {step,x0,z0,w,h,slot,data};
 });
 const [fine,wide]=made,bw=new Float64Array(8);
 function read(g:Grid,x:number,z:number):number|undefined{
  const u=x/g.step,v=z/g.step,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
  for(const [t,o] of [[a,0],[b,4]] as const){bw[o]=(1-t)**3/6;bw[o+1]=(3*t**3-6*t*t+4)/6;bw[o+2]=(-3*t**3+3*t*t+3*t+1)/6;bw[o+3]=t**3/6;}
  let s=0;for(let q=0;q<4;q++){const J=j+q-1,tj=(J>>5)-g.z0;if(tj<0||tj>=g.h)return undefined;for(let p=0;p<4;p++){const I=i+p-1,ti=(I>>5)-g.x0;if(ti<0||ti>=g.w)return undefined;const k=g.slot[tj*g.w+ti];if(k<0)return undefined;s+=bw[p]*bw[4+q]*g.data[k*Q*Q+(J&MASK)*Q+(I&MASK)];}}
  return s;
 }
 return {height(x,z,away){
  const near=away<2100?read(fine,x,z):undefined,k=near===undefined?0:1-smooth(1300,2000,away);if(k>=1)return near;
  const far=read(wide,x,z);return far===undefined?near:near===undefined?far:far+(near-far)*k;
 }};
}
