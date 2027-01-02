import {Mesh,VertexData,type Scene,type TransformNode,type Material} from '@babylonjs/core';
import {street,type Land} from './land';
import {outside} from './corridor';
import {clamp,mix,noise,random,smooth} from './noise';
import {onRoad} from './roads';
import {underOverpass} from './overpasses';
import {inYard} from './yard';
import {onTerminus} from './stationplan';
import {DENSE,isPark,lotAt} from './blocks';
import {tunnelAt,bridgeAt} from '../railway/structures';
import {region} from '../railway/active';
import {snowAt} from './winter';
import {onFall,type Fall} from './scenery';
type V=[number,number,number];
class Shape{
 p:number[]=[];n:number[]=[];u:number[]=[];c:number[]=[];i:number[]=[];
 quad(o:V,a:V,b:V,uv:[number,number,number,number],normal:(p:V)=>V,shade:(p:V)=>number){
  const k=this.p.length/3;for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const p:V=[o[0]+a[0]*s+b[0]*t,o[1]+a[1]*s+b[1]*t,o[2]+a[2]*s+b[2]*t],q=shade(p);this.p.push(...p);this.n.push(...normal(p));this.u.push(s<0?uv[0]:uv[1],t<0?uv[2]:uv[3]);this.c.push(q,q,q,1);}
  this.i.push(k,k+1,k+2,k,k+2,k+3);
 }
 tube(points:V[],radii:number[],sides:number){
  const k=this.p.length/3;points.forEach((p,j)=>{for(let s=0;s<=sides;s++){const a=s/sides*Math.PI*2;this.p.push(p[0]+Math.cos(a)*radii[j],p[1],p[2]+Math.sin(a)*radii[j]);this.n.push(Math.cos(a),0,Math.sin(a));this.u.push(.55+.4*s/sides,p[1]*.3%1);this.c.push(.8,.8,.8,1);}});
  for(let j=0;j<points.length-1;j++)for(let s=0;s<sides;s++){const a=k+j*(sides+1)+s,b=a+sides+1;this.i.push(a,b,a+1,a+1,b,b+1);}
 }
 mesh(name:string,scene:Scene){const m=new Mesh(name,scene),d=new VertexData();d.positions=this.p;d.normals=this.n;d.uvs=this.u;d.colors=this.c;d.indices=this.i;d.applyToMesh(m);m.setEnabled(false);m.isPickable=false;return m;}
}
const unit=(v:V):V=>{const l=Math.hypot(...v)||1;return [v[0]/l,v[1]/l,v[2]/l];};
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
/** A broad-leaved tree: trunk, limbs, and a crown of leaf sprays lit as rounded clumps. */
function broadleaf(scene:Scene,seed:number,tall:number,wide:number,cards:number,size:number,ultra=false){
 const s=new Shape(),r=random(seed,cards,5),lobes:{c:V;r:number}[]=[],base=tall*.36;
 for(let k=0;k<7;k++){const a=k*2.4+r(),q=k===0?0:wide*(.42+.22*r());lobes.push({c:[Math.cos(a)*q,k===0?tall*.80:mix(tall*.50,tall*.74,r()),Math.sin(a)*q],r:wide*(.40+.18*r())});}
 if(ultra){
  // Use the same scaffold at both distances. Tall, spreading and wind-swept trees.
  const shape=random(seed,17,93);
  for(const [i,l] of lobes.entries()){
   const angle=i*2.4+shape()*.8, radius=i?wide*(.44+.44*shape()):0;
   const y=i?mix(.45,seed===2?.64:.81,shape()):seed===2?.72:.84;
   l.c=[Math.cos(angle)*radius+(seed===3?.19:-.09)*wide*y,tall*y,Math.sin(angle)*radius*(seed===1?.78:1)];
   l.r=wide*(.32+.21*shape());
  }
 }
 const sides=cards>40?7:4;s.tube([[0,-.4,0],[.05,base*.5,.04],[.0,base,0],[0,tall*.62,0]],[tall*.036,tall*.026,tall*.02,tall*.008],sides);
 if(cards>40)for(const l of lobes.slice(1,ultra?7:6))s.tube([[0,base*.85,0],[l.c[0]*.5,mix(base,l.c[1],.6),l.c[2]*.5],[l.c[0]*.9,l.c[1],l.c[2]*.9]],[tall*.015,tall*.010,tall*.004],4);
 for(let k=0;k<cards;k++){
  const l=lobes[k%lobes.length],z=r()*1.7-.7,a=r()*6.283,q=Math.sqrt(Math.max(0,1-z*z)),d:V=[Math.cos(a)*q,z,Math.sin(a)*q],e=l.r*(.62+.38*r()),o:V=[l.c[0]+d[0]*e,l.c[1]+d[1]*e*.8,l.c[2]+d[2]*e];
  const f=unit([d[0]+(r()-.5)*1.3,d[1]+(r()-.5)*1.3+.2,d[2]+(r()-.5)*1.3]),t=unit(cross(f,[.1,1,.2])),b=cross(t,f),w=size*(ultra&&cards>40?.54+.61*r():.75+.5*r());
  s.quad(o,[t[0]*w,t[1]*w,t[2]*w],[b[0]*w,b[1]*w,b[2]*w],[.005,.495,.01,.99],p=>unit([p[0]*.55+(p[0]-l.c[0])*.9,(p[1]-tall*.52)*.8+wide*.30,p[2]*.55+(p[2]-l.c[2])*.9]),p=>clamp(.50+.50*smooth(tall*.34,tall*.88,p[1])*(.75+.25*clamp(Math.hypot(p[0]-l.c[0],p[1]-l.c[1],p[2]-l.c[2])/l.r))+.08*(r()-.5)));
 }
 return s.mesh('broadleaf',scene);
}
/** A deodar: a straight stem and drooping tiers of needles, narrower towards the top. */
function conifer(scene:Scene,seed:number,tall:number,wide:number,tiers:number,arms:number){
 const s=new Shape(),r=random(seed,tiers,9);s.tube([[0,-.4,0],[0,tall*.5,0],[0,tall*.97,0]],[tall*.022,tall*.014,.02],tiers>8?7:4);
 for(let j=0;j<tiers;j++){const t=j/(tiers-1),y=mix(tall*.16,tall*.95,t),R=wide*(1-t*.90)*(.85+.3*r());for(let k=0;k<arms;k++){const a=k/arms*6.283+j*2.4+r()*.4,c=Math.cos(a),q=Math.sin(a),w=R*(5.4/arms);
  s.quad([c*R*.5,y-R*.16,q*R*.5],[c*R*.56,-R*.20,q*R*.56],[-q*w,0,c*w],[.005,.495,.01,.99],p=>unit([p[0]*.5,.9*wide*.4,p[2]*.5]),p=>clamp(.34+.34*Math.hypot(p[0],p[2])/wide+.26*t));}}
 return s.mesh('conifer',scene);
}
function palmParts(scene:Scene,near:boolean){
 const trunk=new Shape(),leaf=new Shape(),H=9.5,bend=(y:number)=>.9*(y/H)**2;trunk.tube([0,.33,.66,1].map(t=>[bend(t*H),t*H-.3*(1-t),0] as V),[.24,.17,.14,.12],near?7:4);
 const n=near?15:8;for(let k=0;k<n;k++){const a=k/n*6.283+(k%2)*.2,up=k%3===0?.75:k%3===1?.35:.02;let o:V=[bend(H),H,0],pitch=up;const parts=near?4:2,L=3.9/parts;
  for(let j=0;j<parts;j++){const d:V=[Math.cos(a)*Math.cos(pitch),Math.sin(pitch),Math.sin(a)*Math.cos(pitch)],side:V=[-Math.sin(a)*.72,0,Math.cos(a)*.72],c:V=[o[0]+d[0]*L/2,o[1]+d[1]*L/2,o[2]+d[2]*L/2];
   leaf.quad(c,[d[0]*L/2,d[1]*L/2,d[2]*L/2],side,[j/parts,(j+1)/parts,.02,.98],()=>unit([d[0]*.3-d[1]*Math.cos(a),1,d[2]*.3-d[1]*Math.sin(a)]),()=>.72+.28*(j+1)/parts);o=[o[0]+d[0]*L,o[1]+d[1]*L,o[2]+d[2]*L];pitch-=near?.42:.8;}}
 return [trunk.mesh('palm trunk',scene),leaf.mesh('palm fronds',scene)];
}
/** A double-sided ribbon per blade. Five vertices form a bent, tapered leaf,
 * with a single pointed tip. The shared mesh needs no cutout texture. */
function meadow(scene:Scene){
 const s=new Shape(),rand=random(12124,69,5);
 for(let n=0;n<12;n++){
  const angle=n*2.39996+rand()*.4,x=Math.cos(angle),z=Math.sin(angle);
  const radius=.38*Math.sqrt(rand()),height=.34+rand()*.48;
  const lean=.12+rand()*.32,width=.017+rand()*.024;
  const first=s.p.length/3;
  for(const t of [0,.54,1]){
   const reach=radius+lean*t*t,half=width*(1-t*.7);
   const normal=unit([x*(.55-t),.85,z*(.55-t)]);
   for(const side of t===1?[0]:[-1,1]){
    s.p.push(x*reach-z*half*side,height*t,z*reach+x*half*side);
    s.n.push(...normal);s.u.push((side+1)/2,t);
    const light=.42+.58*t;
    s.c.push(light,light,light*(.8+.2*t),1);
   }
  }
  s.i.push(first,first+1,first+2,first+2,first+1,first+3,first+2,first+3,first+4);
 }
 return s.mesh('Khandala meadow',scene);
}
function tuft(scene:Scene,ultra=false){
 if(ultra){
  // Each fan has a separate root and lean. RawTexture row zero holds the roots.
  const fan=new Shape();
  for(const [angle,x,z,height,span,lean] of [
   [.14,-.17,.02,.54,.57,.16],[1.26,.13,-.12,.82,.43,-.12],[2.35,.04,.16,.42,.62,.21]
  ]){
   const c=Math.cos(angle),q=Math.sin(angle);
   fan.quad([x+lean*q/2,height/2-.05,z-lean*c/2],[c*span,0,q*span],
    [lean*q/2,height/2,-lean*c/2],[.005,.995,.002,.998],
    p=>unit([p[0]*.45,1,p[2]*.45]),p=>.48+.6*clamp((p[1]+.05)/height));
  }
  return fan.mesh('ghat meadow',scene);
 }
 const s=new Shape();for(let k=0;k<3;k++){const a=k*1.047+.3,c=Math.cos(a),q=Math.sin(a);s.quad([0,.44,0],[c*.7,0,q*.7],[0,.48,0],[.01,.99,.99,.03],p=>unit([p[0]*.35,1,p[2]*.35]),p=>.55+.5*clamp(p[1]));}
 return s.mesh('grass tuft',scene);
}
function boulder(scene:Scene){
 const s=new Shape(),r=random(4,4,4),rings=5,seg=8,pt:V[][]=[];for(let j=0;j<=rings;j++){pt.push([]);for(let i=0;i<seg;i++){const f=j/rings*Math.PI,a=i/seg*6.283,q=.78+.4*r();pt[j].push([Math.sin(f)*Math.cos(a)*q,Math.cos(f)*q*.72,Math.sin(f)*Math.sin(a)*q]);}}
 for(let j=0;j<rings;j++)for(let i=0;i<seg;i++){const a=pt[j][i],b=pt[j][(i+1)%seg],c=pt[j+1][(i+1)%seg],d=pt[j+1][i],m:V=unit([a[0]+b[0]+c[0]+d[0],a[1]+b[1]+c[1]+d[1],a[2]+b[2]+c[2]+d[2]]),k=s.p.length/3;for(const p of [a,b,c,d]){s.p.push(...p);s.n.push(...m);s.u.push(p[0]+p[1],p[2]-p[1]);s.c.push(.62,.58,.55,1);}s.i.push(k,k+2,k+1,k,k+3,k+2);}
 return s.mesh('boulder',scene);
}
export type Spot={x:number;y:number;z:number;s:number;a:number;tall?:number;r?:number;g?:number;b?:number;w?:number;d?:number};
/** Instance matrices (rotation about the vertical, scale, position) without per-item objects. */
export function matrices(list:Spot[]){
 const m=new Float32Array(list.length*16);list.forEach((p,i)=>{const c=Math.cos(p.a),s=Math.sin(p.a),x=p.w??p.s,y=p.tall??p.s,z=p.d??p.s;m.set([c*x,0,-s*x,0,0,y,0,0,s*z,0,c*z,0,p.x,p.y,p.z,1],i*16);});return m;
}
export function fill(mesh:Mesh,list:Spot[]){
 mesh.setEnabled(list.length>0);if(!list.length)return;mesh.thinInstanceSetBuffer('matrix',matrices(list),16,true);
 mesh.thinInstanceSetBuffer('color',Float32Array.from(list.flatMap(p=>[p.r??1,p.g??1,p.b??1,1])),4,true);mesh.thinInstanceRefreshBoundingInfo();
}
export function createPlants(scene:Scene,root:TransformNode,land:Land,mats:{leaf:Material;frond:Material;grass:Material;stone:Material},low:boolean,ultra=false,pilot?:{center:number;material:Material;compare?:boolean}){
 const cold=region==='kashmir';
 const near=[[broadleaf(scene,1,9.5,4.6,low?64:120,1.30,ultra)],[broadleaf(scene,2,7,4.4,low?56:105,1.18,ultra)],[cold?conifer(scene,3,15,4.1,low?12:17,low?8:10):broadleaf(scene,3,13,4.0,low?64:120,1.35,ultra)],palmParts(scene,true)];
 const far=[[broadleaf(scene,1,9.5,4.6,18,2.5,ultra)],[broadleaf(scene,2,7,4.4,16,2.3,ultra)],[cold?conifer(scene,3,15,4.1,9,5):broadleaf(scene,3,13,4.0,18,2.5,ultra)],palmParts(scene,false)];
 const paint=(set:Mesh[][])=>set.forEach((parts,k)=>parts.forEach((m,j)=>{m.material=k===3&&j===1?mats.frond:mats.leaf;}));paint(near);paint(far);
 const rock=boulder(scene);rock.material=mats.stone;const blade=tuft(scene,ultra);blade.material=mats.grass;
 const SIZE=256,reach=low?760:1500,detail=low?170:300,most=low?110:210;
 type Cell={x:number;z:number;lists:Spot[][];near:Mesh[];far:Mesh[];rocks:Mesh;close:boolean|null};
 const cells=new Map<string,Cell>(),shadow=new Set<Mesh>();
 // Instance buffers live on the geometry, so each copy needs its own.
 const clone=(m:Mesh)=>{const c=m.clone(m.name,root);c.makeGeometryUnique();c.isPickable=false;return c;};
 function plant(i:number,j:number,falls:Fall[]):Cell{
  const gaps=falls.filter(f=>Math.hypot(f.x-(i+.5)*SIZE,f.z-(j+.5)*SIZE)<SIZE+f.high);
  const r=random(i,j,77),lists:Spot[][]=[[],[],[],[]],stones:Spot[]=[],cx=(i+.5)*SIZE,cz=(j+.5)*SIZE;
  for(let k=0;k<most*2;k++){
   let x=i*SIZE+r()*SIZE,z=j*SIZE+r()*SIZE;const q=r(),kind=r(),size=r(),a=r()*6.283,tint=r();let p=land.nearest(x,z),avenue=false;
   // In a built-up place trees line the streets, and fill the parks.
   if(land.town(x,z,p)>DENSE-.02){const l=lotAt(x,z);if(!l||!isPark(l)){const u=(((x-16)%160)+160)%160,v=(((z-16)%192)+192)%192;if(Math.min(u,160-u)<Math.min(v,192-v))x+=u<80?7.6-u:152.4-u;else z+=v<96?7.6-v:184.4-v;avenue=true;if(street(x,z)<7.3)continue;p=land.nearest(x,z);}}
   const e=outside(p.side,p.m);if(p.d<200&&e<(q<.4?14.6:21.6)&&!tunnelAt(p.m,-45)||p.d<200&&Math.abs(e-27)<4.6||p.d<200&&inYard(p.m,e,1)||land.wet(p,x,z)||p.d<75&&bridgeAt(p.m,6)||onRoad(x,z,10)||p.d<200&&underOverpass(p.m,e,5)||onTerminus(p.m,p.side,6))continue; // bridges stay in clear view
  
   if(gaps.some(f=>onFall(f,x,z)))continue;const h=land.height(x,z),town=land.town(x,z,p),want=mix(land.forest(x,z,h)*.72+.05,p.d<200&&e<34?.40:.19,town);if(!avenue&&(q>want||town>.3&&street(x,z)<(q<.1?7.5:9))||avenue&&q>.55)continue;
   const slope=Math.abs(land.height(x+3,z)-h)+Math.abs(land.height(x,z+3)-h);if(slope>4.2)continue;
   const coast=cold?0:h<130?.24+.2*town:town>.2&&h<400?.12:.03,t=cold?kind<mix(.30,.72,smooth(600,1300,h))?2:kind<.86?0:1:kind<coast?3:kind<coast+(1-coast)*.42?0:kind<coast+(1-coast)*.72?1:2,s=(.62+size*.62)*(p.side>14&&p.side<31?.55:1)*(avenue?.72:1); // low growth where the overhead camera flies
   lists[t].push({x:x-cx,y:h-.15,z:z-cz,s,a,tall:s*(ultra?.72+.57*tint:.88+.25*tint),r:.66+.40*tint,g:.84+.22*size,b:.72+.3*(1-tint)});
  }
  for(let k=0;k<(low?14:34);k++){const x=i*SIZE+r()*SIZE,z=j*SIZE+r()*SIZE,s=.25+r()**3*1.9,a=r()*6.283,p=land.nearest(x,z);if(p.d<200&&outside(p.side,p.m)<6.6)continue;const h=land.height(x,z);if(land.town(x,z,p)>.3)continue;stones.push({x:x-cx,y:h+s*.12,z:z-cz,s,a});}
  const cell:Cell={x:cx,z:cz,lists,near:[],far:[],rocks:clone(rock),close:null};fill(cell.rocks,stones);cell.rocks.receiveShadows=true;
  return cell;
 }
 function level(c:Cell,close:boolean,place:(m:TransformNode,x:number,z:number)=>void){
  if(c.close===close)return;c.close=close;const make=close?near:far,mine=close?c.near:c.far,other=close?c.far:c.near;
  if(!mine.length)c.lists.forEach((l,t)=>{if(l.length)for(const m of make[t]){const k=clone(m);fill(k,l);place(k,c.x,c.z);mine.push(k);}});
  for(const m of mine){m.setEnabled(true);if(close)shadow.add(m);}for(const m of other){m.setEnabled(false);shadow.delete(m);}
 }
 // Grass lives only around the camera, in small cells reused as the train moves.
 const prototype=pilot?meadow(scene):null;
 if(prototype&&pilot)prototype.material=pilot.material;
 const G=26,ring=3,count=low?900:1700,lawn=Array.from({length:(2*ring+1)**2},()=>({id:'',mesh:clone(blade),reference:null as Mesh|null,ribbons:null as Mesh|null}));lawn.forEach(l=>l.mesh.receiveShadows=true);
 let pending:[number,number][]=[],lastCell='',lastLawn='';
 let show3D=true;
 return {shadow,cells,setMeadow(on:boolean){
  show3D=on;
  for(const l of lawn){if(l.ribbons)l.ribbons.isVisible=on;if(l.reference)l.reference.isVisible=!on;}
 },update(x:number,z:number,budgetMs:number,place:(m:TransformNode,x:number,z:number)=>void,/** The waterfalls around, which trees leave in view. */falls:()=>Fall[]=()=>[]){
  const ci=Math.floor(x/SIZE),cj=Math.floor(z/SIZE),id=ci+','+cj,end=performance.now()+budgetMs;
  if(id!==lastCell){lastCell=id;const R=Math.ceil(reach/SIZE);pending=[];for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++)if(Math.hypot(i,j)*SIZE<=reach&&!cells.has((ci+i)+','+(cj+j)))pending.push([ci+i,cj+j]);pending.sort((a,b)=>Math.hypot(a[0]-ci,a[1]-cj)-Math.hypot(b[0]-ci,b[1]-cj));
   for(const [k,c] of cells)if(Math.hypot(c.x-x,c.z-z)>reach+SIZE*1.5){for(const m of [...c.near,...c.far,c.rocks]){shadow.delete(m);m.dispose();}cells.delete(k);}}
  const gaps=pending.length?falls():[];while(pending.length&&performance.now()<end){const [i,j]=pending.shift()!,c=plant(i,j,gaps);cells.set(i+','+j,c);place(c.rocks,c.x,c.z);}
  for(const c of cells.values()){const d=Math.hypot(Math.max(0,Math.abs(c.x-x)-SIZE/2),Math.max(0,Math.abs(c.z-z)-SIZE/2));level(c,d<detail*(c.close?1.15:1),place);}
  const gi=Math.floor(x/G),gj=Math.floor(z/G),g=gi+','+gj;
  if(g!==lastLawn){
   const need:string[]=[];for(let i=-ring;i<=ring;i++)for(let j=-ring;j<=ring;j++)need.push((gi+i)+','+(gj+j));const have=new Set(lawn.map(l=>l.id)),free=lawn.filter(l=>!need.includes(l.id)),todo=need.filter(n=>!have.has(n));
   for(const n of todo){const l=free.shift()!,[i,j]=n.split(',').map(Number),r=random(i,j,131),list:Spot[]=[];l.id=n;
    // Classify in track metres, so the boundary stays fixed when the camera moves.
    const solid:Spot[]=[];
    for(let k=0;k<count;k++){const px=i*G+r()*G,pz=j*G+r()*G,size=r(),s=ultra?.34+.58*size:.24+.62*size*size,a=r()*(ultra?6.283:3.14),t=r(),thick=noise(px/9,pz/9,37)*.6+noise(px/31,pz/31,38)*.4;if(r()>(ultra?.22+.68*smooth(-.23,.23,thick):.28+1.5*Math.max(0,thick+.12)))continue;const p=land.nearest(px,pz);if(outside(p.side,p.m)<3.7+t*1.6||land.wet(p,px,pz)||inYard(p.m,outside(p.side,p.m),0)||onRoad(px,pz,5)||Math.abs(outside(p.side,p.m)-27)<(land.town(px,pz,p)>.25?5:1.5)||onTerminus(p.m,p.side))continue;if(cold&&t<snowAt(p.y)*.93)continue;if(land.town(px,pz,p)>.35&&(t<.5||street(px,pz)<7.4))continue;const useBlades=pilot&&Math.abs(p.m-pilot.center)<=250;
     (useBlades?solid:list).push({x:px-(i+.5)*G,y:land.height(px,pz)-.06,z:pz-(j+.5)*G,s,a,tall:s*(ultra?.54+.66*t*t:.55+.95*t*t),r:.82+.35*t,g:.92+.12*s,b:.8});}
    // The comparison uses identical transforms, with only one mesh visible.
    if(pilot?.compare&&solid.length){
     const ref=l.reference??=clone(blade);
     ref.isVisible=!show3D;ref.receiveShadows=true;fill(ref,solid);place(ref,(i+.5)*G,(j+.5)*G);
    }else l.reference?.setEnabled(false);
    if(prototype&&solid.length){
     const patch=l.ribbons??=clone(prototype);
     patch.isVisible=show3D;patch.receiveShadows=true;fill(patch,solid);place(patch,(i+.5)*G,(j+.5)*G);
    }else l.ribbons?.setEnabled(false);
    fill(l.mesh,list);place(l.mesh,(i+.5)*G,(j+.5)*G);if(performance.now()>end+6)break;}
   if(need.every(n=>lawn.some(l=>l.id===n)))lastLawn=g;
  }
  return pending.length;
 }};
}
