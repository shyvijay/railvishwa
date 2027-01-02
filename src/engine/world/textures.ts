import {RawTexture,Texture,Constants,type Scene} from '@babylonjs/core';
import {clamp,mix,noise,fbm,random} from './noise';
// Every texture is painted here from numbers: nothing to download or licence.
function texture(scene:Scene,name:string,px:Uint8Array,w:number,h:number,clampV=false){
 const t=RawTexture.CreateRGBATexture(px,w,h,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE);t.name=name;t.anisotropicFilteringLevel=8;
 t.wrapU=Constants.TEXTURE_WRAP_ADDRESSMODE;t.wrapV=clampV?Constants.TEXTURE_CLAMP_ADDRESSMODE:Constants.TEXTURE_WRAP_ADDRESSMODE;return t;
}
/** R: soft noise. G, B: its slope, for bumps. A: a second, finer noise. */
export function noiseTexture(scene:Scene){
 const S=256,h=new Float32Array(S*S),f=new Float32Array(S*S),px=new Uint8Array(S*S*4);
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){let v=0,w=0,a=1;for(let o=0,p=8;o<5;o++,p*=2){v+=noise(x/S*p,y/S*p,o+1,p)*a;w+=noise(x/S*p*2,y/S*p*2,o+21,p*2)*a;a*=.55;}h[y*S+x]=v;f[y*S+x]=w;}
 const at=(x:number,y:number)=>h[((y+S)%S)*S+(x+S)%S];
 for(let y=0;y<S;y++)for(let x=0;x<S;x++)px.set([h[y*S+x]*150+128,(at(x-1,y)-at(x+1,y))*620+128,(at(x,y-1)-at(x,y+1))*620+128,f[y*S+x]*150+128].map(v=>clamp(Math.round(v),0,255)),(y*S+x)*4);
 return texture(scene,'noise',px,S,S);
}
type Paint=(u:number,v:number)=>[number,number,number]|null;
function stamp(px:Uint8Array,S:number,H:number,cx:number,cy:number,r:number,angle:number,x0:number,x1:number,paint:Paint){
 const c=Math.cos(angle),s=Math.sin(angle);
 for(let y=Math.max(0,cy-r|0);y<Math.min(H,cy+r+1);y++)for(let x=Math.max(x0,cx-r|0);x<Math.min(x1,cx+r+1);x++){const dx=(x-cx)/r,dy=(y-cy)/r,p=paint(dx*c+dy*s,-dx*s+dy*c);if(p){const i=(y*S+x)*4;px[i]=p[0];px[i+1]=p[1];px[i+2]=p[2];px[i+3]=255;}}
}
/** Left half: a spray of leaves with holes. Right half: bark. */
export function leafTexture(scene:Scene){
 const S=512,H=256,px=new Uint8Array(S*H*4),r=random(3,5,9);for(let i=0;i<S*H;i++)px.set([74,98,44,0],i*4);
 // Twigs carry pairs of leaves, so the sky shows between them.
 for(let n=0;n<46;n++){const q=Math.sqrt(r())*.80,a=r()*6.283,x0=128+Math.cos(a)*q*92,y0=128+Math.sin(a)*q*92,dir=a+(r()-.5)*2.2,l=mix(.55,1.05,n/46)*(.85+r()*.3),warm=r();
  for(let k=0;k<9;k++){const t=k*4.9,side=k%2?1:-1,cx=x0+Math.cos(dir)*t+Math.cos(dir+side*1.2)*6,cy=y0+Math.sin(dir)*t+Math.sin(dir+side*1.2)*6;if(Math.hypot(cx-128,cy-128)>116)continue;
   stamp(px,S,H,cx,cy,7+r()*3.4,dir+side*(.7+r()*.5),0,250,(u,v)=>{const w=.42*(1-u*u);if(Math.abs(v)>w)return null;const e=l*(Math.abs(v)<.06?1.2:1-Math.abs(v)*.4)*(.9+u*.12);return [(92+warm*34)*e,(134+warm*12)*e,(50+warm*8)*e].map(c=>clamp(c,0,255)) as [number,number,number];});}}
 for(let y=0;y<H;y++)for(let x=262;x<S;x++){const k=.62+.5*fbm(x/14,y/70,4,71)+.2*noise(x/3,y/9,72);px.set([112*k,96*k,78*k].map(c=>clamp(Math.round(c),0,255)).concat(255),(y*S+x)*4);}
 return texture(scene,'leaves',px,S,H,true);
}
export function frondTexture(scene:Scene){
 const S=256,H=128,px=new Uint8Array(S*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<S;x++){const u=x/S,v=Math.abs(y/H-.5)*2,long=Math.pow(Math.sin(Math.min(1,u*1.04+.06)*Math.PI),.55),blade=((x*.105-v*3.4)%1+1)%1,on=v<.05||(v<long*.96&&blade<.62&&u>.04),k=.72+.4*blade+.15*u;px.set([96*k,116*k,48*k,on?255:0].map(c=>clamp(Math.round(c),0,255)),(y*S+x)*4);}
 return texture(scene,'fronds',px,S,H,true);
}
export function grassTexture(scene:Scene,ultra=false){
 const S=256,H=128,px=new Uint8Array(S*H*4),r=random(8,2,4);for(let i=0;i<S*H;i++)px.set([104,112,54,0],i*4);
 for(let n=0;n<60;n++){const x0=mix(6+r()*244,128,.12),bend=(x0-128)*.2+(r()-.5)*50,tall=H*(.35+r()*.62),w=1.1+r()*1.1,l=.7+r()*.45,dry=r();
  // Keep the outer blades short and bend them inward before they hit the atlas edge.
  const height=ultra?tall*(1-.56*Math.pow(Math.abs(x0-128)/128,2)):tall;
  const arc=ultra?clamp(bend,4-x0,S-5-x0):bend;
  for(let y=0;y<height;y++){const t=y/height,x=x0+arc*t*t,half=ultra?w*1.32*(1-t*t):w*(1-t*.9);for(let i=Math.floor(x-half);i<=x+half;i++){if(i<1||i>S-2)continue;const k=l*(.42+.62*t);px.set([mix(92,158,dry*dry)*k,mix(126,146,dry)*k,mix(54,82,dry)*k,255].map(c=>clamp(Math.round(c),0,255)),(y*S+i)*4);}}}
 return texture(scene,'grass',px,S,H,true);
}
export function stoneTexture(scene:Scene){
 const S=256,n=22,px=new Uint8Array(S*S*4),pts:number[][]=[];const r=random(1,1,33);for(let j=0;j<n;j++)for(let i=0;i<n;i++)pts.push([(i+.15+r()*.7)/n*S,(j+.15+r()*.7)/n*S,.55+r()*.6,r()]);
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){const ci=x/S*n|0,cj=y/S*n|0;let a=1e9,b=1e9,p=pts[0];for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){const q=pts[((cj+dj+n)%n)*n+(ci+di+n)%n],dx=Math.abs(q[0]-x),dy=Math.abs(q[1]-y),d=Math.hypot(Math.min(dx,S-dx),Math.min(dy,S-dy));if(d<a){b=a;a=d;p=q;}else if(d<b)b=d;}
  const k=p[2]*clamp((b-a)/3.2,.22,1)*(1.1-(a/S*n)*.35),tone=p[3];px.set([mix(118,142,tone)*k,mix(114,126,tone)*k,mix(110,108,tone)*k].map(c=>clamp(Math.round(c),0,255)).concat(255),(y*S+x)*4);}
 return texture(scene,'ballast stones',px,S,S);
}
/** One storey and one window bay per repeat; alpha marks the glass so it can light up at night. */
/** One concrete sleeper seen from above: rust where the rails sit, oil between them, clips and chipped ends. */
export function sleeperTexture(scene:Scene){
 const W=256,H=32,px=new Uint8Array(W*H*4);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const u=(x+.5)/W,d=Math.abs(u-.5)*2.7,v=y/H,g=.80+.34*fbm(u*22,v*4,4,91)+.08*noise(x/2,y/2,92),rust=Math.exp(-(((d-.838)/.17)**2)),oil=1-clamp((d-.12)/.45),e=Math.max(0,d-1.24)*3;
  let c=[150,142,130].map(q=>q*g*(1-.30*oil)*(1-e));c=[mix(c[0],104*g,rust*.72),mix(c[1],70*g,rust*.72),mix(c[2],50*g,rust*.72)];if((Math.abs(d-.71)<.05||Math.abs(d-.965)<.05)&&v>.25&&v<.75)c=[46,38,34];
  px.set(c.map(q=>clamp(Math.round(q),0,255)).concat(255),(y*W+x)*4);}
 return texture(scene,'sleeper',px,W,H,true);
}
/** Corrugated roof sheets: ridges run down the slope, with lap joints, dirt in the troughs and some rust. */
export function sheetTexture(scene:Scene){
 const S=256,px=new Uint8Array(S*S*4),tile=(x:number,y:number,p:number,seed:number)=>noise(x/S*p,y/S*p,seed,p);
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){const wave=Math.sin(y/S*Math.PI*2*12),n=.5+tile(x,y,4,61)+.5*tile(x,y,9,62),row=Math.floor(y/S*2),rust=clamp((tile(x,y,3,63)+.6*tile(x,y,17,64)-.10)*2.2)*.2,lap=x%128<3||y%128<3?.72:1,g=(.84+.13*wave)*(.86+.16*n)*(row?1:.93)*lap;
  px.set([mix(150,122,rust)*g,mix(156,86,rust)*g,mix(156,62,rust)*g].map(c=>clamp(Math.round(c),0,255)).concat(255),(y*S+x)*4);}
 return texture(scene,'corrugated sheet',px,S,S);
}
export function facadeTexture(scene:Scene){
 const S=128,px=new Uint8Array(S*S*4);
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){const u=x/S,v=y/S,g=.93+.1*fbm(u*9,v*9,3,81)-(v<.05?.22:0)-(v>.05&&v<.09?.08:0);let c=[222*g,216*g,204*g,0];
  const frame=u>.22&&u<.78&&v>.30&&v<.80,glass=u>.26&&u<.74&&v>.34&&v<.76&&Math.abs(u-.5)>.018;if(frame)c=[150,146,138,0];if(glass){const k=.8+.5*v;c=[52*k,62*k,70*k,255];}if(u>.18&&u<.82&&v>.82&&v<.87)c=[190,184,172,0];if(u>.18&&u<.82&&v>.79&&v<=.82)c=[92,90,86,0];if(u>.2&&u<.8&&v>.12&&v<.29&&(x%8<2||v>.27))c=[108,106,104,0];
  px.set(c.map(q=>clamp(Math.round(q),0,255)),(y*S+x)*4);}
 return texture(scene,'facade',px,S,S);
}
export function tileTexture(scene:Scene,[r,g,b]=[158,84,60]){
 const S=64,px=new Uint8Array(S*S*4);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const w=.5+.5*Math.cos(x/S*Math.PI*8),row=(y%16)/16,k=.55+.35*w+.2*row+.12*noise(x/9,y/9,91,0);px.set([r*k,g*k,b*k,255].map(c=>clamp(Math.round(c),0,255)),(y*S+x)*4);}
 return texture(scene,'roof tiles',px,S,S);
}
/** Rough-hewn blocks in staggered rows, as on the old ghat portals. */
export function masonryTexture(scene:Scene){
 const S=256,px=new Uint8Array(S*S*4),row=32,wide=64;for(let y=0;y<S;y++)for(let x=0;x<S;x++){const j=Math.floor(y/row),sx=(x+(j%2)*wide/2)%S,i=Math.floor(sx/wide),u=sx%wide,v=y%row,edge=Math.min(u,wide-u,v,row-v),tone=.80+.34*(Math.abs(Math.sin(i*12.9898+j*78.233)*43758.5453)%1),k=(edge<2?.55:edge<4?.85:1)*tone*(.82+.36*noise(x/7,y/7,17,0))*(v<6?.94:1);px.set([128*k,117*k,103*k,255].map(c=>clamp(Math.round(c),0,255)),(y*S+x)*4);}
 return texture(scene,'masonry',px,S,S);
}
