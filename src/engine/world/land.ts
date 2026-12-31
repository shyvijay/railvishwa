import {poseAtMeters,line,geoSegments,metersAtKm,kmAtMeters} from '../railway/geography';
import {route} from '../railway/route';
import {STATION_HALF,outside} from './corridor';
import {tunnelAt,bridgeAt,gapAt,coverAt} from '../railway/structures';
import {clamp,mix,smooth,fbm,noise} from './noise';
// Heights for the whole route. Bhor Ghat comes from the packed relief; elsewhere the ground
// follows the line's elevation and gains generated hills with distance.
const N=1024,CELL=24,HALF=N*CELL/2,CX=-3500,CZ=-11500;
export function unpackHeights(delta:Int16Array){const h=new Float32Array(delta.length);for(let j=0;j<N;j++){let v=0;for(let i=0;i<N;i++){v+=delta[j*N+i];h[j*N+i]=v/10;}}return h;}
export async function loadHeights():Promise<Float32Array|undefined>{
 try{const r=await fetch('/world/ghats.bin');if(!r.ok||!r.body)return undefined;
  return unpackHeights(new Int16Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
 }catch{return undefined;}
}
/** Track laid past each terminus. */
export const OVERRUN=600;
export {SECOND_TRACK,STATION_HALF} from './corridor';
export const stationMeters=route.points.map(p=>({name:p.name,m:metersAtKm(p.km)}));
/** Streets fill every fifth and sixth plot of 32 m, which places.ts leaves empty; look.ts paints them. Distance to the nearest centre line. */
export function street(x:number,z:number){const d=(v:number,p:number)=>Math.abs((((v-16+p/2)%p)+p)%p-p/2);return Math.min(d(x,160),d(z,192));}
const towns=[[0,1,9000],[34,.45,1800],[48,.35,900],[61.2,.5,420],[64,.55,1700],[69,.3,600],[92,.5,1500],[119,.6,2600],[138,.9,5000],[158,.95,8000],[170,1,8000],[183,1,8000],[192,1,8000]].map(([km,size,reach])=>({m:metersAtKm(km),size,reach}));
export type Near={d:number;side:number;m:number;y:number};
const FAR:Near={d:Infinity,side:0,m:0,y:0};
export function createLand(ghats?:Float32Array){
 const cell=200,key=(i:number,j:number)=>i*100003+j,index=new Map<number,number[]>();
 for(let i=0;i<line.count;i+=2){const k=key(Math.floor(line.x[i]/cell),Math.floor(line.z[i]/cell)),b=index.get(k);if(b)b.push(i);else index.set(k,[i]);}
 for(const [end,dir] of [[0,-1],[line.count-1,1]])for(let d=20;d<=OVERRUN;d+=20){const p=poseAtMeters(end*line.step+dir*d),k=key(Math.floor(p.x/cell),Math.floor(p.z/cell)),b=index.get(k);if(!b)index.set(k,[end]);else if(!b.includes(end))b.push(end);}
 /** Nearest point on the line, or infinity beyond about 200 m. `side` is positive to the right. */
 function nearest(x:number,z:number):Near{
  const ci=Math.floor(x/cell),cj=Math.floor(z/cell);let best=1e12,at=-1;
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const list=index.get(key(ci+a,cj+b));if(list)for(const i of list){const d=(line.x[i]-x)**2+(line.z[i]-z)**2;if(d<best){best=d;at=i;}}}
  if(at<0)return FAR;
  let result=FAR;for(const i of [Math.max(0,at-2),Math.min(line.count-3,at)]){
   const vx=line.x[i+2]-line.x[i],vz=line.z[i+2]-line.z[i],len=vx*vx+vz*vz,t=clamp(((x-line.x[i])*vx+(z-line.z[i])*vz)/len,i===0?-OVERRUN/20:0,i>=line.count-4?OVERRUN/20:1),px=line.x[i]+vx*t,pz=line.z[i]+vz*t,d=Math.hypot(x-px,z-pz);
   if(d<result.d)result={d,side:Math.sign((x-px)*vz-(z-pz)*vx)*d,m:(i+2*t)*line.step,y:mix(line.y[i],line.y[i+2],t)};
  }
  return result;
 }
 // Coarse fields, one kilometre apart: ground trend and distance to the line.
 const G=1000,pad=16,all=geoSegments.flatMap(s=>s.points),x0=Math.floor(Math.min(...all.map(p=>p.x))/G)-pad,z0=Math.floor(Math.min(...all.map(p=>p.z))/G)-pad;
 const W=Math.ceil(Math.max(...all.map(p=>p.x))/G)+pad-x0+1,H=Math.ceil(Math.max(...all.map(p=>p.z))/G)+pad-z0+1,trend=new Float32Array(W*H),away=new Float32Array(W*H);
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){let sum=0,weight=0,min=1e12;for(let k=0;k<line.count;k+=50){const d=((x0+i)*G-line.x[k])**2+((z0+j)*G-line.z[k])**2,w=1/(d+2e5);sum+=w*w*line.y[k];weight+=w*w;if(d<min)min=d;}trend[j*W+i]=sum/weight;away[j*W+i]=Math.sqrt(min);}
 function field(f:Float32Array,x:number,z:number){const u=clamp(x/G-x0,0,W-1.001),v=clamp(z/G-z0,0,H-1.001),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*W+i;return mix(mix(f[k],f[k+1],a),mix(f[k+W],f[k+W+1],a),b);}
 const bw=(t:number)=>[(1-t)**3/6,(3*t**3-6*t*t+4)/6,(-3*t**3+3*t*t+3*t+1)/6,t**3/6];
 function relief(x:number,z:number){const u=(x-CX+HALF)/CELL-.5,v=(CZ-z+HALF)/CELL-.5,i=Math.floor(u),j=Math.floor(v),a=bw(u-i),b=bw(v-j);let s=0;for(let m=0;m<4;m++){const J=clamp(j+m-1,0,N-1)*N;for(let q=0;q<4;q++)s+=a[q]*b[m]*ghats![J+clamp(i+q-1,0,N-1)];}return s;}
 function generated(x:number,z:number){
  const base=field(trend,x,z),d=field(away,x,z),wx=x+900*fbm(x/3100,z/3100,3,11),wz=z+900*fbm(x/3100,z/3100,3,17);
  const ridge=1-Math.abs(fbm(wx/3600,wz/3600,4,23))*2.1,high=smooth(300,2600,d)*smooth(.35,1,ridge)*(150+260*smooth(-.2,.5,noise(x/9000,z/9000,31)));
  return base+high+(7*fbm(wx/700,wz/700,3,37)+1.4*fbm(x/90,z/90,2,41))*smooth(20,260,d);
 }
 /** `coarse` is the spacing of the mesh that will carry the point: wider meshes need a wider level strip. */
 function height(x:number,z:number,coarse=4){
  let h:number;const edge=ghats?Math.min(HALF-Math.abs(x-CX),HALF-Math.abs(z-CZ)):0,w=smooth(200,2600,edge);
  if(w<=0)h=generated(x,z);else{h=relief(x,z)+2.2*fbm(x/70,z/70,3,43);if(w<1)h=mix(generated(x,z),h,w);}
  const p=nearest(x,z);if(p.d<190){
   // Rail formation: level bed, earth slopes for banks and cuttings, then natural ground.
   const wide=1-smooth(STATION_HALF,STATION_HALF+60,Math.min(...stationMeters.map(s=>Math.abs(s.m-p.m)))),bed=p.y-.55,e=Math.max(0,outside(p.side,p.m)-3.05-wide*11-Math.min(coarse,70)*1.45);
   const natural=h;h=mix(h,bed,1-smooth(0,95,e));h=clamp(h,bed-e*.62,bed+e*.75);
   const spread=Math.max(0,e-9)*1.3,t=tunnelAt(p.m,spread),b=bridgeAt(p.m);
   if(t)h=mix(h,Math.max(natural,bed+12+Math.min(26,Math.max(0,Math.min(p.m-t.from,t.to-p.m)-8)*.45)-Math.max(0,e-6)*.42),coverAt(t,p.m,coarse,spread)); // the hill closes over the line
   if(b){const g=gapAt(b,p.m),floor=bed-b.depth*g+(b.water?0:Math.max(0,e-20)*.10);h=mix(h,Math.min(natural,floor),smooth(0,.6,g)*(1-(b.water?smooth(95,170,e):0)));}
  }
  return h;
 }
 /** Places where nothing grows or stands: bridges, and creeks below them. */
 const wet=(p:Near)=>p.d<190&&!!bridgeAt(p.m,4)&&(p.d<20||!!bridgeAt(p.m,4)!.water);
 /** 0 to 1: how built-up a place is. */
 function town(x:number,z:number,p:Near){
  const d=Number.isFinite(p.d)?p.d:field(away,x,z);if(d>2600)return 0;let m=p.m;
  if(!Number.isFinite(p.d)){let best=1e12;for(let k=0;k<line.count;k+=40){const q=(line.x[k]-x)**2+(line.z[k]-z)**2;if(q<best){best=q;m=k*line.step;}}}
  let v=0;for(const t of towns)v=Math.max(v,t.size*(1-smooth(t.reach*.45,t.reach,Math.abs(t.m-m))));
  return v*(1-smooth(200+1500*v,700+1900*v,d))*smooth(-.55,-.1,noise(x/420,z/420,51));
 }
 const forest=(x:number,z:number,h:number)=>smooth(-.16,.3,fbm(x/640,z/640,3,61)+(ghats&&Math.abs(x-CX)<HALF&&Math.abs(z-CZ)<HALF?.2:-.12)-smooth(420,700,h)*.12);
 return {wet,height,nearest,town,forest,hasRelief:!!ghats};
}
export type Land=ReturnType<typeof createLand>;
export {kmAtMeters};
