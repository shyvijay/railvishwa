import {MaterialPluginBase,StandardMaterial,Color3,ImageProcessingConfiguration,RawTexture,Texture,Constants,ToHalfFloat,type Scene,type BaseTexture,type UniformBuffer,type MaterialDefines} from '@babylonjs/core';
import {SKY_W,SKY_H,type Sky} from './sky';
import {FOG_GLSL} from './fog';
// Shared look for every surface: linear colour, sky-coloured haze with distance, valley mist,
// and the procedural ground. It plugs into Babylon's standard material, so lights and
// shadows stay the engine's own.
export type Kind='solid'|'gloss'|'ground'|'leaf'|'grass'|'stone'|'facade'|'paint'|'steel'|'pane'|'cloth';
const KINDS:Kind[]=['solid','gloss','ground','leaf','grass','stone','facade','paint','steel','pane','cloth'];
export type Air={noise:BaseTexture;sky:RawTexture;x:number;y:number;z:number;cos:number;sin:number;sunX:number;sunZ:number;sunR:number;sunG:number;sunB:number;time:number;emit:number;mist:number;lamps:number;beam:number;nose:number;/** Up to two tunnels near the viewer, as portal planes: x, z and the way in. */bores:number[][];/** Track height at each of those portals. */sills:number[];wave:number;/** Fog per metre, 0 when clear. */fog:number;fogColour:number[];/** 1 while the viewer sits inside the train, whose rooms stay clear. */inside:number;/** How visible the headlight's beam is in the air. */shaft:number;/** Metres from the camera to the nearest portal while it is inside a tunnel. */deep:number;config:ImageProcessingConfiguration};
export function createAir(scene:Scene,noise:BaseTexture):Air{
 const sky=new RawTexture(new Uint16Array(SKY_W*SKY_H*4),SKY_W,SKY_H,Constants.TEXTUREFORMAT_RGBA,scene,false,false,Texture.BILINEAR_SAMPLINGMODE,Constants.TEXTURETYPE_HALF_FLOAT);
 sky.wrapU=sky.wrapV=Constants.TEXTURE_CLAMP_ADDRESSMODE;const config=new ImageProcessingConfiguration();config.isEnabled=false;
 return {noise,sky,x:0,y:0,z:0,cos:1,sin:0,sunX:1,sunZ:0,sunR:0,sunG:0,sunB:0,time:0,emit:0,mist:0,lamps:0,beam:0,nose:29.6,bores:[0,1,2,3].map(()=>[0,0,0,0]),sills:[0,0,0,0],wave:0,fog:0,fogColour:[0,0,0,0],inside:1,shaft:0,deep:0,config};
}
export function uploadSky(air:Air,sky:Sky,floor:number[]){const out=new Uint16Array(sky.data.length);for(let i=0;i<out.length;i++)out[i]=ToHalfFloat(sky.data[i]+(i%4===3?0:floor[i%4]));air.sky.update(out);}
export const SKY_GLSL=`
vec3 skyColor(vec3 d){float h=length(d.xz)+1e-5;float a=atan(abs(d.x*uSunA.y-d.z*uSunA.x),dot(d.xz,uSunA.xy))/3.14159265;float e=asin(clamp(d.y,-1.,1.))/1.5707963;return texture2D(uSkyT,vec2(a*.98+.01,.5+.5*sign(e)*sqrt(abs(e)))).rgb;}
`;
const BORES=['uBoreA','uBoreB','uBoreC','uBoreD'];
class LookPlugin extends MaterialPluginBase{
 constructor(m:StandardMaterial,private air:Air,private kind:number,private bored:boolean){super(m,'RailLook',200,{LOOK:0,BORED:0});this._enable(true);}
 override prepareDefines(defines:MaterialDefines){const d=defines as unknown as {LOOK:number;BORED:number};d.LOOK=this.kind;d.BORED=this.bored?1:0;}
 override getClassName(){return 'RailLook';}
 override getSamplers(s:string[]){s.push('uNoiseT','uSkyT');}
 override getUniforms(){return {ubo:[{name:'uWorld',size:4,type:'vec4'},{name:'uSunA',size:4,type:'vec4'},{name:'uSunC',size:4,type:'vec4'},{name:'uAir',size:4,type:'vec4'},...BORES.map(name=>({name,size:4,type:'vec4'})),{name:'uWave',size:4,type:'vec4'},{name:'uSill',size:4,type:'vec4'},{name:'uFog',size:4,type:'vec4'},{name:'uFogC',size:4,type:'vec4'}],vertex:'uniform vec4 uAir;',fragment:'uniform vec4 uWorld;uniform vec4 uSunA;uniform vec4 uSunC;uniform vec4 uAir;uniform vec4 uBoreA;uniform vec4 uBoreB;uniform vec4 uBoreC;uniform vec4 uBoreD;uniform vec4 uWave;uniform vec4 uSill;uniform vec4 uFog;uniform vec4 uFogC;'};}
 override bindForSubMesh(u:UniformBuffer){const a=this.air;u.updateFloat4('uWorld',a.x,a.z,a.cos,a.sin);u.updateFloat4('uSunA',a.sunX,a.sunZ,a.y,a.emit);u.updateFloat4('uSunC',a.sunR,a.sunG,a.sunB,a.lamps);u.updateFloat4('uAir',a.time,a.mist,a.beam,a.nose);BORES.forEach((n,i)=>u.updateFloat4(n,a.bores[i][0],a.bores[i][1],a.bores[i][2],a.bores[i][3]));u.updateFloat4('uWave',a.wave,0,0,0);u.updateFloat4('uSill',a.sills[0],a.sills[1],a.sills[2],a.sills[3]);u.updateFloat4('uFog',a.fog,a.inside,a.shaft,a.deep);u.updateFloat4('uFogC',a.fogColour[0],a.fogColour[1],a.fogColour[2],a.fogColour[3]);u.setTexture('uNoiseT',a.noise);u.setTexture('uSkyT',a.sky);}
 override getCustomCode(type:string):Record<string,string>|null{
  if(type==='vertex')return {CUSTOM_VERTEX_UPDATE_WORLDPOS:`
#if LOOK==3 || LOOK==4
 {float sway=sin(uAir.x*1.7+worldPos.x*.21+worldPos.z*.17)*.5+sin(uAir.x*2.9+worldPos.z*.5)*.25;float k=LOOK==4?positionUpdated.y*.10:max(0.,positionUpdated.y-2.)*.012;worldPos.xz+=vec2(.8,.6)*sway*k;}
#endif
#if LOOK==4
 worldPos.y-=smoothstep(UGRASS*.72,UGRASS,length(worldPos.xz))*1.2;
#endif
`.replace(/UGRASS/g,'78.')};
  if(type!=='fragment')return null;
  return {CUSTOM_FRAGMENT_DEFINITIONS:`uniform sampler2D uNoiseT;uniform sampler2D uSkyT;${SKY_GLSL}${FOG_GLSL}
vec2 toWorld(vec2 p){return uWorld.xy+vec2(p.x*uWorld.z+p.y*uWorld.w,-p.x*uWorld.w+p.y*uWorld.z);}
vec2 toView(vec2 p){return vec2(p.x*uWorld.z-p.y*uWorld.w,p.x*uWorld.w+p.y*uWorld.z);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 linear(vec3 c){return pow(max(c,0.),vec3(2.2));}
float lookGlow=0.;
// The mouth of a tunnel: x, z and the way in, and the track height there. s is the side of the second track.
bool mouth(vec4 b,float y,float s){vec2 d=vPositionW.xz-b.xy;float deep=dot(d,b.zw),side=(d.x*b.w-d.y*b.z)*s-2.35;return deep>-1.&&deep<27.&&abs(side)<6.2&&vPositionW.y<y+8.4;}
// What a polished surface sees: the sky above, sunlit ground below.
vec3 around(vec3 d){vec3 up=skyColor(vec3(d.x,abs(d.y),d.z));vec3 low=skyColor(vec3(d.x,.05,d.z))*.22+uSunC.rgb*max(uSunC.w<.5?.055:.02,0.);return mix(low,up,smoothstep(-.06,.05,d.y));}`,
  CUSTOM_FRAGMENT_UPDATE_DIFFUSE:`
#if LOOK==2
 if(mouth(uBoreA,uSill.x,1.)||mouth(uBoreB,uSill.y,-1.)||mouth(uBoreC,uSill.z,1.)||mouth(uBoreD,uSill.w,-1.))discard;
#endif
#if LOOK==0 || LOOK==1 || LOOK==5 || LOOK>=7
 baseColor.rgb=linear(baseColor.rgb);
#endif
#if LOOK==10
 {vec3 q=vPositionW*230.;float fine=1.-smoothstep(.25,1.2,length(fwidth(vPositionW))*230.);float weave=sin(q.x+q.y)*sin(q.z-q.y);
  baseColor.rgb*=1.+.22*weave*fine+(texture2D(uNoiseT,vPositionW.xy*1.7+vPositionW.zz*.9).r-.5)*.25;}
#endif
#if LOOK==2
 {vec2 q=toWorld(vPositionW.xz);float far=length(vPositionW.xz),alt=vPositionW.y+uSunA.z;
  vec4 a=texture2D(uNoiseT,q/431.),b=texture2D(uNoiseT,q.yx/83.+a.rg*.12),c=texture2D(uNoiseT,q/19.),d=texture2D(uNoiseT,q.yx/3.7);
  float woods=vColor.r,town=vColor.g,track=vColor.b,near=1.-smoothstep(40.,420.,far);
  vec2 bump=((b.gb-.5)*.9+(c.gb-.5)*.8*mix(.5,1.,near)+(d.gb-.5)*.9*near);
  float steep=1.-normalW.y;vec2 bv=toView(bump);normalW=normalize(normalW+vec3(bv.x,0.,bv.y)*mix(.35,1.1,smoothstep(.08,.35,steep)));
  float m=a.r*.45+b.r*.35+c.r*.2;
  vec3 green=mix(vec3(.052,.078,.020),vec3(.105,.120,.036),smoothstep(.34,.66,m));vec3 straw=mix(vec3(.150,.150,.052),vec3(.245,.205,.085),c.r);
  vec3 grass=mix(green,straw,smoothstep(.48,.74,b.a*.6+a.r*.4));grass*=.72+.56*d.a;
  vec3 earth=mix(vec3(.17,.092,.050),vec3(.25,.155,.090),c.r)*(.75+.5*d.a);grass=mix(grass,earth,smoothstep(.60,.74,c.a*.5+b.r*.5)*.75);
  // small fields on gentle, open ground
  float flat_=(1.-smoothstep(.006,.03,steep))*(1.-smoothstep(.15,.45,woods))*(1.-smoothstep(.15,.4,town))*smoothstep(.0,.6,track);
  mat2 rot=mat2(.913,.408,-.408,.913);vec2 r0=rot*q,r=rot*(q+(a.gb-.5)*16.);vec2 cell=r/vec2(74.,46.);vec2 id=floor(cell),g=abs(fract(cell)-.5);float kind=h21(id),edge=smoothstep(.465,.485,max(g.x,g.y));
  vec3 crop=kind<.3?vec3(.085,.135,.028):kind<.55?vec3(.24,.185,.080):kind<.75?vec3(.15,.092,.055):vec3(.115,.135,.042);
  float rows=.5+.5*sin(r0.y*(kind<.5?5.2:3.7));crop*=mix(1.,.80+.3*rows,near*.8)*(.8+.4*c.a);crop=mix(crop,green*.8,edge);
  grass=mix(grass,crop,flat_*.9);
  // steep ground shows layered basalt
  float band=texture2D(uNoiseT,vec2(alt/64.+b.r*.10,.37)).r;vec3 rock=mix(vec3(.052,.046,.042),vec3(.150,.122,.098),band*.75+c.r*.3)*(.62+.75*d.a);
  grass=mix(grass,rock,smoothstep(.20,.42,steep+(c.r-.5)*.26));
  // canopy seen from far away, where single trees are no longer drawn
  float canopy=smoothstep(.36,.62,woods+(c.a-.5)*.42)*mix(.35,1.,smoothstep(300.,900.,far))*(1.-smoothstep(.45,.62,steep));vec4 e=texture2D(uNoiseT,q/37.);
  vec3 leaf=mix(vec3(.016,.030,.010),vec3(.060,.082,.022),smoothstep(.3,.75,e.a))*mix(.75,1.25,a.a);grass=mix(grass,leaf,canopy);bv=toView(e.gb-.5);normalW=normalize(normalW+vec3(bv.x,0.,bv.y)*canopy*2.2);
  grass=mix(grass,mix(vec3(.19,.165,.135),vec3(.115,.108,.098),c.r)*(.75+.5*d.a),smoothstep(.25,.8,town)*.75);
  grass=mix(mix(vec3(.135,.108,.082),vec3(.21,.165,.115),d.a),grass,smoothstep(.0,.55,track+(c.r-.5)*.3));
  baseColor.rgb=grass;}
#endif
#if LOOK==3 || LOOK==4
 baseColor.rgb=linear(baseColor.rgb);
#endif
#if LOOK==6
 {float glass=step(.5,baseColor.a);vec2 w=floor(vDiffuseUV+.001);float on=step(h21(w+floor(vColor.rg*61.)),.46*uSunC.w);baseColor.rgb=linear(baseColor.rgb);lookGlow=glass*on*(.6+.8*h21(w+7.));baseColor.a=1.;}
#endif
`,
  CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:`
 {vec3 ray=vPositionW-vEyePosition.xyz;float dist=length(ray);vec3 dir=ray/max(dist,1e-3);
#if LOOK==3 || LOOK==4
  float through=pow(max(dot(dir,normalize(vec3(uSunA.x,.35,uSunA.y))),0.),3.);color.rgb+=baseColor.rgb*uSunC.rgb*through*(LOOK==4?.35:.22);
#endif
#if LOOK==1
  vec3 mir=reflect(dir,normalW);float fres=.05+.95*pow(1.-abs(dot(dir,normalW)),5.);color.rgb+=skyColor(vec3(mir.x,abs(mir.y),mir.z))*fres*.55;
#endif
#if LOOK>=7 && LOOK<10
  {vec3 nn=normalize(normalW);float facing=clamp(abs(dot(dir,nn)),0.,1.);vec3 r=reflect(dir,nn);float rim=pow(1.-facing,5.);float open=1.;
#ifdef VERTEXCOLOR
  open=vColor.r*vColor.r;
#endif
#if LOOK==7
  color.rgb+=around(r)*(.045+.75*rim)*open;
#elif LOOK==8
  vec3 blur=(around(r)+around(normalize(r+vec3(.25,.3,0.)))+around(normalize(r+vec3(-.2,.1,.25))))/3.;color.rgb=color.rgb*.45+blur*mix(baseColor.rgb*1.3,vec3(1.),rim)*open*.8;
#else
  color.rgb+=around(r)*(.075+.9*rim);
#endif
  }
#endif
#if LOOK==10
  color.rgb+=baseColor.rgb*pow(1.-clamp(abs(dot(dir,normalize(normalW))),0.,1.),3.)*.12*skyColor(vec3(0.,1.,0.));
#endif
#if LOOK==6
  vec3 mir=reflect(dir,normalW);color.rgb+=skyColor(vec3(mir.x,abs(mir.y),mir.z))*step(.5,1.-step(.2,dot(baseColor.rgb,vec3(1.))))*.35;color.rgb+=vec3(1.,.62,.28)*lookGlow*uSunA.w;
#endif
  // Inside a tunnel daylight fades within a few metres, and small wall lamps take over.
  float day=1.,bored=0.;
#if BORED==1
  {float a=min(dot(vPositionW.xz-uBoreA.xy,uBoreA.zw),dot(vPositionW.xz-uBoreB.xy,uBoreB.zw)),b=min(dot(vPositionW.xz-uBoreC.xy,uBoreC.zw),dot(vPositionW.xz-uBoreD.xy,uBoreD.zw));bored=max(0.,max(a,b));day=1.-smoothstep(-1.,20.,bored)*.985;
  float lamp=pow(.5+.5*cos(6.2831853*(vPositionW.z+uWave.x)/48.),7.);color.rgb=mix(emissiveColor*baseColor.rgb+diffuseColor*baseColor.rgb*vec3(1.,.78,.50)*(.045+.20*lamp),color.rgb,day);}
#endif
  // the locomotive's own headlight
  if(uAir.z>0.){vec3 h=vPositionW-vec3(0.,2.,uAir.w);float r=length(h);float cone=smoothstep(.93,.995,h.z/max(r,.1));color.rgb+=diffuseColor*baseColor.rgb*vec3(1.,.90,.70)*uAir.z*cone*(.35+.65*max(0.,dot(normalW,-h/r)))/(1.+r*r/1600.);}
  // haze: blue light scatters out first; low mist lies in the valleys
  float alt=max(0.,vEyePosition.y+uSunA.z);vec3 beta=vec3(3.6,5.0,8.0)*1e-5+3.2e-5;float my=dir.y*dist/70.;float valley=uAir.y*exp(-max(0.,(vEyePosition.y-uAir.z)/70.))*(abs(my)>1e-3?(1.-exp(-clamp(my,-6.,30.)))/my:1.);
  vec3 tr=exp(-dist*(beta+min(valley,uAir.y*9.)));vec3 glow=skyColor(normalize(vec3(dir.x,max(dir.y,.03)+.02,dir.z)));color.rgb=color.rgb*mix(vec3(1.),tr,day)+glow*(1.-tr)*day;
  // Fog drifts past in thicker and thinner patches. The rooms of the viewer's own train stay clear.
  if(uFog.y<.5||abs(vPositionW.x)>1.8||vPositionW.z<-14.||vPositionW.z>uAir.w+.6){
   // Only the open air is foggy: whatever part of the view lies inside a tunnel does not count.
   float open=uFog.w>0.&&bored>0.?0.:max(0.,dist-bored-uFog.w);
   if(uFog.x>0.){vec2 mid=toWorld((vEyePosition.xz+vPositionW.xz)*.5);float patchy=.55+.9*texture2D(uNoiseT,mid/1300.+vec2(uAir.x*.0011,uAir.x*.0007)).r;float clear=pow(fogClear(vEyePosition.y,vPositionW.y,open),patchy);
    color.rgb=color.rgb*clear+fogColour(dir,normalize(vec3(uSunA.x,.25,uSunA.y)))*(1.-clear);}
   color.rgb+=beamLight(vEyePosition.xyz,dir,dist);}
  }
`};
 }
}
export function look(scene:Scene,air:Air,name:string,kind:Kind,options:{color?:string;map?:BaseTexture;alphaTest?:boolean;doubleSided?:boolean;spec?:number}={}){
 const m=new StandardMaterial(name,scene);m.diffuseColor=Color3.White();if(options.color)m.diffuseColor=Color3.FromHexString(options.color);
 if(options.map){m.diffuseTexture=options.map;if(options.alphaTest){options.map.hasAlpha=true;m.alphaCutOff=.36;}}
 const s=options.spec??0;m.specularColor=new Color3(s,s,s);m.specularPower=48;if(options.doubleSided)m.backFaceCulling=false;
 return dress(m,air,kind);
}
/** Gives an existing material the shared look. */
export function dress(m:StandardMaterial,air:Air,kind:Kind){
 if(m.pluginManager?.getPlugin('RailLook'))return m; // a second look would define every shader function twice
 m.fogEnabled=false;m.maxSimultaneousLights=2;(m as unknown as {imageProcessingConfiguration:ImageProcessingConfiguration}).imageProcessingConfiguration=air.config;
 // Untextured colours are authored as sRGB; the shader works in linear light.
 m.diffuseColor=m.diffuseColor.toLinearSpace();
 new LookPlugin(m,air,KINDS.indexOf(kind),/train|^local |^riders|curtain|ballast|rail steel|copper wire|sleepers|tunnel lining/.test(m.name));return m;
}
