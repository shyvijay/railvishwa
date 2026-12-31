import {clamp} from './noise';
// Atmospheric scattering: Rayleigh, Mie and ozone in a spherical shell, with the sun allowed
// below the horizon so that twilight is computed, not painted.
export type RGB=[number,number,number];
const RG=6360,RT=6460,BR=[5.802e-3,13.558e-3,33.1e-3],BM=5.2e-3,BO=[.65e-3,1.881e-3,.085e-3],TW=96,TH=32;
export const SKY_W=48,SKY_H=80;
const hit=(r:number,mu:number,R:number)=>{const b=r*mu,d=b*b-r*r+R*R;return d<0?-1:-b+Math.sqrt(d);};
const density=(h:number)=>[Math.exp(-h/8),Math.exp(-h/1.2),Math.max(0,1-Math.abs(h-25)/15)];
let table:Float32Array|undefined;
function build(){
 const out=new Float32Array(TW*TH*3);
 for(let j=0;j<TH;j++)for(let i=0;i<TW;i++){
  const r=RG+(j/(TH-1))**2*100+.01,mu=-.3+1.3*(i/(TW-1))**2,od=[0,0,0],L=hit(r,mu,RT),n=40,b=r*mu;
  const occ=mu<0?clamp((Math.sqrt(r*r-b*b)-RG+6)/12):1;
  for(let k=0;k<n;k++){const t0=L*(k/n)**1.6,t1=L*((k+1)/n)**1.6,t=(t0+t1)/2,d=density(Math.max(0,Math.sqrt(r*r+t*t+2*r*mu*t)-RG));for(let c=0;c<3;c++)od[c]+=d[c]*(t1-t0);}
  for(let c=0;c<3;c++)out[(j*TW+i)*3+c]=occ*Math.exp(-(BR[c]*od[0]+BM*1.1*od[1]+BO[c]*od[2]));
 }
 return out;
}
export function transmittance(hkm:number,mu:number):RGB{
 const T=table??=build(),u=Math.sqrt(clamp((mu+.3)/1.3))*(TW-1),v=Math.sqrt(clamp(hkm/100))*(TH-1),i=Math.min(TW-2,u|0),j=Math.min(TH-2,v|0),a=u-i,b=v-j;
 const at=(x:number,y:number,c:number)=>T[(y*TW+x)*3+c];
 return [0,1,2].map(c=>(at(i,j,c)*(1-a)+at(i+1,j,c)*a)*(1-b)+(at(i,j+1,c)*(1-a)+at(i+1,j+1,c)*a)*b) as RGB;
}
export type Sky={data:Float32Array;up:RGB;down:RGB;sun:RGB};
/** Radiance for a sun of unit strength, by azimuth from the sun and signed-square-root elevation. */
export function computeSky(elevation:number,hkm=.4):Sky{const work=skySteps(elevation,hkm);for(;;){const r=work.next();if(r.done)return r.value;}}
/** The same, one row at a time, so a slow phone never drops a frame for it. */
export function* skySteps(elevation:number,hkm=.4):Generator<void,Sky>{
 const data=new Float32Array(SKY_W*SKY_H*4),r0=RG+hkm,sx=Math.cos(elevation),sy=Math.sin(elevation),up:RGB=[0,0,0],steps=16;
 const fill=Math.exp(Math.min(0,elevation+.02)*38);
 for(let j=0;j<SKY_H;j++){
  const v=(j+.5)/SKY_H*2-1,el=Math.sign(v)*v*v*Math.PI/2,e=Math.max(el,.004),dy=Math.sin(e),ce=Math.cos(e);
  for(let i=0;i<SKY_W;i++){
   const az=(i+.5)/SKY_W*Math.PI,dx=ce*Math.cos(az),nu=clamp(dx*sx+dy*sy,-1,1),pr=.0597*(1+nu*nu),g=.78,pm=.1194*(1-g*g)*(1+nu*nu)/((2+g*g)*Math.pow(1+g*g-2*g*nu,1.5));
   const L=hit(r0,dy,RT),od=[0,0,0],c3=[0,0,0];
   for(let k=0;k<steps;k++){
    const t0=L*(k/steps)**2,t1=L*((k+1)/steps)**2,t=(t0+t1)/2,ds=t1-t0,r=Math.sqrt(r0*r0+t*t+2*r0*dy*t),h=Math.max(0,r-RG),d=density(h);
    const tr=transmittance(h,(dx*t*sx+(r0+dy*t)*sy)/r),ms=transmittance(h,Math.max(.02,sy+.12));
    for(let c=0;c<3;c++){const o=BR[c]*(od[0]+d[0]*ds/2)+BM*1.1*(od[1]+d[1]*ds/2)+BO[c]*(od[2]+d[2]*ds/2);c3[c]+=Math.exp(-o)*ds*((BR[c]*d[0]*pr+BM*d[1]*pm)*tr[c]+(BR[c]*d[0]+BM*d[1])*.0279*ms[c]*fill);}
    for(let c=0;c<3;c++)od[c]+=d[c]*ds;
   }
   const p=(j*SKY_W+i)*4;for(let c=0;c<3;c++)data[p+c]=c3[c];data[p+3]=1;
   if(el>0){const w=dy*Math.abs(v)*Math.PI*2/SKY_H*ce*Math.PI/SKY_W*2;for(let c=0;c<3;c++)up[c]+=c3[c]*w;}
  }
  yield;
 }
 const sun=transmittance(hkm,sy).map(t=>t*clamp((elevation*57.3+.9)/1.4)) as RGB,ground=[.16,.15,.10];
 return {data,up,sun,down:ground.map((g,c)=>g*(up[c]+sun[c]*Math.max(0,sy))) as RGB};
}
