import {totalGeometryM,poseAtMeters,line,geoSegments,metersAtKm,kmAtMeters,unproject} from '../railway/geography';
import {chosen,region,lineId} from '../railway/active';
import {stationMeters,stationGap} from './stations';
import {unpackRelief,type Relief} from './relief';
import {STATION_HALF,outside} from './corridor';
import {tunnelAt,bridgeAt,gapAt,coverAt} from '../railway/structures';
import {clamp,mix,smooth,fbm,noise} from './noise';
import {villages,street} from './roads';
import {core,yardAt} from './yard';
import {scenic} from '../railway/scenic';
import {gorge,narrowed} from './gorge';
import {unpackShores,KNOWN,type Shores} from './shores';
// Heights for the whole route. Bhor Ghat comes from the packed relief; elsewhere the ground
// follows the line's elevation and gains generated hills with distance.
const N=1024,CELL=24,HALF=N*CELL/2,CX=-3500,CZ=-11500;
export function unpackHeights(delta:Int16Array){const h=new Float32Array(delta.length);for(let j=0;j<N;j++){let v=0;for(let i=0;i<N;i++){v+=delta[j*N+i];h[j*N+i]=v/10;}}return h;}
export type Heights=Float32Array|Relief;
export async function loadHeights():Promise<Heights|undefined>{
 try{const r=await fetch(chosen?`/routes/${chosen.info.line??chosen.info.id}.bin`:'/world/ghats.bin');if(!r.ok||!r.body)return undefined;
  if(chosen)return unpackRelief(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),chosen.file.grids);
  return unpackHeights(new Int16Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
 }catch{return undefined;}
}
/** The shorelines beside the line, where the map has them; without them rivers are drawn only below their bridges. */
export async function loadShores():Promise<Shores|undefined>{
 if(!chosen||!scenic?.tiles.length)return undefined;
 try{const r=await fetch(`/routes/${chosen!.info.line??chosen!.info.id}.water.bin`);if(!r.ok||!r.body)return undefined;return unpackShores(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),scenic.tiles);}catch{return undefined;}
}
/** Near Rameswaram and along the Kerala coast the heights of sea level are sea or backwater: there the ground goes under. */
const SEA=region==='tamil'||region==='kerala';
/** Track laid past each terminus. */
export const OVERRUN=600;
export {SECOND_TRACK,STATION_HALF} from './corridor';
export {stationMeters};
export {street};
type Town={m:number;size:number;reach:number};
/** How large the places on the mapped lines are: size from 0 to 1, and how far they reach along the line. */
const CITIES:[RegExp,number,number][]=[[/^(Madurai Junction|Madurai East|Jammu Tawi|Mumbai CSMT|Dadar|Thane|Kalyan Junction|Pune Junction|Shivajinagar|Chinchwad|Pimpri|Nagpur Junction.*)$/,1,8000],[/^(Srinagar Railway Station|Panvel|Nashik Road|Solapur|Belagavi|Hubballi|Dharwad|Chhatrapati Sambhajinagar|Hazur Sahib Nanded|Mukundawadi|Shri Chatrapati Shahu Maharaj Terminus|Sangli|Miraj Junction|Ahmadnagar|Akola Junction|Jalgaon Junction|Hadapsar|Navade Road|Kalamboli|Ajni|Mangaluru Central|Kozhikode|Ernakulam Junction|Ernakulam Town|Idappalli|Thrissur|Kollam Junction|Thiruvananthapuram Central|Thiruvananthapuram North)$/,.9,4500],[/^(Ramanathapuram|Rameswaram|Shri Mata Vaishno Devi Katra|Udhampur|Anantnag|Ulhasnagar|Ambarnath|Badlapur|Titwala|Bhusaval Junction|Dhule|Latur Railway Station|Bidar|Badnera Junction|Wardha Junction|Satara|Karad|Jalna|Parbhani Junction|Chandrapur|Balharshah|Adilabad|Talegaon|Devlali|Vasco da Gama|Madgaon Junction|Kannur|Kasaragod|Thalassery|Tirur|Aluva|Alappuzha|Angamali \(Kaladi\)|Kalamassery)$/,.75,3000],[/^(Manamadurai Junction|Paramakkudi|Mandapam|Pamban|Banihal|Qazigund|Bijbiara|Awantipura|Pampur|Manmad Junction|Daund Junction|Chalisgaon Junction|Lonavala|Karjat|Igatpuri|Kurduvadi Junction|Barsi Town|Dharashiv|Udgir|Ratnagiri|Chiplun|Roha|Pen|Kudal|Shegaon|Malkapur|Kopargaon.*|Ghataprabha|Murtajapur|Pulgaon Junction|Kankavali|Khed|Pachora Junction|Belapur|Nandura|Purna Junction|Selu|Partur|Kinwat|Wani|Mudkhed Junction|Bhokar|Himayatnagar|Lasur|Bhandak|Sanvordem Curchorem|Kulem|Londa Junction|Alnavar Junction|Payyanur|Kanhangad|Vadakara.*|Quilandi|Shoranur Junction|Chalakudi|Irinjalakuda|Cherthala|Kayamkulam Junction|Karunagapalli.*|Varkala Sivagiri)$/,.55,1500]];
const settled=():Town[]=>chosen!.file.stations.map(([m,name],i,all)=>{const c=CITIES.find(c=>c[0].test(name)),suburb=all.length>0&&all.some(s=>s[1]==='Dadar')&&(k=>!!k&&(chosen!.info.back?m>k[0]:m<k[0]))(all.find(s=>s[1]==='Kalyan Junction'||s[1]==='Kalamboli'));return suburb?{m,size:1,reach:5000}:{m,size:c?.[1]??.34,reach:c?.[2]??900};});
const towns:Town[]=chosen?settled():[[0,1,9000],[34,.45,1800],[48,.35,900],[61.2,.5,420],[64,.55,1700],[69,.3,600],[92,.5,1500],[119,.6,2600],[138,.9,5000],[158,.95,8000],[170,1,8000],[183,1,8000],[192,1,8000]].map(([km,size,reach])=>({m:metersAtKm(km),size,reach}));
export type Near={d:number;side:number;m:number;y:number};
const FAR:Near={d:Infinity,side:0,m:0,y:0};
// Every road over the line out in the country has its village.
for(const m of villages)towns.push({m,size:.44,reach:520});
// The list of stations on a mapped line can leave out its two ends, which are towns too.
if(chosen)for(const [h,m] of [[chosen.info.halts[0],0],[chosen.info.halts.at(-1)!,totalGeometryM]] as const)if(!towns.some(t=>Math.abs(t.m-m)<1500&&t.reach>520)){const c=CITIES.find(c=>c[0].test(h.map));towns.push({m,size:c?.[1]??.5,reach:c?.[2]??1500});}
const BIN=2000,bins=new Map<number,Town[]>();
/** The towns that reach a place on the line. */
function townsAt(m:number){const k=Math.floor(m/BIN);let list=bins.get(k);if(!list)bins.set(k,list=towns.filter(t=>t.m+t.reach>k*BIN&&t.m-t.reach<(k+1)*BIN));return list;}
/** Wooded west of the crest of the Ghats, drier to the east, greener again towards Vidarbha. */
/** 0 to 1: the unbroken forest of the Braganza Ghat, from Kulem to Castle Rock. */
export function jungle(x:number,z:number){if(lineId!=='18048')return 0;const {lon}=unproject(x,z);return smooth(74.205,74.25,lon)*(1-smooth(74.35,74.42,lon));}
function lush(x:number,z:number){if(region)return region==='kashmir'?.14:region==='kerala'?.34:-.10;const {lat,lon}=unproject(x,z),east=(lon-73.5-Math.max(0,18.7-lat)*.27)*105;return .55*jungle(x,z)+.24+.16*(1-smooth(18,18.4,lat))*(1-smooth(-2,16,east))-.52*smooth(4,55,east)+.16*smooth(330,420,east);}
export function createLand(heights?:Heights,shores?:Shores){
 const ghats=heights instanceof Float32Array?heights:undefined,relief_=ghats?undefined:heights as Relief|undefined;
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
 const W=Math.ceil(Math.max(...all.map(p=>p.x))/G)+pad-x0+1,H=Math.ceil(Math.max(...all.map(p=>p.z))/G)+pad-z0+1,trend=new Float32Array(W*H).fill(NaN),away=new Float32Array(W*H),which=new Int32Array(W*H).fill(-1);
 // Worked out when first asked for: a long line crosses far more country than one journey shows.
 function survey(c:number){const i=c%W,j=(c-i)/W;let sum=0,weight=0,min=1e12,at=0;for(let k=0;k<line.count;k+=50){const d=((x0+i)*G-line.x[k])**2+((z0+j)*G-line.z[k])**2,w=1/(d+2e5);sum+=w*w*line.y[k];weight+=w*w;if(d<min){min=d;at=k;}}trend[c]=sum/weight;away[c]=Math.sqrt(min);which[c]=at;}
 function field(f:Float32Array,x:number,z:number){const u=clamp(x/G-x0,0,W-1.001),v=clamp(z/G-z0,0,H-1.001),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*W+i;for(const c of [k,k+1,k+W,k+W+1])if(which[c]<0)survey(c);return mix(mix(f[k],f[k+1],a),mix(f[k+W],f[k+W+1],a),b);}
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
  if(relief_)h=0;else if(w<=0)h=generated(x,z);else{h=relief(x,z)+2.2*fbm(x/70,z/70,3,43);if(w<1)h=mix(generated(x,z),h,w);}
  const p=nearest(x,z);const tight=relief_?narrowed(x,z):undefined,own=tight?.share??0;if(relief_){const d=p.d<200?p.d:field(away,x,z),r=tight?relief_.height(tight.x,tight.z,d):relief_.height(x,z,d);h=r===undefined?generated(x,z):r-(tight?.cut??0)+(.5+1.7*smooth(60,400,d))*fbm(x/70,z/70,3,43)*(SEA?smooth(.4,6,r):1);if(SEA&&r!==undefined)h-=4*(1-smooth(.25,.9,r));}
  if(p.d<190){
   // Rail formation: level bed, earth slopes for banks and cuttings, then natural ground.
   const wide=1-smooth(STATION_HALF,STATION_HALF+60,stationGap(p.m)),bed=p.y-.55,e=Math.max(0,outside(p.side,p.m)-3.05-Math.max(wide*11,yardAt(p.m))-Math.min(coarse,70)*1.45);
   const natural=h;h=mix(h,bed,1-smooth(0,mix(95,24,own),e));h=clamp(h,bed-e*mix(.62,1.7,own),bed+e*mix(.75,1.9,own));if(region==='kashmir')h=mix(h,natural,smooth(95,188,p.d)); // mountains rise far above the cutting: meet them without a step
   const spread=Math.max(0,e-9)*1.3,t=tunnelAt(p.m,spread),b=bridgeAt(p.m);
   if(t)h=mix(h,Math.max(natural,bed+12+Math.min(26,Math.max(0,Math.min(p.m-t.from,t.to-p.m)-8)*.45)-Math.max(0,e-6)*.42),coverAt(t,p.m,coarse,spread)); // the hill closes over the line
   if(b?.open){const g=smooth(b.from,b.from+16,p.m)*(1-smooth(b.to-16,b.to,p.m));h=mix(h,Math.min(natural,bed-5),g);} // the measured valley
   else if(b){const g=gapAt(b,p.m),floor=bed-b.depth*g+(b.water?b.arch?Math.max(0,e-10)*mix(.8,1.7,own):0:Math.max(0,e-20)*.10);h=mix(h,Math.min(natural,floor),smooth(0,.6,g)*(1-(b.water?smooth(95,170,e):0)));}
  }
  if(shores){const s=shores.inside(x,z);if(s>-KNOWN)h=shores.bed(h,x,z,s,p.d<190&&!bridgeAt(p.m,2)?smooth(5,24,outside(p.side,p.m)-3-yardAt(p.m)*.5):1);}
  return h;
 }
 /** Places where nothing grows or stands: bridges, and creeks below them. */
 const wet=(p:Near,x?:number,z?:number)=>!!shores&&x!==undefined&&z!==undefined&&shores.inside(x,z)>-9||SEA&&x!==undefined&&z!==undefined&&height(x,z)<.45||p.d<190&&!!bridgeAt(p.m,4)&&(p.d<20||bridgeAt(p.m,4)!.water&&bridgeAt(p.m,4)!==gorge?.bridge);
 /** 0 to 1: how built-up a place is. */
 function town(x:number,z:number,p:Near){
  const d=Number.isFinite(p.d)?p.d:field(away,x,z);if(d>2600)return 0;let m=p.m;
  if(!Number.isFinite(p.d)){const ci=clamp(Math.round(x/G)-x0,0,W-1),cj=clamp(Math.round(z/G)-z0,0,H-1),c=cj*W+ci;if(which[c]<0)survey(c);let best=1e12;for(let k=Math.max(0,which[c]-160);k<Math.min(line.count,which[c]+161);k+=10){const q=(line.x[k]-x)**2+(line.z[k]-z)**2;if(q<best){best=q;m=k*line.step;}}}
  let v=0;for(const t of townsAt(m))v=Math.max(v,t.size*(1-smooth(t.reach*.45,t.reach,Math.abs(t.m-m))));
  return v*(1-smooth(200+1500*v,700+1900*v,d))*Math.max(smooth(-.55,-.1,noise(x/420,z/420,51)),smooth(.05,.4,core(m))*(1-smooth(450,1000,d))); // no gaps around a large station
 }
 const forest=(x:number,z:number,h:number)=>smooth(-.16,.3,fbm(x/640,z/640,3,61)+(chosen?lush(x,z):ghats&&Math.abs(x-CX)<HALF&&Math.abs(z-CZ)<HALF?.2:-.12)-smooth(420,700,h)*(chosen?.05:.12)-(region==='kashmir'?smooth(2500,3300,h):0));
 return {shores,wet,height,nearest,town,forest,hasRelief:!!heights};
}
export type Land=ReturnType<typeof createLand>;
export {kmAtMeters};
