// Deterministic algorithmic building blocks; no external assets or services.
export const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const smoothstep=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
function hash(x:number,y:number,z:number,seed=0){
 let n=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1274126177)^seed;
 n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;
}
export function noise3(x:number,y:number,z:number,seed=0){
 const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),u=smoothstep(0,1,x-i),v=smoothstep(0,1,y-j),w=smoothstep(0,1,z-k);
 const a=mix(mix(hash(i,j,k,seed),hash(i+1,j,k,seed),u),mix(hash(i,j+1,k,seed),hash(i+1,j+1,k,seed),u),v);
 const b=mix(mix(hash(i,j,k+1,seed),hash(i+1,j,k+1,seed),u),mix(hash(i,j+1,k+1,seed),hash(i+1,j+1,k+1,seed),u),v);
 return mix(a,b,w);
}
export function fbm(x:number,y:number,z:number,octaves=4){
 let f=1,a=.55,result=0,weight=0;for(let i=0;i<octaves;i++){result+=noise3(x*f,y*f,z*f,729+i*113)*a;weight+=a;f*=2.05;a*=.5;}return result/weight;
}
export function warpDomain(x:number,z:number):[number,number]{
 return [x+(fbm(x*.004,1,z*.004)-.5)*57,z+(fbm(x*.004+8.2,4.1,z*.004+5.7)-.5)*57];
}
export type Biome='forest'|'meadow'|'scrub'|'rock';
const biomes:Biome[]=['forest','meadow','scrub','rock'];
// Forest and exposed rock may not share an edge. Meadow and scrub act as transitions.
const allowed=(a:Biome,b:Biome)=>!((a==='forest'&&b==='rock')||(a==='rock'&&b==='forest'));
export function biomeWave(width:number,height:number,seed:number):Biome[]{
 const w=Math.max(1,Math.floor(width)),h=Math.max(1,Math.floor(height));
 const options:Biome[][]=Array.from({length:w*h},(_,i)=>{const x=i%w,y=Math.floor(i/w);return x===0||x===w-1||y===0||y===h-1?['meadow']:biomes.slice();});
 const neighbors=(i:number)=>{const x=i%w,y=Math.floor(i/w);return [x>0?i-1:-1,x<w-1?i+1:-1,y>0?i-w:-1,y<h-1?i+w:-1].filter(j=>j>=0);};
 const propagate=(queue:number[])=>{while(queue.length){const i=queue.pop()!;for(const j of neighbors(i)){const next=options[j].filter(b=>options[i].some(a=>allowed(a,b)));if(next.length!==options[j].length){options[j]=next;queue.push(j);}}}};
 propagate(options.map((_,i)=>i));
 let step=0;
 while(options.some(o=>o.length>1)){
  let min=Infinity,chosen=-1,rank=Infinity;
  for(let i=0;i<options.length;i++){const n=options[i].length,r=hash(i,step,seed);if(n>1&&(n<min||(n===min&&r<rank))){min=n;chosen=i;rank=r;}}
  const weights:Record<Biome,number>={forest:4,meadow:2,scrub:2,rock:1};let value=hash(chosen,step++,seed+932)*options[chosen].reduce((a,b)=>a+weights[b],0);
  let selected=options[chosen][0];for(const b of options[chosen]){value-=weights[b];if(value<=0){selected=b;break;}}
  options[chosen]=[selected];propagate([chosen]);
 }
 return options.map(o=>o[0]??'meadow');
}
/** A slope/elevation mask for future alpine routes; disabled entirely for Deccan Queen. */
export function snowMask(elevation:number,normalY:number,snowline:number,alpine:boolean){
 return alpine?smoothstep(snowline,snowline+250,elevation)*smoothstep(.45,.85,normalY):0;
}
export function flowDirection(u:number,v:number):[number,number]{
 const dx=Math.sin(v*Math.PI*2)*.20+Math.sin(u*Math.PI*2)*.10;
 const length=Math.hypot(dx,1);return [dx/length,1/length];
}
/** Dual-phase flow advection without a discontinuity on periodic phase reset. */
export function flowSample(u:number,v:number,time:number){
 const [dx,dy]=flowDirection(u,v);
 const phase=((time*.22)%1+1)%1,second=(phase+.5)%1;
 const sample=(p:number)=>.5+.5*Math.sin((u-dx*p*.18)*Math.PI*8+Math.sin((v-dy*p*.38)*Math.PI*8)*2.4);
 const blend=Math.abs(phase*2-1);
 return sample(phase)*(1-blend)+sample(second)*blend;
}
