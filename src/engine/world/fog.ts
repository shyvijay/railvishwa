import {Constants,Effect,Mesh,ShaderMaterial,VertexBuffer,VertexData,type Scene,type TransformNode} from '@babylonjs/core';
import {metersAtKm} from '../railway/geography';
import {stationGap} from './stations';
import {line,chosen} from '../railway/active';
import {smooth,mix} from './noise';
// Fog that can be switched on, the engine's headlight beam and the glow around lamps.
// It is a visual effect, never a report of the real weather.
/** Height over which the layer thins to a third, in metres. */
export const LAYER=42;
const GHATS=(chosen?line.ghats.map(([a,b])=>[a-3,a+3,b-1,b+5]):[[58,66,98,108]]).map(g=>g.map(metersAtKm)),CITY=metersAtKm(132);
/** How far into the city, whose lamps tint the fog after dark. */
export const cityAt=(m:number)=>chosen?line.city.reduce((v,[a,b])=>Math.max(v,smooth(a*1000-2000,a*1000+2000,m)*(1-smooth(b*1000-2000,b*1000+2000,m))),0):smooth(CITY,CITY+4000,m);
/** Thickness beside the track per metre: thickest in the ghats, thinner in town so that stations can be seen. */
export function fogAt(m:number){const ghats=GHATS.reduce((v,g)=>Math.max(v,smooth(g[0],g[1],m)*(1-smooth(g[2],g[3],m))),0),city=cityAt(m);const near=stationGap(m);
 return mix(mix(mix(.0044,.0066,ghats),.0050,city),mix(.0036,.0050,city),1-smooth(150,700,near));}
/** Share of light that gets through from one point to another, `y` above the train's track. The shaders use the same sum. */
export function clearness(density:number,eyeY:number,y:number,distance:number){const h=(v:number)=>Math.min(1.6,Math.exp(-(v-6)/LAYER));return Math.exp(-density*distance*(h(eyeY)+4*h((eyeY+y)/2)+h(y))/6);}
/** Where a ray enters and leaves the headlight's cone, in lamp space with the beam along +z. Undefined if it misses. */
export function throughBeam(q:number[],d:number[],reach:number):[number,number]|undefined{
 const A=d[0]**2+d[1]**2-SPREAD*d[2]**2,B=q[0]*d[0]+q[1]*d[1]-SPREAD*q[2]*d[2],C=q[0]**2+q[1]**2-SPREAD*q[2]**2,k=B*B-A*C;if(k<=0||Math.abs(A)<1e-9)return;
 const s=Math.sqrt(k),r0=(-B-s)/A,r1=(-B+s)/A,lo=Math.min(r0,r1),hi=Math.max(r0,r1),a=Math.max(0,A>0?lo:d[2]>0?hi:-1e9),b=Math.min(reach,A>0?hi:d[2]>0?1e9:lo);return b>a&&q[2]+d[2]*(a+b)/2>0?[a,b]:undefined;}
/** Squared tangent of the beam's half angle, how far it dips per metre, and the height of the lamp. */
export const SPREAD=.022,DIP=.022,LAMP_Y=3.73;
/** Where the lamps are, which way they shine and how far behind them the beam would meet in one point, so that it leaves the nose as wide as the lamps stand apart. */
export type Headlamp={x:number;y:number;z:number;/** The engine's heading and climb, in the viewer's frame. */yaw:number;pitch:number;back:number};
/** A point as the lamp sees it: to its right, above its axis, and ahead along it. The shader does the same. */
export function toLamp(l:Headlamp,x:number,y:number,z:number):[number,number,number]{const a=x-l.x,b=z-l.z,s=Math.sin(l.yaw),c=Math.cos(l.yaw),ahead=a*s+b*c;return [a*c-b*s,y-l.y-(Math.tan(l.pitch)-DIP)*ahead,ahead+l.back];}
const f=(n:number)=>n.toFixed(4);
/** Needs uLamp (the headlight's place and how far back its beam meets), uWay (sine and cosine of its heading, its slope), uAir (time, mist, headlight, nose), uFog (density, inside the train, beam in the air, metres to the portal inside a tunnel) and uFogC (colour, brightening towards the sun). */
export const FOG_GLSL=`
float fogLayer(float y){return min(1.6,exp(-(y-6.)/${f(LAYER)}));}
float fogClear(float eye,float y,float dist){return exp(-uFog.x*dist*(fogLayer(eye)+4.*fogLayer((eye+y)*.5)+fogLayer(y))/6.);}
vec3 fogColour(vec3 d,vec3 sun){return uFogC.rgb*(1.+.10*clamp(d.y*4.,0.,1.)+uFogC.w*pow(max(dot(d,sun),0.),10.));}
// Light from the headlight, scattered towards the eye along the part of the ray that crosses its beam.
vec3 beamLight(vec3 o,vec3 d,float dist){
 float power=uAir.z*uFog.z;if(power<=0.)return vec3(0.);
 vec3 w=o-uLamp.xyz,q=vec3(w.x*uWay.y-w.z*uWay.x,w.y,w.x*uWay.x+w.z*uWay.y),e=vec3(d.x*uWay.y-d.z*uWay.x,d.y,d.x*uWay.x+d.z*uWay.y);q.y-=uWay.z*q.z;e.y-=uWay.z*e.z;q.z+=uLamp.w;
 float A=dot(e.xy,e.xy)-${f(SPREAD)}*e.z*e.z,B=dot(q.xy,e.xy)-${f(SPREAD)}*q.z*e.z,C=dot(q.xy,q.xy)-${f(SPREAD)}*q.z*q.z,k=B*B-A*C;if(k<=0.||abs(A)<1e-7)return vec3(0.);
 float s=sqrt(k),r0=(-B-s)/A,r1=(-B+s)/A,lo=min(r0,r1),hi=max(r0,r1);
 float a=max(0.,A>0.?lo:(e.z>0.?hi:-1e5)),b=min(min(dist,400.),A>0.?hi:(e.z>0.?1e5:lo));
 // Nothing shines behind the lamps themselves.
 float front=(uLamp.w-q.z)/(abs(e.z)<1e-5?1e-5:e.z);if(e.z>0.)a=max(a,front);else b=min(b,front);
 if(b<=a||q.z+e.z*(a+b)*.5<=0.)return vec3(0.);
 vec3 m=q+e*(a+b)*.5;float edge=dot(m.xy,m.xy)/(${f(SPREAD)}*m.z*m.z+1e-4),along=dot(q,e),h=sqrt(max(dot(q,q)-along*along,0.)+30.);
 float sum=(atan((b+along)/h)-atan((a+along)/h))/h;
 // From the cab the lamp is out of sight above, so the beam only shows further ahead. From outside, the eye makes up for some of the fall-off.
 sum*=mix(1.3+h*.11,.55*smoothstep(6.,60.,m.z),uFog.y);
 // A viewer who stands in the beam sees the lamps, not a white wall; and from outside the shaft never hides what is behind it.
 float eyes=q.z>0.?smoothstep(.5,3.5,dot(q.xy,q.xy)/(${f(SPREAD)}*q.z*q.z+1e-3)):1.;
 float light=power*sum*pow(max(0.,1.-edge),mix(1.5,2.4,uFog.y))*(.55+1.5*pow(max(0.,-e.z),4.))*exp(-uFog.x*(a+length(m)*.6))*mix(mix(.06,1.,eyes),1.,uFog.y);
 light=mix(light/(1.+light*2.2),light,uFog.y);return vec3(1.,.88,.66)*light;}
`;
Effect.ShadersStore.railGlowVertexShader=`precision highp float;attribute vec3 position;attribute vec2 uv;attribute vec4 color;uniform mat4 view;uniform mat4 projection;varying vec2 vUv;varying vec3 vC;
void main(){vUv=uv;vC=color.rgb;vec4 c=view*vec4(position,1.);float l=length(c.xyz);c.xyz*=max(.2,1.-min(1.2,l*.3)/max(l,.01));c.xy+=uv*color.a;gl_Position=projection*c;}`;
Effect.ShadersStore.railGlowFragmentShader=`precision highp float;varying vec2 vUv;varying vec3 vC;void main(){float d=dot(vUv,vUv);if(d>1.)discard;float g=(.10*exp(-d*4.5)+.9/(1.+260.*d))*(1.-d)*(1.-d);gl_FragColor=vec4(vC*g,1.);}`;
type Lamp={x:number;y:number;z:number;/** Way it faces. A station lamp has none: it shines down. */fx:number;fz:number;kind:number};
/** Colour, strength and radius of the glow, by kind. */
const KINDS:{c:[number,number,number];power:number;size:number}[]=[{c:[1,.90,.68],power:2.6,size:3.0},{c:[1,.86,.60],power:.75,size:2.2},{c:[.12,1,.48],power:1.5,size:1.5},{c:[1,.62,.08],power:1.5,size:1.5},{c:[1,.07,.04],power:1.5,size:1.5},{c:[1,.93,.78],power:.8,size:3.4},{c:[1,.72,.38],power:.62,size:2.1}];
export const HEADLIGHT=0,STATION=1,GREEN=2,YELLOW=3,RED=4,CLOCK=5,STREET=6;
/** The middle of a small mesh, for every instance of it, with the way its front points. `front` is +1 or -1 along local z, or 0. */
export function lampsOf(mesh:Mesh,kind:number,front:number):Lamp[]{
 const p=mesh.getVerticesData(VertexBuffer.PositionKind),store=(mesh as unknown as {_thinInstanceDataStorage?:{matrixData:Float32Array|null}})._thinInstanceDataStorage?.matrixData;if(!p||!store||!mesh.isEnabled())return [];
 const c=[0,0,0];for(let i=0;i<p.length;i++)c[i%3]+=p[i]/(p.length/3);
 return Array.from({length:mesh.thinInstanceCount},(_,i)=>place(store,i,c[0],c[1],c[2],kind,front,mesh.position.x,mesh.position.y,mesh.position.z));
}
function place(m:Float32Array,i:number,x:number,y:number,z:number,kind:number,front:number,ox=0,oy=0,oz=0):Lamp{const k=i*16,l=Math.hypot(m[k+8],m[k+10])||1;return {x:m[k]*x+m[k+4]*y+m[k+8]*z+m[k+12]+ox,y:m[k+1]*x+m[k+5]*y+m[k+9]*z+m[k+13]+oy,z:m[k+2]*x+m[k+6]*y+m[k+10]*z+m[k+14]+oz,fx:front*m[k+8]/l,fz:front*m[k+10]/l,kind};}
/** Headlights of other trains, already in the viewer's own space. */
export type Beacon={matrix:Float32Array;count:number;at:[number,number,number][]};
export function createGlow(scene:Scene,root:TransformNode){
 const CAP=640,mesh=new Mesh('lamp glow',scene),pos=new Float32Array(CAP*12),col=new Float32Array(CAP*16),uv=new Float32Array(CAP*8),idx:number[]=[];
 for(let i=0;i<CAP;i++){[-1,-1,-1,1,1,1,1,-1].forEach((v,j)=>uv[i*8+j]=v);idx.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);}
 const d=new VertexData();d.positions=pos;d.uvs=uv;d.colors=col;d.indices=idx;d.applyToMesh(mesh,true);mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.hasVertexAlpha=true;
 const m=new ShaderMaterial('lamp glow',scene,'railGlow',{attributes:['position','uv','color'],uniforms:['view','projection'],needAlphaBlending:true});m.alphaMode=Constants.ALPHA_ADD;m.backFaceCulling=false;m.disableDepthWrite=true;mesh.material=m;
 let fixed:Lamp[]=[],wait=0;
 return {mesh,/** How many lamps glowed in the last frame. */count:0,
  /** `density` is the fog, `dusk` how dark it is, `lens` the signal and station lamps under the world root. */
  update(eye:{x:number;y:number;z:number},density:number,dusk:number,lens:()=>[Mesh,number,number][],beacons:Beacon[],own?:Lamp[]){
   if(density<=0&&dusk<.05){mesh.setEnabled(false);this.count=0;return;}
   const c=Math.cos(root.rotation.y),s=Math.sin(root.rotation.y);
   if(--wait<0){wait=20;fixed=lens().flatMap(([mesh,kind,front])=>lampsOf(mesh,kind,front)).filter(l=>l.kind!==STREET||Math.hypot(l.x*c+l.z*s+root.position.x-eye.x,-l.x*s+l.z*c+root.position.z-eye.z)<460);}
   const haze=Math.min(1,density/.003),strength=mix(.16,1,haze)*mix(.42,1,dusk);let n=0;
   const put=(l:Lamp)=>{const dx=eye.x-l.x,dy=eye.y-l.y,dz=eye.z-l.z,r=Math.hypot(dx,dy,dz);if(n>=CAP||r>1500||r<1.5)return;const k=KINDS[l.kind],face=l.kind===STATION?1-smooth(.02,.16,dy/r):l.kind===STREET?1:smooth(-.05,.55,(dx*l.fx+dz*l.fz)/r); // station lamps hang under roofs, so not from above
    // Scattered light carries further than the lamp's own outline does.
    const through=Math.exp(-density*r*.62),a=k.power*strength*face*through*mix(.45,1,smooth(15,90,r));if(a<.004)return;const size=k.size*mix(.45,1,haze)*(1+r*.0085);
    for(let j=0;j<4;j++){pos.set([l.x,l.y,l.z],(n*4+j)*3);col.set([k.c[0]*a,k.c[1]*a,k.c[2]*a,size],(n*4+j)*4);}n++;};
   own?.forEach(put);for(const b of beacons)for(let i=0;i<b.count;i++)for(const [x,y,z] of b.at)put(place(b.matrix,i,x,y,z,HEADLIGHT,1));
   for(const l of fixed)put({...l,x:l.x*c+l.z*s+root.position.x,y:l.y+root.position.y,z:-l.x*s+l.z*c+root.position.z,fx:l.fx*c+l.fz*s,fz:-l.fx*s+l.fz*c});
   mesh.setEnabled(n>0);this.count=n;if(!n)return;col.fill(0,n*16);mesh.updateVerticesData(VertexBuffer.PositionKind,pos);mesh.updateVerticesData(VertexBuffer.ColorKind,col);
  }};
}
export type FogLight={up:number[];direct:number[];down:number[];colour:number[];toward:number};
/** Fog spreads the sunlight: soft shade, a brighter sky from every side, and a colour of its own. */
export function soften(up:number[],direct:number[],down:number[],elevation:number):FogLight{
 const high=Math.max(.14,Math.sin(elevation*Math.PI/180)),grey=(up[0]+up[1]+up[2])/3;
 const u=up.map((v,i)=>mix(v,grey,.35)*.80+direct[i]*.30*high),colour=u.map(v=>v*.60);
 return {up:u,direct:direct.map(v=>v*.16),down:down.map(v=>v*.75),colour,toward:.9*smooth(-2,6,elevation)};
}
