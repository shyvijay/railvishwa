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
// Poly Haven Tree Small 02, CC0 https://polyhaven.com/a/tree_small_02
// Blender-decimated trunk and occupied leaf clusters from the source mesh, in centimetres.
const trunk=[[-47,360,47,-42,353,43,-62,316,50,63,302,-23,-67,317,52,29,271,64,0,266,0,20,275,106,12,255,73,22,222,56,-43,341,52,-64,319,57,16,148,31,0,234,73,17,346,80,13,326,143,14,74,-4,10,340,170,9,203,43,61,249,29,14,191,35,54,220,-1,16,65,3,57,227,-5,34,212,40,17,278,99,-48,295,49,51,243,57,15,90,2,51,247,61,6,324,103,23,146,25,0,43,4,16,198,40,17,317,103,0,238,63,17,291,116,-68,324,52,7,244,77,8,81,11,5,281,-16,-2,297,-17,16,309,123,17,330,160,-1,327,105,31,160,0,15,108,15,12,252,78,21,128,12,9,311,103,64,278,-36,60,266,-27,14,183,44,19,193,40,66,287,-38,53,211,-5,8,197,37,13,203,55,-48,294,47,37,161,4,8,32,-9,13,126,7,8,-3,-2,58,263,-28,-1,248,74,-49,291,52,-48,342,54,6,99,1,3,64,-8,1,228,59,12,315,98,64,260,19,-40,278,62,10,141,20,0,246,18,-48,292,52,5,226,21,16,157,19,7,232,63,0,263,-2,60,248,76,-19,258,70,1,65,7,5,186,41,8,320,142,82,245,-5,8,39,2,60,275,-34,19,327,154,6,243,16,-40,287,58,12,49,-4,-57,311,25,3,197,54,21,314,129,19,304,110,-6,-2,-5,-2,343,184,44,294,-28,22,179,35,-4,42,-8,52,223,-5,-54,300,59,-7,-2,5,-49,294,54,6,9,6,23,139,11,2,335,95,-30,271,57,1,84,4,-19,255,62],[66,2,10,4,37,2,104,75,65,75,108,58,90,65,75,63,98,87,38,78,35,74,89,6,23,63,101,29,27,33,101,106,21,47,25,7,68,67,16,93,57,13,25,95,7,4,102,11,1,66,0,64,8,35,64,13,38,97,43,17,24,33,27,9,33,18,83,18,56,100,103,32,24,19,71,16,22,91,7,94,36,1,37,66,62,60,105,7,95,94,59,21,106,89,79,40,96,60,62,79,41,40,29,53,80,47,38,5,73,12,83,102,104,2,35,13,81,105,86,32,104,90,58,66,10,0,49,36,42,22,86,91,82,86,22,11,2,66,36,25,64,61,73,106,93,18,83,64,108,81,42,36,84,70,95,49,12,31,99,106,55,45,77,73,83,56,18,89,88,94,15,29,80,27,19,24,20,88,43,84,108,72,58,89,40,6,53,29,33,73,77,106,48,28,61,104,65,2,101,85,23,55,51,23,97,84,43,95,70,34,22,28,39,55,63,50,12,46,31,15,42,84,36,94,84,2,65,4,55,50,51,58,26,104,61,28,67,99,20,53,25,47,8,64,25,8,99,77,20,0,10,1,83,12,52,90,75,58,106,48,59,50,87,51,21,55,23,33,57,53,21,59,55,5,8,47,17,84,97,16,91,68,30,14,44,106,45,61,3,54,87,53,20,24,43,15,17,17,15,84,20,83,56,94,88,84,93,69,18,31,48,77,24,27,53,94,95,42,83,20,77,16,28,22,56,89,74,62,105,103,104,26,75,30,107,14,93,83,52,75,26,108,58,72,65,98,51,87,108,110,72,53,27,80,48,61,45,86,60,91,18,78,13,44,49,34,64,110,108,35,81,110,24,71,33,98,63,51,109,61,67,10,2,37,102,72,90,52,53,57,48,46,28,18,57,9,60,86,105,6,41,79,89,76,79,110,64,35,35,69,13,58,92,26,110,81,72,55,59,45,87,50,3,48,106,77,60,100,68,76,6,79,52,12,99,103,100,96,68,91,60,65,90,108,102,4,65,77,99,31,13,78,38,8,38,35,44,14,107,36,49,95,36,95,25,65,26,92,64,7,36,34,49,42,42,95,34,90,81,108,55,106,101,46,39,28,46,12,109,20,71,19,71,20,33,38,8,5,99,53,52,109,12,73,15,94,42,32,103,105,30,44,34,68,100,82,74,6,76,59,48,45,38,47,7,30,49,107,49,44,107,23,85,21,58,65,92,33,56,76,48,31,46,33,89,18,57,18,13,51,63,23,13,69,93,30,70,49,52,57,93,102,65,72,38,7,64,101,63,55,32,86,82,68,82,109,63,54,50,21,85,101,18,69,78,96,100,60,11,102,2,61,109,73,3,50,54,39,82,22,72,81,90,109,39,46,82,100,32,11,66,37,89,33,76,108,26,65,102,90,104,33,20,56,40,41,6,109,82,39,88,15,43,16,67,28,30,34,70,109,67,68,10,37,1,81,13,64,74,76,56,33,9,57,63,87,54]];
const crown=[[-120,259,19],[-113,269,16],[-95,320,19],[-93,340,149],[-66,248,-7],[-74,236,11],[-66,274,-9],[-66,289,24],[-73,292,62],[-61,304,110],[-57,334,-18],[-65,324,22],[-61,329,58],[-60,330,113],[-70,335,140],[-58,372,-19],[-57,368,15],[-55,373,62],[-51,371,115],[-59,362,139],[-55,414,-23],[-57,428,16],[-50,408,108],[-62,420,193],[-62,445,-5],[-61,445,16],[-13,261,250],[-42,289,36],[-23,290,210],[-22,284,247],[-26,293,267],[-6,347,-95],[-10,337,-58],[-26,336,-20],[-30,343,14],[-36,320,54],[-35,339,114],[-22,339,154],[-13,324,209],[-20,331,246],[-22,332,274],[-13,361,-101],[-20,376,-56],[-22,376,-15],[-20,375,15],[-24,383,67],[-34,372,114],[-28,365,145],[-12,390,210],[-13,369,246],[-22,360,268],[-29,417,-56],[-23,408,-18],[-20,412,18],[-17,417,74],[-22,413,111],[-16,415,154],[-26,408,200],[-21,409,236],[-13,445,-16],[-10,443,105],[27,165,-95],[26,168,-74],[27,200,-101],[21,198,-74],[22,206,-34],[32,247,-107],[33,236,-75],[35,287,33],[37,293,61],[38,281,101],[35,302,160],[12,337,-98],[19,333,-64],[19,338,-35],[38,316,57],[33,333,160],[30,323,208],[36,332,230],[18,370,-58],[18,372,-23],[21,378,15],[26,377,213],[18,376,240],[15,366,268],[20,421,-50],[7,412,-19],[22,410,19],[26,415,72],[18,421,98],[5,424,169],[14,423,186],[19,401,229],[3,445,-25],[49,160,-81],[58,199,-105],[67,254,-112],[71,244,-63],[64,252,-25],[71,246,151],[54,253,182],[49,270,-106],[58,274,-76],[75,281,-18],[70,292,18],[63,297,64],[68,288,108],[73,288,141],[81,345,-99],[72,329,-67],[56,343,-25],[70,314,27],[61,317,59],[73,331,111],[70,328,149],[55,327,183],[49,335,232],[74,362,-103],[71,375,-62],[67,366,-27],[68,387,28],[70,359,116],[70,385,162],[66,388,197],[74,400,-60],[76,409,-8],[59,413,23],[63,413,65],[66,407,100],[76,408,156],[72,403,193],[54,444,79],[97,252,-118],[107,245,-63],[101,230,-28],[106,254,25],[104,261,126],[101,254,142],[110,273,-103],[118,283,-64],[103,289,-21],[103,286,14],[94,289,63],[105,283,116],[102,282,142],[112,330,-92],[107,329,-67],[113,322,-38],[105,322,75],[98,328,108],[98,322,144],[107,370,-61],[96,382,-37],[94,392,32],[96,392,152],[97,402,-49],[92,406,63],[99,408,157],[92,402,197],[140,250,-64],[141,276,-92],[144,292,-69],[139,289,-30],[146,345,-95],[139,332,-66],[138,316,-39]];
function groveTree(scene:Scene,close:boolean){
 const shape=new Shape(),rand=random(34,29,2),scale=.018;
 if(close){
  const [xyz,idx]=trunk;
  shape.p=xyz.map(x=>x*scale);shape.i=idx.slice();
  VertexData.ComputeNormals(shape.p,shape.i,shape.n);
  for(let i=0;i<xyz.length;i+=3){
   shape.u.push(.56+.35*(.5+.5*Math.sin(xyz[i]*.12)),xyz[i+1]*.004);
   shape.c.push(.68,.65,.62,1);
  }
  // A few secondary branches replace fine twigs.
  for(let i=2;i<crown.length;i+=18){
   const [x,y,z]=crown[i].map(v=>v*scale);
   shape.tube([[0,2.9,0],[x*.6,y*.67+1,z*.6],[x,y,z]],[.065,.04,.011],4);
  }
 }else shape.tube([[0,-.1,0],[0,4,0],[.18,6,.34]],[.21,.14,.065],5);
 for(let i=0;i<crown.length;i+=close?1:6){
  const [x,y,z]=crown[i].map(v=>v*scale);
  const a=rand()*6.283,w=(close?.58:1.24)*(.76+.5*rand()),tilt=rand()-.5;
  shape.quad([x,y,z],[Math.cos(a)*w,tilt*w,Math.sin(a)*w],
   [-Math.sin(a)*w*.54,w*.72,Math.cos(a)*w*.54],[.005,.495,.01,.99],
   p=>unit([p[0],p[1]-4.2,p[2]-.72]),p=>.46+.52*smooth(2.2,8.3,p[1]));
 }
 return shape.mesh('woodland tree',scene);
}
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
 for(let n=0;n<8;n++){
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
export function createPlants(scene:Scene,root:TransformNode,land:Land,mats:{leaf:Material;frond:Material;grass:Material;stone:Material},low:boolean,ultra=false,pilot?:{material:Material;compare?:boolean}){
 const cold=region==='kashmir';
 const near=[[broadleaf(scene,1,9.5,4.6,low?64:120,1.30,ultra)],[ultra?groveTree(scene,true):broadleaf(scene,2,7,4.4,low?56:105,1.18,ultra)],[cold?conifer(scene,3,15,4.1,low?12:17,low?8:10):broadleaf(scene,3,13,4.0,low?64:120,1.35,ultra)],palmParts(scene,true)];
 const far=[[broadleaf(scene,1,9.5,4.6,18,2.5,ultra)],[ultra?groveTree(scene,false):broadleaf(scene,2,7,4.4,16,2.3,ultra)],[cold?conifer(scene,3,15,4.1,9,5):broadleaf(scene,3,13,4.0,18,2.5,ultra)],palmParts(scene,false)];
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
  
   if(gaps.some(f=>onFall(f,x,z)))continue;const h=land.height(x,z),town=land.town(x,z,p),want=mix(land.forest(x,z,h)*(ultra?.87:.72)+(ultra?.085:.05),p.d<200&&e<34?.40:.19,town);if(!avenue&&(q>want||town>.3&&street(x,z)<(q<.1?7.5:9))||avenue&&q>.55)continue;
   const slope=Math.abs(land.height(x+3,z)-h)+Math.abs(land.height(x,z+3)-h);if(slope>4.2)continue;
   const coast=cold?0:h<130?.24+.2*town:town>.2&&h<400?.12:.03,t=cold?kind<mix(.30,.72,smooth(600,1300,h))?2:kind<.86?0:1:kind<coast?3:kind<coast+(1-coast)*.42?0:kind<coast+(1-coast)*.72?1:2,s=(.62+size*.62)*(p.side>14&&p.side<31?.55:1)*(avenue?.72:1); // low growth where the overhead camera flies
   // An independent noise field varies the profile without changing placement.
   const spread=ultra&&t<3?noise(x/23,z/23,128):0;
   lists[t].push({x:x-cx,y:h-.15,z:z-cz,s,a,w:s*(1+spread*.52),d:s*(1-spread*.33),tall:s*(ultra?.72+.57*tint-.36*spread:.88+.25*tint),r:.66+.40*tint,g:.84+.22*size,b:.72+.3*(1-tint)});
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
    // The same instance pool follows the camera on every route.
    const solid:Spot[]=[];
    for(let k=0;k<count;k++){const px=i*G+r()*G,pz=j*G+r()*G,size=r(),s=ultra?.34+.58*size:.24+.62*size*size,a=r()*(ultra?6.283:3.14),t=r(),thick=noise(px/9,pz/9,37)*.6+noise(px/31,pz/31,38)*.4;if(r()>(ultra?.22+.68*smooth(-.23,.23,thick):.28+1.5*Math.max(0,thick+.12)))continue;const p=land.nearest(px,pz);if(outside(p.side,p.m)<3.7+t*1.6||land.wet(p,px,pz)||inYard(p.m,outside(p.side,p.m),0)||onRoad(px,pz,5)||Math.abs(outside(p.side,p.m)-27)<(land.town(px,pz,p)>.25?5:1.5)||onTerminus(p.m,p.side))continue;if(cold&&t<snowAt(p.y)*.93)continue;if(land.town(px,pz,p)>.35&&(t<.5||street(px,pz)<7.4))continue;const useBlades=!!pilot;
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
