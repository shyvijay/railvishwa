import {Constants,NullEngine,RawTexture2DArray,Texture,type Scene} from '@babylonjs/core';
import {fbm,smooth} from './noise';
import type {Air} from './look';
// Falling water from real footage: 32 frames of a foaming cascade, then 32 of a free-falling stream, each a second long and
// without a seam in any direction. They come from scripts/water/make_loops.py. Frames instead of a playing video follow the
// page's own clock, so an exported film shows every one of them in step.
export const FRAMES=32,SIZE=320,ACROSS=8;
/** Cuts the sheet into its frames. */
export function unpackSheet(rgba:Uint8ClampedArray){const out=new Uint8Array(SIZE*SIZE*FRAMES*2),row=SIZE*ACROSS;for(let k=0;k<FRAMES*2;k++)for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++)out[(k*SIZE+y)*SIZE+x]=rgba[((Math.floor(k/ACROSS)*SIZE+y)*row+k%ACROSS*SIZE+x)*4];return out;}
const layers=(scene:Scene,data:Uint8Array,w:number,h:number,n:number)=>{const t=new RawTexture2DArray(data,w,h,n,Constants.TEXTUREFORMAT_R,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);t.wrapU=t.wrapV=Constants.TEXTURE_WRAP_ADDRESSMODE;t.anisotropicFilteringLevel=8;return t;};
/** Long soft streaks, until the footage has arrived or if it does not. */
export function streaks(W=64,H=128){const d=new Uint8Array(W*H*2);for(let j=0;j<H;j++)for(let i=0;i<W;i++){const u=i/W*Math.PI*2,v=j/H*Math.PI*2,a=fbm(Math.cos(u)*3.4+9,Math.sin(u)*3.4+Math.cos(v)*.45,3,1613)+.5*fbm(Math.cos(u)*9+Math.cos(v)*1.2,Math.sin(u)*9+Math.sin(v)*1.2,2,1617);d[j*W+i]=d[W*H+j*W+i]=255*smooth(-.55,.6,a);}return d;}
/** Returns a function that fetches the footage, once, when the first fall is built. */
export function createTorrent(scene:Scene,air:Air){
 if(scene.getEngine() instanceof NullEngine)return async()=>{}; // tests draw nothing
 air.torrent=layers(scene,streaks(),64,128,2);let asked=false;
 return async()=>{if(asked)return;asked=true;
  try{const r=await fetch('/world/water.webp');if(!r.ok)return;const image=await createImageBitmap(await r.blob()),c=document.createElement('canvas');c.width=c.height=SIZE*ACROSS;const g=c.getContext('2d',{willReadFrequently:true})!;g.drawImage(image,0,0);image.close();
   const data=unpackSheet(g.getImageData(0,0,c.width,c.height).data);if(scene.isDisposed)return;const old=air.torrent;air.torrent=layers(scene,data,SIZE,SIZE,FRAMES*2);old?.dispose();}catch{/* the streaks stay */}};
}
