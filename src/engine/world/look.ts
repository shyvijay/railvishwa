import {Matrix,MaterialPluginBase,StandardMaterial,Color3,ImageProcessingConfiguration,RawTexture,Texture,Constants,ToHalfFloat,type Scene,type AbstractEngine,type BaseTexture,type UniformBuffer,type MaterialDefines} from '@babylonjs/core';
import {SKY_W,SKY_H,type Sky} from './sky';
import {FOG_GLSL} from './fog';
// Shared look for every surface: linear colour, sky-coloured haze with distance, valley mist,
// and the procedural ground. It plugs into Babylon's standard material, so lights and
// shadows stay the engine's own.
export type Kind='solid'|'gloss'|'ground'|'leaf'|'grass'|'stone'|'facade'|'paint'|'steel'|'pane'|'cloth'|'rail'|'ballast'|'home'|'tie'|'water';
const KINDS:Kind[]=['solid','gloss','ground','leaf','grass','stone','facade','paint','steel','pane','cloth','rail','ballast','home','tie','water'];
/** How many waterfalls at a time have their hollow cut out of the ground. */
export const HOLLOWS=12;
export type Air={field?:[BaseTexture,BaseTexture];ghat:number;/** Hollows in the hillside: place and way in, then half width and depth. */hollows:Float32Array;/** How far away shadows end, in metres. */shade:number;noise:BaseTexture;/** What lies above the nearest water, seen from below it, and the height of that water; no mirror when it is far. */mirror?:BaseTexture;mirrorY:number;sky:RawTexture;x:number;y:number;z:number;cos:number;sin:number;sunX:number;sunZ:number;sunR:number;sunG:number;sunB:number;time:number;emit:number;mist:number;lamps:number;beam:number;nose:number;/** The headlight's place (and how far back its beam meets) and its heading: see Headlamp in fog.ts. */lamp:number[];way:number[];/** Where snow begins to lie and where it covers everything, in metres above the sea; none where it never snows. */snow:[number,number];/** Up to two tunnels near the viewer, as portal planes: x, z and the way in. */bores:number[][];/** Track height at each of those portals. */sills:number[];wave:number;/** Metres the train moved in the last frame. */motion:number;/** How far right the tracks reach, and how built-up it is, 0 to 1. */tracks:number;town:number;/** Where the train ends, and how bright its windows are. */tail:number;windows:number;/** Where the first lit window is. */front:number;/** The track's own course under the train: how far it has bent sideways and risen, at 16 places from BEND_FROM on, BEND_STEP metres apart. */bend:Matrix;rise:Matrix;/** Climb per metre behind and ahead of the engine, so that dirt follows the train and not the horizon. */grade:[number,number];/** Fog per metre, 0 when clear. */fog:number;fogColour:number[];/** 1 while the viewer sits inside the train, whose rooms stay clear. */inside:number;/** How visible the headlight's beam is in the air. */shaft:number;/** Metres from the camera to the nearest portal while it is inside a tunnel. */deep:number;config:ImageProcessingConfiguration};
/** From behind the longest train to some way ahead of its engine. */
export const BEND_FROM=-704,BEND_STEP=64;
export function createAir(scene:Scene,noise:BaseTexture,shade=420):Air{
 const sky=new RawTexture(new Uint16Array(SKY_W*SKY_H*4),SKY_W,SKY_H,Constants.TEXTUREFORMAT_RGBA,scene,false,false,Texture.BILINEAR_SAMPLINGMODE,Constants.TEXTURETYPE_HALF_FLOAT);
 sky.wrapU=sky.wrapV=Constants.TEXTURE_CLAMP_ADDRESSMODE;const config=new ImageProcessingConfiguration();config.isEnabled=false;
 return {ghat:0,shade,noise,sky,mirrorY:-1e5,x:0,y:0,z:0,cos:1,sin:0,sunX:1,sunZ:0,sunR:0,sunG:0,sunB:0,time:0,emit:0,mist:0,lamps:0,beam:0,nose:29.6,lamp:[0,3.73,29.6,0],way:[0,1,0,0],snow:[1e6,1e6+1],bores:[0,1,2,3].map(()=>[0,0,0,0]),sills:[0,0,0,0],hollows:new Float32Array(HOLLOWS*8),wave:0,motion:0,tracks:4.7,town:0,tail:-100,windows:0,front:10,bend:Matrix.Zero(),rise:Matrix.Zero(),grade:[0,0],fog:0,fogColour:[0,0,0,0],inside:1,shaft:0,deep:0,config};
}
export function uploadSky(air:Air,sky:Sky,floor:number[]){const out=new Uint16Array(sky.data.length);for(let i=0;i<out.length;i++)out[i]=ToHalfFloat(sky.data[i]+(i%4===3?0:floor[i%4]));air.sky.update(out);}
export const SKY_GLSL=`
vec3 skyColor(vec3 d){float h=length(d.xz)+1e-5;float a=atan(abs(d.x*uSunA.y-d.z*uSunA.x),dot(d.xz,uSunA.xy))/3.14159265;float e=asin(clamp(d.y,-1.,1.))/1.5707963;return texture2D(uSkyT,vec2(a*.98+.01,.5+.5*sign(e)*sqrt(abs(e)))).rgb;}
`;
const WATER=KINDS.indexOf('water'),GROUND=KINDS.indexOf('ground'),GRASS=KINDS.indexOf('grass');
const BORES=['uBoreA','uBoreB','uBoreC','uBoreD'];
class LookPlugin extends MaterialPluginBase{
 constructor(m:StandardMaterial,private air:Air,private kind:number,private bored:boolean,private snowy:boolean){super(m,'RailLook',200,{LOOK:0,BORED:0,SNOWY:0,RV_SURFACE:false});this._enable(true);}
 override prepareDefines(defines:MaterialDefines){const d=defines as unknown as {LOOK:number;BORED:number;SNOWY:number;RV_SURFACE:boolean};d.RV_SURFACE=!!this.air.field&&[2,5,6,12,13].includes(this.kind);d.SNOWY=this.snowy?1:0;d.LOOK=this.kind;d.BORED=this.bored?1:0;}
 override getClassName(){return 'RailLook';}
 override getSamplers(s:string[]){s.push('uNoiseT','uSkyT');if(this.air.field&&[2,5,6,12,13].includes(this.kind))s.push('rvColor','rvNormal');if(this.kind===WATER)s.push('uMirrorT');}
 override getUniforms(){return {ubo:[{name:'uWorld',size:4,type:'vec4'},{name:'uSunA',size:4,type:'vec4'},{name:'uSunC',size:4,type:'vec4'},{name:'uAir',size:4,type:'vec4'},...BORES.map(name=>({name,size:4,type:'vec4'})),{name:'uWave',size:4,type:'vec4'},{name:'uSill',size:4,type:'vec4'},{name:'uFog',size:4,type:'vec4'},{name:'uFogC',size:4,type:'vec4'},{name:'uYard',size:4,type:'vec4'},{name:'uTrain',size:4,type:'vec4'},{name:'uMirror',size:4,type:'vec4'},{name:'uLamp',size:4,type:'vec4'},{name:'uWay',size:4,type:'vec4'},...this.kind===GROUND||this.kind===GRASS?[{name:'uHollow',size:4,type:'vec4',arraySize:HOLLOWS*2}]:[],{name:'uBend',size:16,type:'mat4'},{name:'uRise',size:16,type:'mat4'}],vertex:'uniform vec4 uAir;uniform vec4 uWorld;uniform vec4 uWave;',fragment:'uniform vec4 uWorld;uniform vec4 uSunA;uniform vec4 uSunC;uniform vec4 uAir;uniform vec4 uBoreA;uniform vec4 uBoreB;uniform vec4 uBoreC;uniform vec4 uBoreD;uniform vec4 uWave;uniform vec4 uSill;uniform vec4 uFog;uniform vec4 uFogC;uniform vec4 uYard;uniform vec4 uTrain;uniform vec4 uMirror;uniform vec4 uLamp;uniform vec4 uWay;uniform mat4 uBend;uniform mat4 uRise;'+(this.kind===GROUND||this.kind===GRASS?`uniform vec4 uHollow[${HOLLOWS*2}];`:'')};}
 override bindForSubMesh(u:UniformBuffer,_scene:Scene,e:AbstractEngine){const a=this.air;u.updateFloat4('uWorld',a.x,a.z,a.cos,a.sin);u.updateFloat4('uSunA',a.sunX,a.sunZ,a.y,a.emit);u.updateFloat4('uSunC',a.sunR,a.sunG,a.sunB,a.lamps);u.updateFloat4('uAir',a.time,a.mist,a.beam,a.nose);u.updateMatrix('uBend',a.bend);u.updateMatrix('uRise',a.rise);BORES.forEach((n,i)=>u.updateFloat4(n,a.bores[i][0],a.bores[i][1],a.bores[i][2],a.bores[i][3]));u.updateFloat4('uWave',a.wave,a.grade[0],a.grade[1],a.motion);u.updateFloat4('uSill',a.sills[0],a.sills[1],a.sills[2],a.sills[3]);u.updateFloat4('uFog',a.fog,a.inside,a.shaft,a.deep);u.updateFloat4('uYard',a.town*a.lamps,a.tracks,a.tail,a.windows);u.updateFloat4('uTrain',a.front,a.snow[0],a.snow[1],a.ghat);u.updateFloat4('uLamp',a.lamp[0],a.lamp[1],a.lamp[2],a.lamp[3]);u.updateFloat4('uWay',a.way[0],a.way[1],a.way[2],0);u.updateFloat4('uFogC',a.fogColour[0],a.fogColour[1],a.fogColour[2],a.fogColour[3]);if(a.field&&[2,5,6,12,13].includes(this.kind)){u.setTexture('rvColor',a.field[0]);u.setTexture('rvNormal',a.field[1]);}u.setTexture('uNoiseT',a.noise);u.setTexture('uSkyT',a.sky);
  if(this.kind===GROUND||this.kind===GRASS)u.updateFloatArray('uHollow',a.hollows);
  if(this.kind===WATER){u.updateFloat4('uMirror',1/e.getRenderWidth(),1/e.getRenderHeight(),a.mirror?a.mirrorY:-1e5,0);u.setTexture('uMirrorT',a.mirror??a.noise);}}
 override getCustomCode(type:string):Record<string,string>|null{
  if(type==='vertex')return {
  // The fourth part of a vertex colour carries a distance for the ground and the ballast; the engine drops it unless a mesh is see-through.
  CUSTOM_VERTEX_MAIN_END:`#if defined(VERTEXCOLOR) && (LOOK==2 || LOOK==12)
vColor.a=color.a;
#endif`,CUSTOM_VERTEX_UPDATE_WORLDPOS:`
#if LOOK==14
 worldPos.y-=.075*smoothstep(.10,.40,uWave.w);
#endif
#if LOOK==3 || LOOK==4
 // Gusts cross the land with the wind; branches bend with them and leaves tremble. Places are taken from the map, so the train's own speed shakes nothing.
 {vec2 q=uWorld.xy+vec2(worldPos.x*uWorld.z+worldPos.z*uWorld.w,-worldPos.x*uWorld.w+worldPos.z*uWorld.z);float along=dot(q,vec2(.8,.6)),gust=.5+.5*sin(along*.045-uAir.x*.55+sin(dot(q,vec2(-.6,.8))*.03+uAir.x*.13)*1.4);gust=.30+gust*gust;
  float sway=(.55+sin(uAir.x*1.25-along*.11)*.55+sin(uAir.x*2.3+q.y*.31)*.22)*gust;vec2 w=vec2(.8*uWorld.z-.6*uWorld.w,.8*uWorld.w+.6*uWorld.z);
#if LOOK==4
  worldPos.xz+=w*sway*positionUpdated.y*.20;
#else
  float h=max(0.,positionUpdated.y-1.5);worldPos.xz+=w*sway*h*.030;vec3 f=sin(uAir.x*vec3(5.1,6.3,4.4)+positionUpdated.zxy*vec3(3.1,2.7,3.7)+q.x);worldPos.xyz+=f*.035*min(1.,h*.5)*gust;
#endif
 }
#endif
#if LOOK==4
 worldPos.y-=smoothstep(UGRASS*.72,UGRASS,length(worldPos.xz))*1.2;
#endif
`.replace(/UGRASS/g,'78.')};
  if(type!=='fragment')return null;
  return {
  // Shadows melt away before the distance where they end, instead of stopping at a line that travels with the train.
  '!diffuseBase\\+=info\\.diffuse\\*shadow;':`shadow=mix(shadow,1.,smoothstep(${((this.air?.shade??420)*.62).toFixed(1)},${((this.air?.shade??420)*.95).toFixed(1)},length(vPositionW-vEyePosition.xyz)));diffuseBase+=info.diffuse*shadow;`,
  CUSTOM_FRAGMENT_DEFINITIONS:`uniform sampler2D uNoiseT;uniform sampler2D uSkyT;
#ifdef RV_SURFACE
uniform sampler2D rvColor;
uniform sampler2D rvNormal;
// Derivatives must come from unwrapped coordinates to avoid mip seams.
vec3 rvTile(sampler2D atlas,vec2 uv,vec2 tile){
 vec2 st=(tile+.014+.972*fract(uv))*.5;
 return textureGrad(atlas,st,dFdx(uv)*.486,dFdy(uv)*.486).rgb;
}
#endif
#if LOOK==15
uniform sampler2D uMirrorT;
#endif
${SKY_GLSL}${FOG_GLSL}
vec2 toWorld(vec2 p){return uWorld.xy+vec2(p.x*uWorld.z+p.y*uWorld.w,-p.x*uWorld.w+p.y*uWorld.z);}
vec2 toView(vec2 p){return vec2(p.x*uWorld.z-p.y*uWorld.w,p.x*uWorld.w+p.y*uWorld.z);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 linear(vec3 c){return pow(max(c,0.),vec3(2.2));}
// The line curves and climbs: how far right of it a place is, and how high above its rails.
float bendAt(mat4 m,int i){i=clamp(i,0,15);return m[i/4][i%4];}
vec2 offTrack(vec3 p){float at=(p.z-(${BEND_FROM}.))/${BEND_STEP}.,s=clamp(at,0.,15.);int i=int(min(floor(s),14.));float f=s-float(i);vec2 v[4];for(int k=0;k<4;k++)v[k]=vec2(bendAt(uBend,i+k-1),bendAt(uRise,i+k-1));
 if(i==0)v[0]=2.*v[1]-v[2];if(i==14)v[3]=2.*v[2]-v[1];vec2 a=(v[2]-v[0])*.5,b=(v[3]-v[1])*.5,d=v[2]-v[1],q=v[1]+f*(a+f*((3.*d-2.*a-b)+f*(a+b-2.*d))),slope=a+f*(2.*(3.*d-2.*a-b)+f*3.*(a+b-2.*d));q+=slope*(at-s);
 return vec2((p.x-q.x)/sqrt(1.+slope.x*slope.x/(${BEND_STEP}.*${BEND_STEP}.)),p.y-q.y);}
// Snow lies above a height, first in patches; it slides off steep places and cannot be seen from below.
float snowOn(vec3 n,float hold){if(uTrain.y>9e5)return 0.;vec2 q=toWorld(vPositionW.xz);float alt=vPositionW.y+uSunA.z,a=texture2D(uNoiseT,q/431.).r*.55+texture2D(uNoiseT,q/37.).r*.45;float open=1.;
#if BORED==1
 {vec2 v=vPositionW.xz;open=1.-smoothstep(-3.,2.,max(min(dot(v-uBoreA.xy,uBoreA.zw),dot(v-uBoreB.xy,uBoreB.zw)),min(dot(v-uBoreC.xy,uBoreC.zw),dot(v-uBoreD.xy,uBoreD.zw))));} // none blows far into a tunnel
#endif
 return open*smoothstep(uTrain.y,uTrain.z,alt+(a-.5)*420.)*smoothstep(hold,hold+.3,n.y);}
vec3 snowTone(){vec2 q=toWorld(vPositionW.xz);vec4 c=texture2D(uNoiseT,q/19.),d=texture2D(uNoiseT,q/3.1);return vec3(.60,.645,.70)*(.84+.18*c.a+.10*d.a);}
float lookGlow=0.,lookGlass=0.,ice=0.;vec3 lookTone=vec3(1.,.62,.28);vec3 lookAdd=vec3(0.);
// Grass colour at a spot, the same for the ground and for the blades that stand on it.
vec3 grassTone(vec4 a,vec4 b,vec4 c,vec4 d){float m=a.r*.45+b.r*.35+c.r*.2;vec3 green=mix(vec3(.052,.078,.020),vec3(.105,.120,.036),smoothstep(.34,.66,m));vec3 straw=mix(vec3(.150,.150,.052),vec3(.245,.205,.085),c.r);vec3 base=mix(green,straw,smoothstep(.48,.74,b.a*.6+a.r*.4));
 // Match the grass blades to the ground, including during export.
 vec3 lush=mix(vec3(.028,.067,.016),vec3(.156,.194,.047),smoothstep(.31,.76,m));
 return mix(base,lush,uTrain.w*.78)*(.72+.56*d.a);}
// The mouth of a tunnel: x, z and the way in, and the track height there. s is the side of the second track.
bool mouth(vec4 b,float y,float s){vec2 d=vPositionW.xz-b.xy;float deep=dot(d,b.zw),side=(d.x*b.w-d.y*b.z)*s-2.35;return deep>-1.&&deep<27.&&abs(side)<6.2&&vPositionW.y<y+8.4;}
#if LOOK==2 || LOOK==4
// The hollow of a waterfall, which has its own rock: scenery.ts draws it with the same outline.
bool hollow(){for(int i=0;i<${HOLLOWS};i++){vec4 b=uHollow[i+${HOLLOWS}];if(b.x<=0.)break;vec4 a=uHollow[i];vec2 d=vPositionW.xz-a.xy;float deep=dot(d,a.zw);if(deep<=0.||deep>=b.y)continue;float side=abs(dot(d,vec2(a.w,-a.z)))/b.x;if(side<1.&&pow(side,2.6)+pow(deep/b.y,2.6)<1.)return true;}return false;}
#endif
// What a polished surface sees: the sky above, sunlit ground below.
vec3 around(vec3 d){vec3 up=skyColor(vec3(d.x,abs(d.y),d.z));vec3 low=skyColor(vec3(d.x,.05,d.z))*.22+uSunC.rgb*max(uSunC.w<.5?.055:.02,0.);return mix(low,up,smoothstep(-.06,.05,d.y));}`,
  CUSTOM_FRAGMENT_UPDATE_DIFFUSE:`
#if LOOK==2
 if(mouth(uBoreA,uSill.x,1.)||mouth(uBoreB,uSill.y,-1.)||mouth(uBoreC,uSill.z,1.)||mouth(uBoreD,uSill.w,-1.))discard;
#endif
#if LOOK==2 || LOOK==4
 if(hollow())discard;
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
  vec3 green=mix(vec3(.052,.078,.020),vec3(.105,.120,.036),smoothstep(.34,.66,m));
  vec3 grass=grassTone(a,b,c,d);
  vec3 earth=mix(vec3(.17,.092,.050),vec3(.25,.155,.090),c.r)*(.75+.5*d.a);grass=mix(grass,earth,smoothstep(.60,.74,c.a*.5+b.r*.5)*.75);
  // Break up the ground beneath the meadow without affecting distant fields.
  if(uTrain.w>0.){
    vec4 soil=texture2D(uNoiseT,q/9.+.06*c.gb);
    float litter=smoothstep(.40,.73,.55*soil.r+.45*b.a);
    float edgeLight=.76+.40*soil.a;
    vec3 undergrowth=mix(vec3(.047,.078,.019),vec3(.144,.092,.043),litter);
    grass=mix(grass,undergrowth*edgeLight,uTrain.w*.54*near*(1.-smoothstep(.12,.31,steep)));
  }
  // small fields on gentle, open ground
  float flat_=(1.-smoothstep(.006,.03,steep))*(1.-smoothstep(.15,.45,woods))*(1.-smoothstep(.15,.4,town))*smoothstep(.0,.6,track);
  mat2 rot=mat2(.913,.408,-.408,.913);vec2 r0=rot*q,r=rot*(q+(a.gb-.5)*16.);vec2 cell=r/vec2(74.,46.);vec2 id=floor(cell),g=abs(fract(cell)-.5);float kind=h21(id),edge=smoothstep(.465,.485,max(g.x,g.y));
  vec3 crop=kind<.3?vec3(.085,.135,.028):kind<.55?vec3(.24,.185,.080):kind<.75?vec3(.15,.092,.055):vec3(.115,.135,.042);
  float rows=.5+.5*sin(r0.y*(kind<.5?5.2:3.7));crop*=mix(1.,.80+.3*rows,near*.8)*(.8+.4*c.a);crop=mix(crop,green*.8,edge);
  grass=mix(grass,crop,flat_*.9);
  // steep ground shows layered basalt
  float band=texture2D(uNoiseT,vec2(alt/64.+b.r*.10,.37)).r;vec3 rock=mix(vec3(.052,.046,.042),vec3(.150,.122,.098),band*.75+c.r*.3)*(.62+.75*d.a);
  // Bhor Ghat: two vertical projections keep joints visible on sheer walls.
  // The branch is uniform across the draw so mip derivatives remain valid.
  if(uTrain.w>0.){
    vec2 axis=abs(vec2(dot(normalW.xz,uWorld.zw),dot(normalW.xz,vec2(-uWorld.w,uWorld.z))));
    float wall=axis.x/max(.001,axis.x+axis.y);
    float bed=alt+3.2*(b.r-.5)+.55*(c.r-.5);
    vec2 scale=vec2(.079,.038);
    vec4 face=mix(texture2D(uNoiseT,vec2(q.x,bed)*scale),
                  texture2D(uNoiseT,vec2(q.y,bed)*scale),smoothstep(.22,.78,wall));
    float seam=abs(fract(bed*.29+.12*face.r)-.5);
    float joint=(1.-smoothstep(.015,.095,seam))*(1.-smoothstep(.035,.23,fwidth(bed)*.29));
    float runoff=smoothstep(.50,.76,face.a*.65+c.a*.35);
    vec3 basalt=mix(vec3(.033,.039,.045),vec3(.145,.128,.106),face.r*.68+band*.32);
    basalt*= (.72+.52*face.a)*(1.-.38*joint-.24*runoff);
    float ledge=(1.-smoothstep(.24,.61,steep))*smoothstep(.42,.67,c.a*.55+face.a*.45);
    basalt=mix(basalt,vec3(.072,.11,.031)*(.55+.8*d.a),ledge);
    float detail=uTrain.w*(1.-smoothstep(180.,950.,far));
    rock=mix(rock,basalt,detail);
    float slope=detail*smoothstep(.14,.46,steep);
    vec2 grain=toView(face.gb-.5);
    normalW=normalize(normalW+slope*vec3(grain.x*.32,(face.r-.5)*.35-joint*.17,grain.y*.32));
  }
  #ifdef RV_SURFACE
  {
   vec2 meadowUV=q/13.+.07*b.gb;
   vec2 trailUV=q.yx/5.7+.03*c.gb;
   vec2 cliffUV=vec2(dot(q,vec2(.81,.589)),alt)/8.;
   vec3 cover=linear(rvTile(rvColor,meadowUV,vec2(0.)));
   vec3 gravel=linear(rvTile(rvColor,trailUV,vec2(1.,0.)));
   vec3 faceColor=linear(rvTile(rvColor,cliffUV,vec2(0.,1.)));
   float exposed=smoothstep(.46,.77,.62*c.a+.38*b.r);
   float slopeWeight=smoothstep(.15,.43,steep);
   float strength=(1.-smoothstep(80.,460.,far))*(1.-.78*flat_);
   vec3 soilColor=mix(grass*clamp(.48+cover.g*5.,.56,1.6),gravel*.77,exposed*.72);
   grass=mix(grass,soilColor,strength*.86);
   rock=mix(rock,faceColor*vec3(.53,.62,.76),strength*.69);
   vec2 grain=rvTile(rvNormal,meadowUV,vec2(0.)).xy*2.-1.;
   vec2 splitN=rvTile(rvNormal,cliffUV,vec2(0.,1.)).xy*2.-1.;
   vec2 xy=toView(grain);
   vec2 side=toView(vec2(.81,.589)*splitN.x);
   normalW=normalize(normalW+strength*.48*mix(vec3(xy.x,0.,xy.y),vec3(side.x,splitN.y,side.y),slopeWeight));
  }
  #endif
  grass=mix(grass,rock,smoothstep(.20,.42,steep+(c.r-.5)*.26));
  // canopy seen from far away, where single trees are no longer drawn
  float canopy=smoothstep(.36,.62,woods+(c.a-.5)*.42)*mix(.35,1.,smoothstep(300.,900.,far))*(1.-smoothstep(.45,.62,steep));vec4 e=texture2D(uNoiseT,q/37.);
  vec3 leaf=mix(vec3(.016,.030,.010),vec3(.060,.082,.022),smoothstep(.3,.75,e.a))*mix(.75,1.25,a.a);grass=mix(grass,leaf,canopy);bv=toView(e.gb-.5);normalW=normalize(normalW+vec3(bv.x,0.,bv.y)*canopy*2.2);
  grass=mix(grass,mix(vec3(.19,.165,.135),vec3(.115,.108,.098),c.r)*(.75+.5*d.a),smoothstep(.25,.8,town)*mix(.86,mix(.22,.78,smoothstep(.45,.6,town)),smoothstep(.44,.56,b.r*.6+a.a*.4)));
  float snow=snowOn(normalW,.42);grass=mix(grass,snowTone(),snow*(1.-.45*canopy));
  // Streets run in the gaps between the plots where buildings stand, and all of them join the road beside the line (see
  // street and SERVICE in roads.ts). Beyond the town the same roads go on as cart tracks, so that none simply ends.
  // vColor.a holds the distance from the outer track, up to 80 m.
  {float pave=smoothstep(.22,.36,town)*(1.-smoothstep(.07,.17,steep))*(1.-smoothstep(.35,.6,woods)),aside=vColor.a*80.;vec2 q1=q+(a.gb-.5)*26.*(1.-pave);
   #ifdef RV_SURFACE
   // Long bends between blocks. Preserve town coordinates for lamp and traffic alignment.
   float rural=1.-smoothstep(.12,.22,town);
   q1=q+rural*vec2(5.*sin(q.y*.032)+2.*sin(q.y*.057),4.*sin(q.x*.036));
   #endif
   vec2 s=abs(mod(q1-16.+vec2(80.,96.),vec2(160.,192.))-vec2(80.,96.));float cross_=min(s.x,s.y),along=s.x<s.y?q.y:q.x,beside=vColor.a>.995?99.:abs(aside-27.),w=fwidth(cross_)+.02,wb=min(1.5,fwidth(aside)+.02);
   float easy=1.-smoothstep(.20,.42,steep);
   #ifdef RV_SURFACE
   // Reject roads on cliffs using the actual triangle, before material detail.
   vec3 plane=cross(dFdx(vPositionW),dFdy(vPositionW));
   float grade=length(plane.xz)/max(abs(plane.y),.000001);
   easy*=1.-smoothstep(.18,.38,grade);
   #endif
   float open=easy*smoothstep(26.,27.,aside),half_=mix(1.25,5.,pave),side_=mix(1.3,3.6,pave);
   float on=(1.-smoothstep(half_-w,half_+w,cross_))*open,by=(1.-smoothstep(side_-wb,side_+wb,beside))*easy,lane=min(cross_*3.6/5.,beside);
   float country=(1.-pave)*(1.-smoothstep(.40,.62,woods))*(1.-smoothstep(250.,800.,far))*.72;
   vec3 dust=mix(vec3(.20,.150,.100),vec3(.29,.225,.155),c.r)*(.8+.35*d.a);float rut=smoothstep(.25,.5,min(cross_,beside))*(1.-smoothstep(.9,1.2,min(cross_,beside)));dust*=1.-.22*rut*near;
   vec3 tar=vec3(.050,.049,.048)*(.75+.5*c.a)*(.85+.3*d.r);tar=mix(tar,vec3(.13,.115,.095),smoothstep(.55,.7,b.a)*.5);
   float dash=max((1.-smoothstep(.07,.07+w,cross_))*step(.5,fract(along/9.))*step(7.,max(s.x,s.y))*step(8.,beside),0.);tar=mix(tar,vec3(.42),dash*(1.-smoothstep(150.,500.,far)));
   float path=max(smoothstep(5.-w,5.+w,cross_)*(1.-smoothstep(7.-w,7.+w,cross_))*open,smoothstep(3.6-wb,3.6+wb,beside)*(1.-smoothstep(5.-wb,5.+wb,beside))*easy)*pave;vec3 slab=vec3(.23,.215,.19)*(.8+.4*d.a);
   #ifdef RV_SURFACE
   // Keep paint off crossing lanes. Blend gravel shoulders into the verge.
   float shoulder=min(cross_-half_,beside-side_);
   float shoulderMask=1.-smoothstep(0.,.95,shoulder+(d.a-.5)*.28);
   grass=mix(grass,dust*.88,shoulderMask*easy*max(open,by)*mix(country,.54,pave)*near);
   float edgePaint=(1.-smoothstep(.045,.045+w,abs(cross_-4.55)))*smoothstep(6.,8.,max(s.x,s.y))*smoothstep(5.,7.,beside);
   tar=mix(tar,vec3(.52,.48,.39),edgePaint*near*pave*.68);
   #endif
   grass=mix(grass,slab,path*.85);grass=mix(grass,mix(dust,tar,smoothstep(.35,.8,pave)),max(on,by)*mix(country,1.,pave));
   // After dark each street lamp lights a pool; the lamps stand every 32 m, on alternate sides (see onStreets in city.ts).
   if(uSunC.w>0.&&pave>0.){float d=abs(mod(along,32.)-16.);lookAdd=grass*vec3(1.,.70,.38)*uSunC.w*open*pave*(1.5*exp(-(d*d+cross_*cross_*1.3)/70.)+.10*exp(-cross_*cross_/90.))+grass*vec3(1.,.74,.44)*uSunC.w*easy*pave*.35*exp(-beside*beside/40.);}}
  grass=mix(mix(vec3(.135,.108,.082),vec3(.21,.165,.115),d.a),grass,smoothstep(.02,.24,track+(c.r-.5)*.22));
  baseColor.rgb=mix(grass,snowTone(),snow*.42*smoothstep(.02,.3,track));}
#endif
#if LOOK==3 || (LOOK==4 && defined(DIFFUSE))
 // Only texture samples need decoding. The ribbon material is already linear.
 baseColor.rgb=linear(baseColor.rgb);
#endif
#if LOOK==4
 // Blades take the colour of the ground they grow from, so clumps do not stand out as cut-outs.
 {vec2 q=toWorld(vPositionW.xz);vec4 a=texture2D(uNoiseT,q/431.),b=texture2D(uNoiseT,q.yx/83.+a.rg*.12),c=texture2D(uNoiseT,q/19.);float lum=dot(baseColor.rgb,vec3(.3,.6,.1));baseColor.rgb=mix(baseColor.rgb,grassTone(a,b,c,vec4(.5))*lum*13.,.72);baseColor.rgb=mix(baseColor.rgb,snowTone(),snowOn(vec3(0.,1.,0.),0.)*.80);}
#endif
#if LOOK==11
 // Trains polish the top of a rail; its sides rust.
 baseColor.rgb=mix(vec3(.105,.048,.026)*(.7+.6*texture2D(uNoiseT,toWorld(vPositionW.xz)/3.).r),vec3(.36,.35,.34),smoothstep(.75,.95,normalW.y));
#endif
#if LOOK==13
 // Small homes: patched, damp plaster under corrugated tin that rusts sheet by sheet. Blue plastic sheets stay blue.
 {vec2 q=toWorld(vPositionW.xz);vec4 a=texture2D(uNoiseT,vec2(dot(q,vec2(.7,.7)),vPositionW.y*.6)/7.),b=texture2D(uNoiseT,q/23.);float up=smoothstep(.75,.9,normalW.y)*step(baseColor.b,baseColor.r*2.4);
  float near=1.-smoothstep(.04,.16,length(fwidth(q)));vec3 tin=mix(vec3(.21,.22,.225),vec3(.20,.085,.040),smoothstep(.42,.66,texture2D(uNoiseT,floor(q/vec2(.9,2.4))/37.).r*.5+b.a*.5))*(1.+.30*sin(q.x*28.)*near)*(.8+.4*a.a);
  baseColor.rgb=mix(baseColor.rgb*(1.-.45*smoothstep(.44,.68,a.r)-.25*smoothstep(.45,.7,a.a)),tin,up);}
#endif
#if LOOK==14
 // Sleepers lie 0.6 m apart. At 130 km/h a 60 Hz screen moves exactly that far per frame, so they would seem to stand
 // still. As to the eye, they run together at speed: they fade and sink into the bed, which takes on their tone.
 {float k=.90*smoothstep(.10,.40,uWave.w);vec3 mean=linear(texture2D(diffuseSampler,vec2(vDiffuseUV.x,.5),3.).rgb);baseColor.rgb=mix(baseColor.rgb,mean*.62,k);}
#endif
#if LOOK==15
 // Wind crosses the water in two sets of small waves, which flatten with distance.
 {vec2 q=toWorld(vPositionW.xz);float t=uAir.x,near=1.-smoothstep(60.,420.,length(vPositionW-vEyePosition.xyz));vec4 a=texture2D(uNoiseT,q/23.+t*vec2(.011,.007)),b=texture2D(uNoiseT,q.yx/7.3-t*vec2(.019,.013)),c=texture2D(uNoiseT,q/190.+t*.0012);
  vec2 w=toView((a.gb-.5)*.055+(b.gb-.5)*.036*near)*(.45+.9*c.r);normalW=normalize(vec3(w.x,1.,w.y));baseColor.rgb*=.75+.5*c.a;}
#endif
#if LOOK==12
 // Stones smear along the track as the train gathers speed.
 if(uWave.w>.03){float l=min(uWave.w,1.2)*.5;vec3 sum=vec3(0.);for(int i=0;i<6;i++)sum+=texture2D(diffuseSampler,vDiffuseUV+vec2(0.,(float(i)/5.-.5)*l)).rgb;baseColor.rgb=linear(mix(sum/6.,vec3(.60,.56,.51)*dot(sum/6.,vec3(.333))*2.1,.55*smoothstep(.10,.40,uWave.w)*smoothstep(.08,.2,vColor.a)));}
 // vColor.a rises to 1 on the centre line of each track. Rust falls by the rails, oil between them, dust everywhere.
 {vec2 q=toWorld(vPositionW.xz);vec4 a=texture2D(uNoiseT,q/57.),b=texture2D(uNoiseT,q/6.3);float off=(1.-vColor.a)*1.5,rust=exp(-(off-.838)*(off-.838)/.0576)*step(.001,vColor.a),oil=1.-smoothstep(.15,.62,off);
  vec3 stone=baseColor.rgb*vec3(1.72,1.62,1.50);stone=mix(stone,stone*vec3(1.25,.72,.47),clamp(rust*.70+.12*b.r+.06*a.r,0.,1.));stone*=1.-.42*oil*smoothstep(.3,.6,a.a*.6+b.a*.4);
  float dust=smoothstep(.42,.72,a.r*.6+b.a*.4)*(1.-.6*vColor.a);baseColor.rgb=mix(stone,vec3(.165,.120,.080)*(.6+.8*b.r),dust*.45);baseColor.rgb=mix(baseColor.rgb,snowTone(),snowOn(normalW,.2)*(1.-.85*vColor.a)*smoothstep(.30,.62,b.a*.6+a.a*.4));}
#endif
#if LOOK==7 && BORED==1
 // Road dust on the lower sides of trains, soot and rain marks on the roofs.
 {float y=vPositionW.y-vPositionW.z*(vPositionW.z<0.?uWave.y:uWave.z),own=1.-smoothstep(1.7,2.,abs(vPositionW.x));vec4 n=texture2D(uNoiseT,vec2(vPositionW.z*.11,y*.09)),s=texture2D(uNoiseT,vec2(vPositionW.z*.43,y*.035));float grime=mix(.5,n.r*.55+s.a*.45,own);
  float up=smoothstep(.55,.9,normalW.y);baseColor.rgb=mix(baseColor.rgb,vec3(.150,.112,.078),clamp((1.-smoothstep(.7,2.5,y))*(.30+.80*grime)+.07,0.,.72)*(1.-up));
  baseColor.rgb*=1.-(1.-up)*own*.22*smoothstep(.5,.72,s.a);baseColor.rgb=mix(baseColor.rgb,vec3(.085,.075,.066),up*(.24+.55*smoothstep(.34,.64,grime)));}
#endif
#if LOOK==6
 {vec2 w=floor(vDiffuseUV+.001);bool shop=false;
  // The glass is worked out, not read from the picture, so that its edges stay straight at any distance.
  vec2 e=fwidth(vDiffuseUV)*.7+.002,g0=fract(vDiffuseUV+.001),g1=smoothstep(vec2(.26,.34)-e,vec2(.26,.34)+e,g0)*(1.-smoothstep(vec2(.74,.76)-e,vec2(.74,.76)+e,g0));float glass=g1.x*g1.y*smoothstep(.018-e.x*.3,.018+e.x,abs(g0.x-.5)+e.x*.4);
  // Each bay differs: curtains, air conditioners, balcony rails, shops along the street; rain leaves streaks below.
  vec2 f=fract(vDiffuseUV+.001),one=w+floor(vColor.rg*83.);float k=h21(one+3.),fine=1.-smoothstep(.12,.5,length(fwidth(vDiffuseUV)));
  vec4 a=texture2D(uNoiseT,vDiffuseUV*vec2(.11,.012)+vColor.rg*3.),b=texture2D(uNoiseT,vDiffuseUV*.017+vColor.gb*5.);
  float g=dot(baseColor.rgb,vec3(.3,.59,.11));baseColor.rgb=mix(baseColor.rgb,vec3(g)*vec3(1.04,1.,.93),.28*(1.-glass));
  baseColor.rgb*=1.-(1.-glass)*(.20*smoothstep(.35,.80,a.r)+.20*smoothstep(.3,.8,b.r));
  if(w.y>.5){
   baseColor.rgb=mix(baseColor.rgb,vec3(.20,.24,.275)*vec3(.8+.5*f.y),glass);
   if(k<.55)baseColor.rgb=mix(baseColor.rgb,k<.2?vec3(.26,.24,.20):k<.38?vec3(.16,.09,.07):vec3(.09,.13,.15),glass*fine*.55*step(f.y,.80)*step(k<.3?.26:.52,f.x));
   if(k>.70&&f.x>.60&&f.x<.86&&f.y>.10&&f.y<.27)baseColor.rgb=mix(baseColor.rgb,vec3(.50,.49,.46)*(f.y<.13?.4:1.)*(length((f-vec2(.70,.19))*vec2(1.,.95))<.05?.45:1.),fine);
   else if(k<.34&&f.x>.08&&f.x<.92&&f.y>.10&&f.y<.44){float bar=step(.5,fract(f.x*13.)),top=step(.41,f.y);baseColor.rgb=mix(baseColor.rgb,mix(vec3(.16,.15,.14),k<.12?vec3(.20,.34,.38):vec3(.42,.38,.33),max(top,bar)),fine*.9);}
  }else if(h21(floor(vColor.rg*83.)+vec2(9.,1.))<.6){
   shop=true;glass=0.;vec3 board=k<.25?vec3(.55,.12,.10):k<.5?vec3(.10,.24,.45):k<.75?vec3(.62,.46,.10):vec3(.12,.34,.20);float shut=step(.45,fract(k*7.));
   baseColor.rgb=f.y>.74&&f.y<.95?board:f.x>.07&&f.x<.93&&f.y<.74?mix(vec3(.10,.09,.085),vec3(.34,.36,.37)*(.75+.35*step(.5,fract(f.y*17.))),shut):baseColor.rgb;glass=(1.-shut)*step(.07,f.x)*step(f.x,.93)*step(f.y,.74);
  }
  float on=step(h21(w+floor(vColor.rg*61.)),.46*uSunC.w);baseColor.rgb=linear(baseColor.rgb);lookGlow=glass*on*(.18+1.15*pow(h21(w+7.+floor(vColor.rg*40.)),1.6));
  // Homes are lit in many ways: warm bulbs, white tubes, the blue of a television.
  {float u=h21(w*1.7+floor(vColor.gb*53.));lookTone=u<.46?vec3(1.,.60,.27):u<.70?vec3(1.,.80,.52):u<.93?vec3(.74,.90,1.):vec3(.32,.50,1.)*(.8+.2*sin(uAir.x*3.+u*900.));}
  // Shops stay open into the evening, under lit boards.
  if(w.y<.5&&shop){lookGlow=glass*uSunC.w*1.1;if(f.y>.74&&f.y<.95)lookAdd=baseColor.rgb*vec3(1.,.9,.75)*uSunC.w*.55;}baseColor.a=1.;lookGlass=glass;}
#endif
`,
  CUSTOM_FRAGMENT_BEFORE_LIGHTS:`
#if defined(RV_SURFACE) && (LOOK==5 || LOOK==6 || LOOK==12 || LOOK==13)
 {
  vec2 site=toWorld(vPositionW.xz);
  float heightM=vPositionW.y+uSunA.z;
  vec2 uvSite=vec2(dot(site,vec2(.72,.69)),heightM)/5.;
  vec2 quadrant=vec2(1.);
  float weight=1.-smoothstep(45.,250.,length(vPositionW.xyz));
  #if LOOK==12
    uvSite=site/3.2;quadrant=vec2(1.,0.);
  #elif LOOK==5
    quadrant=vec2(0.,1.);uvSite+=site*.15;
  #else
    weight*=1.-lookGlass;
  #endif
  vec3 detailColor=rvTile(rvColor,uvSite,quadrant);
  vec2 ripple=rvTile(rvNormal,uvSite,quadrant).rg*2.-1.;
  baseColor.rgb*=mix(vec3(1.),clamp(detailColor*2.0,vec3(.48),vec3(1.48)),weight*.61);
  vec2 dv=toView(ripple);
  normalW=normalize(normalW+weight*.26*vec3(dv.x,ripple.y*.5,dv.y));
 }
#endif

#if LOOK==3
 baseColor.rgb=mix(baseColor.rgb,snowTone(),snowOn(normalW,.05)*.78);
#endif
#if LOOK==5 || LOOK==6 || LOOK==13 || SNOWY==1
 if(vEyePosition.y>vPositionW.y-.5){float s=snowOn(normalW,.35);baseColor.rgb=mix(baseColor.rgb,snowTone(),s);}
#endif
#if LOOK==15
 // Still water freezes from its edges, in floes.
 {float s=snowOn(vec3(0.,1.,0.),0.);vec2 q=toWorld(vPositionW.xz);float floe=texture2D(uNoiseT,q/61.).r*.6+texture2D(uNoiseT,q/13.).a*.4;ice=s*smoothstep(.47,.53,floe);baseColor.rgb=mix(baseColor.rgb,snowTone()*vec3(.80,.92,1.),ice);}
#endif
`,
  CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR:`
 {vec3 ray=vPositionW-vEyePosition.xyz;float dist=length(ray);vec3 dir=ray/max(dist,1e-3);
#if LOOK==3 || LOOK==4
  float through=pow(max(dot(dir,normalize(vec3(uSunA.x,.35,uSunA.y))),0.),3.);color.rgb+=baseColor.rgb*uSunC.rgb*through*(LOOK==4?.35:.22);
#endif
#if LOOK==1 || LOOK==11
  vec3 mir=reflect(dir,normalW);float fres=.05+.95*pow(max(0.,1.-abs(dot(dir,normalW))),5.);color.rgb+=skyColor(vec3(mir.x,abs(mir.y),mir.z))*fres*(LOOK==11?.55*smoothstep(.6,.95,normalW.y):.55);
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
#if LOOK==15
  // Sky, and in front of it the bridge, the train and the banks, drawn from below the surface (see mirror.ts).
  {float c=clamp(dot(-dir,normalW),0.,1.),shine=(.14+.86*pow(1.-c,3.2))*(1.-.8*ice);vec3 r=reflect(dir,normalW),seen=skyColor(vec3(r.x,max(abs(r.y),.02),r.z));
   if(abs(vPositionW.y-uMirror.z)<.3){vec2 at=gl_FragCoord.xy*uMirror.xy,push=normalW.xz*vec2(.35,.9);vec4 m=vec4(0.);for(int i=0;i<4;i++)m+=texture2D(uMirrorT,clamp(at+push*(.55+.3*float(i)),.002,.998));m*=.25;m.a=clamp(m.a,0.,1.);seen=seen*(1.-m.a)+max(m.rgb,0.);}
   color.rgb=mix(color.rgb,seen,shine);}
#endif
#if LOOK==10
  color.rgb+=baseColor.rgb*pow(1.-clamp(abs(dot(dir,normalize(normalW))),0.,1.),3.)*.12*skyColor(vec3(0.,1.,0.));
#endif
#if LOOK==6
  vec3 mir=reflect(dir,normalW);color.rgb+=skyColor(vec3(mir.x,abs(mir.y),mir.z))*lookGlass*.24;color.rgb+=lookTone*lookGlow*uSunA.w;
#endif
#if LOOK==2 || LOOK==6
  color.rgb+=lookAdd;
#endif
  // Inside a tunnel daylight fades within a few metres, and small wall lamps take over.
  float day=1.,bored=0.;
#if BORED==1
  {float a=min(dot(vPositionW.xz-uBoreA.xy,uBoreA.zw),dot(vPositionW.xz-uBoreB.xy,uBoreB.zw)),b=min(dot(vPositionW.xz-uBoreC.xy,uBoreC.zw),dot(vPositionW.xz-uBoreD.xy,uBoreD.zw));bored=max(0.,max(a,b));day=1.-smoothstep(-1.,20.,bored)*.985;
  float lamp=pow(.5+.5*cos(6.2831853*(vPositionW.z+uWave.x)/48.),7.);color.rgb=mix(emissiveColor*baseColor.rgb+diffuseColor*baseColor.rgb*vec3(1.,.78,.50)*(.045+.20*lamp),color.rgb,day);}
#endif
  {bool own=vPositionW.z>uYard.z&&vPositionW.z<uAir.w+.4,room=uFog.y>.5&&own&&abs(vPositionW.x)<1.8&&vPositionW.y<4.3;float up=.30+.70*clamp(normalW.y,0.,1.);
   if(!room){
   // Clouds drift over, and their shadows cross the land.
   {float c=texture2D(uNoiseT,toWorld(vPositionW.xz)/4300.+uAir.x*vec2(.0019,.0011)).r;color.rgb*=1.-.20*smoothstep(.40,.68,c)*smoothstep(.15,.9,uSunC.g)*day;}
   // Lamps over the tracks in town, one row every 60 m.
   vec2 rail=uYard.x>0.||uYard.w>0.?offTrack(vPositionW):vec2(0.);
   if(uYard.x>0.&&rail.y<7.9){float z=mod(vPositionW.z+uWave.x,60.);z=min(z,60.-z);float off=max(0.,max(-rail.x-2.5,rail.x-uYard.y-2.5)),far=smoothstep(200.,520.,abs(vPositionW.z));
    color.rgb+=diffuseColor*baseColor.rgb*vec3(1.,.83,.60)*uYard.x*(mix(.18+.40*exp(-z*z/260.),.32,far))*exp(-off*off/46.)*up*day;}
   // The coaches' windows throw light on the ground beside them.
   if(uYard.w>0.&&vPositionW.z>uYard.z&&vPositionW.z<uTrain.x){float side=abs(rail.x)-1.75,ends=smoothstep(uYard.z,uYard.z+5.,vPositionW.z)*(1.-smoothstep(uTrain.x-5.,uTrain.x,vPositionW.z));
    // Soft patches, one per window, which melt into an even glow with distance.
    float patches=mix(.5+.5*sin(vPositionW.z*2.755),.5,clamp(max(side/5.,dist/70.),0.,1.));
    if(side>0.)color.rgb+=diffuseColor*baseColor.rgb*vec3(1.,.74,.46)*uYard.w*ends*smoothstep(0.,1.1,side)*exp(-side*side/18.)*(1.-smoothstep(1.6,3.4,rail.y))*(.7+.6*patches)*up*.34;}
   }}
  // the locomotive's own headlight
  if(uAir.z>0.){vec3 h=vPositionW-vec3(uLamp.x,min(uLamp.y,2.),uLamp.z);float r=length(h);float cone=smoothstep(.93,.995,dot(h,vec3(uWay.x,0.,uWay.y))/max(r,.1));color.rgb+=diffuseColor*baseColor.rgb*vec3(1.,.90,.70)*uAir.z*cone*(.35+.65*max(0.,dot(normalW,-h/r)))/(1.+r*r/1600.);}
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
  // No single pixel may flare: an undefined or extreme value would be spread into a blob by the bloom.
  {float sum=dot(color.rgb,vec3(1.));if(!(sum<36.))color.rgb=sum>=36.?color.rgb*(36./sum):vec3(.15);if(!(dot(color.rgb,vec3(1.))<37.))color.rgb=vec3(.15);}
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
 new LookPlugin(m,air,KINDS.indexOf(kind),/train|^local |^riders|curtain|ballast|rail steel|copper wire|sleepers|tunnel lining/.test(m.name),/^(masonry|roof sheet|clay tiles|dressed stone|city paint|trackside paint|overpass concrete|overpass steel|bridge steel|pale bridge steel)$/.test(m.name));return m;
}
