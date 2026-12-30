// All GLSL for the film. Values are pre-exposed (display-referred scene linear); lamps are therefore plain constants.
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
#define PI 3.14159265
`;
const COMMON = `
uniform vec3 uCam; uniform float uTime, uSnow, uHaze, uE, uClip;
uniform vec2 uSA; uniform vec3 uWB; uniform vec3 uSun, uSunCol; uniform vec3 uAmb[6];
uniform sampler2D uSky, uShadow, uHgt, uNrm, uNoise, uLamp;
uniform vec4 uCar[8]; uniform vec2 uCarD[8]; uniform vec3 uHead, uHeadD; uniform float uCab;
uniform vec4 uVil; // x,z,cos,sin
const float SIZE=24576.;
float sat(float x){return clamp(x,0.,1.);}
vec3 sky(vec3 d){ float h=length(d.xz)+1e-5; float az=atan(abs(d.x*uSA.y-d.z*uSA.x),dot(d.xz,uSA))/PI; float e=asin(clamp(d.y,-1.,1.))/(PI*.5); return texture(uSky,vec2(az*(95./96.)+.5/96.,.5+.5*sign(e)*sqrt(abs(e)))).rgb*uE*uWB; }
vec3 amb(vec3 n){ float s=dot(n.xz,uSA), t=dot(n.xz,vec2(-uSA.y,uSA.x)); vec3 q=vec3(s*s,n.y*n.y,t*t);
  return (q.x*mix(uAmb[1],uAmb[0],step(0.,s))+q.y*mix(uAmb[3],uAmb[2],smoothstep(-.3,.3,n.y))+q.z*uAmb[4])*uE; }
// lit when above the swept shadow surface; the soft edge is the solar penumbra
float sunVis(vec3 p){ float H=texture(uShadow,p.xz/SIZE+.5).r; return 1.-smoothstep(3.,70.,H-p.y); }
vec3 aerial(vec3 c, vec3 p){
  vec3 v=p-uCam; float d=length(v); vec3 dir=v/d; float k=1./1500., a=dir.y*k*d;
  float od=exp(-max(uCam.y,0.)*k)*(abs(a)<1e-3?d:d*(1.-exp(-a))/a);
  vec3 b=vec3(5.8,13.5,33.1)*1e-6*1.5+vec3(uHaze); vec3 T=exp(-b*od);
  return c*T+sky(normalize(vec3(dir.x,max(dir.y,.015)+.02,dir.z)))*(1.-T)*.92; }
vec3 trainGlow(vec3 p, vec3 n){
  vec3 L=vec3(0.); vec3 r=p-uCar[3].xyz; if(dot(r,r)<40000.) for(int i=0;i<8;i++){ vec3 q=p-uCar[i].xyz; vec2 D=uCarD[i]; float u=dot(q.xz,D), w=dot(q.xz,vec2(-D.y,D.x));
    float o=length(vec3(max(abs(u)-9.,0.),max(abs(w)-1.7,0.),max(abs(q.y-1.6)-.8,0.))); if(abs(w)<1.75&&q.y>-.1&&q.y<3.9)continue; float f=sat(.45-.55*dot(n,normalize(vec3(0.,0.,0.)+vec3(D.x*sign(u)*max(abs(u)-9.,0.)-D.y*w,q.y-2.6,D.y*sign(u)*max(abs(u)-9.,0.)+D.x*w))));
    L+=uCar[i].w*vec3(1.,.58,.24)*f*1.5/(1.+o*o*.14)*exp(-o*.05); }
  vec3 h=p-uHead; float a=dot(h,uHeadD); if(a>0.&&a<420.){ float w=length(h-uHeadD*a), s=1.6+a*.10; float dn=sat(dot(n,-normalize(h))*1.0+.06); L+=vec3(1.,.90,.70)*uCar[0].w*26.*exp(-w*w/(s*s))*dn/(1.+a*a*.0012)*step(.5,a); }
  return L; }
vec3 lampGlow(vec3 p){ vec2 q=p.xz-uVil.xy; q=vec2(q.x*uVil.z+q.y*uVil.w,-q.x*uVil.w+q.y*uVil.z); vec2 uv=(q+vec2(140.,210.))/vec2(280.,250.); if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)return vec3(0.);
  vec4 t=texture(uLamp,uv); return t.rgb*3.*exp(-max(p.y-t.a-1.,0.)*.30); }
vec3 lit(vec3 alb, vec3 n, vec3 p, float ao, float wrap){
  float v=sunVis(p), d=dot(n,uSun);
  vec3 E=amb(n)*ao+uSunCol*uE*v*sat((d+wrap)/(1.+wrap))*mix(.75,1.,ao)+trainGlow(p,n)+lampGlow(p)*(.6+.4*n.y);
  return alb*E/PI*1.; }
vec4 bs(float f){ float a=1.-f; return vec4(a*a*a,3.*f*f*f-6.*f*f+4.,3.*a*a*a-6.*a*a+4.,f*f*f)/6.; }
float hgt(vec2 xz){ vec2 u=(xz/SIZE+.5)*2048.-.5, i=floor(u), f=u-i; vec4 a=bs(f.x), b=bs(f.y);
  vec2 sx=vec2(a.x+a.y,a.z+a.w), sy=vec2(b.x+b.y,b.z+b.w); vec2 ox=vec2(-1.+a.y/sx.x,1.+a.w/sx.y), oy=vec2(-1.+b.y/sy.x,1.+b.w/sy.y);
  #define TX(x,y) textureLod(uHgt,(i+vec2(x,y)+.5)/2048.,0.).r
  return sy.x*(sx.x*TX(ox.x,oy.x)+sx.y*TX(ox.y,oy.x))+sy.y*(sx.x*TX(ox.x,oy.y)+sx.y*TX(ox.y,oy.y)); }
`;
const OUT = `out vec4 o;\n`;
const VSQ = HEAD + `out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,1.,1.); }`;

export const S = {};
S.sky = [HEAD + `out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,.9999999,1.); }`,
HEAD + COMMON + OUT + `in vec2 uv; uniform mat4 uIVP; uniform float uStars;
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
void main(){ vec4 a=uIVP*vec4(uv*2.-1.,1.,1.); vec3 d=normalize(a.xyz/a.w-uCam); vec3 c=sky(d);
  vec3 q=d*170., i=floor(q); float r=h31(i); if(r>.985){ vec3 f=q-i-.5; vec3 j=vec3(h31(i+3.),h31(i+7.),h31(i+11.))-.5; c+=uStars*vec3(.8,.9,1.)*exp(-dot(f-j*.6,f-j*.6)*90.)*(r-.985)*90.*sat(d.y*4.); }
  float s=dot(d,uSun); if(uSun.y>-.006) c+=uSunCol*uE*smoothstep(.99995,.99999,s)*60.; o=vec4(c,1.); }`];

S.terrain = [HEAD + COMMON + `layout(location=0) in vec3 a; uniform mat4 uVP; uniform vec3 uTile; out vec3 P;
void main(){ vec2 xz=uTile.xy+a.xy*uTile.z; float h=hgt(clamp(xz,vec2(-12280.),vec2(12280.))); P=vec3(xz.x,h,xz.y); gl_Position=uVP*vec4(P.x,h-a.z*uTile.z*.006,P.z,1.); }`,
HEAD + COMMON + OUT + `in vec3 P; uniform float uForest;
void main(){ if(P.y<uClip)discard;
  vec2 q=P.xz; vec4 N=texture(uNrm,q/SIZE+.5); vec2 s=N.xy; float steep=length(s), dist=length(P-uCam);
  vec4 a=texture(uNoise,q/410.), b=texture(uNoise,q.yx/97.+.3), c=texture(uNoise,q/21.), e=texture(uNoise,q.yx/4.7);
  // warp the detail lookup so nothing repeats
  vec2 w=(a.xy-.5)*30.; b=texture(uNoise,(q.yx+w)/97.+.3);
  float rough=mix(.22,1.5,smoothstep(.45,1.05,steep));
  vec2 g=((a.yz-.5)*1.3+(b.yz-.5)*1.5)*rough+((c.yz-.5)*1.1+(e.yz-.5)*.8)*mix(.16,.95,smoothstep(.45,1.,steep));
  vec2 sd=s+g; vec3 n=normalize(vec3(-sd.x,1.,-sd.y)); float big=a.x*.5+b.x*.35+c.x*.15;
  float ao=mix(.25,1.,N.z)*(.72+.28*smoothstep(.2,.6,b.x*.6+c.x*.4));
  // --- slope-based snow: sticks to gentle ground, slides off faces, gathers in hollows (curvature)
  float hold=n.y+(big-.5)*.34+(N.w-.5)*.75+smoothstep(300.,2400.,P.y)*.05;
  float snow=uSnow*smoothstep(.62,.74,hold);
  float strata=texture(uNoise,vec2(P.y/90.+(a.x-.5)*.6,.3+q.x/6000.)).x;
  vec3 rock=mix(vec3(.052,.048,.047),vec3(.15,.135,.125),strata*.7+c.x*.45)*(.7+.6*e.x);
  vec3 grass=mix(vec3(.050,.062,.020),vec3(.13,.115,.045),smoothstep(.3,.75,big)); // dry-season Ghats
  vec3 earth=mix(vec3(.17,.10,.055),grass,smoothstep(.28,.45,b.x*.5+c.x*.5));
  vec3 alb=mix(mix(rock,earth,(1.-uSnow)*smoothstep(1.15,.62,steep+(c.x-.5)*.5)),vec3(.86,.90,.95),snow);
  // distant forest (individual trees take over near the line)
  float fm=smoothstep(.40,.60,a.x*.55+b.x*.45+(N.w-.5)*.6)*smoothstep(1.1,.75,steep)*uForest*mix(1.,smoothstep(760.,420.,P.y+(a.x-.5)*300.)*smoothstep(4.,14.,P.y),uSnow)*smoothstep(1000.,2100.,dist+700.*(c.x-.5));
  vec4 cr=texture(uNoise,q/33.+w*.004); vec3 fol=mix(vec3(.018,.032,.012),vec3(.045,.066,.022),cr.x); fol=mix(fol,vec3(.022,.034,.030)+vec3(.30,.34,.38)*smoothstep(.55,.8,cr.x),uSnow);
  alb=mix(alb,fol,fm*.93); n=normalize(mix(n,normalize(vec3(-s.x-(cr.y-.5)*3.2,1.,-s.y-(cr.z-.5)*3.2)),fm));
  // damp river bank
  alb*=mix(1.,.45,uSnow*smoothstep(1.3,.2,P.y));
  vec3 L=lit(alb,n,P,ao,snow*.22);
  L+=snow*.10*amb(-uSun)*ao*vec3(.4,.6,1.)*alb/PI;           // faint blue sub-surface
  o=vec4(aerial(L,P),1.); }`];

// generic solid: interleaved pos3 nor3 col3 mat1; optional per-instance matrix + data
S.solid = [HEAD + COMMON + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in float aM;
layout(location=4) in vec4 i0; layout(location=5) in vec4 i1; layout(location=6) in vec4 i2; layout(location=7) in vec4 i3; layout(location=8) in vec4 iD;
uniform mat4 uVP,uM; uniform float uInst,uWfc,uSway; out vec3 P,Nn,C,Lp; flat out float Mt; flat out vec4 D;
void main(){ mat4 m=uInst>.5?mat4(i0,i1,i2,i3):uM; vec3 q=aP; D=uInst>.5?iD:vec4(-1.,0.,0.,0.);
  if(D.x>=0.){ float t=(uWfc-D.x)/.62; if(t<=0.)q*=0.; else { t=min(t,1.); float k=t-1.; float s=1.+2.5*k*k*k+1.5*k*k; q.y*=s; q.xz*=mix(.85,1.,sat(t*3.)); } }
  if(uSway>0.) q.xz+=uSway*.02*max(q.y,0.)*sin(uTime*1.7+m[3].x*.3+vec2(0.,1.3)+q.y*.4);
  vec4 w=m*vec4(q,1.); P=w.xyz; Nn=mat3(m)*aN; C=aC; Mt=aM; Lp=aP; gl_Position=uVP*w; }`,
HEAD + COMMON + OUT + `in vec3 P,Nn,C,Lp; flat in float Mt; flat in vec4 D; uniform float uWfc,uDim;
void main(){ if(P.y<uClip)discard; vec3 n=normalize(Nn), V=normalize(P-uCam); if(dot(n,V)>0.)n=-n; float m=floor(Mt+.5); vec3 alb=C, em=vec3(0.); float ao=mix(.55,1.,smoothstep(0.,3.,Lp.y)), sp=0., rough=.4;
  vec2 tp=abs(n.y)>.6?P.xz:vec2(P.x+P.z,P.y); vec4 t=texture(uNoise,tp/3.1), t2=texture(uNoise,tp/.55);
  if(m==0.||m==7.){ alb*=.72+.55*t.x; n=normalize(n+(vec3(t.y,t2.y,t.z)-.5)*.35); }
  if(m==1.){ // window of the repo's coach: lit compartment behind glass
    float u=fract(Lp.x*.9), lamp=.75+.25*smoothstep(2.35,2.9,Lp.y); vec3 warm=vec3(1.,.62,.29); float head=smoothstep(.16,.10,length((vec2(fract(Lp.x*1.25+.2)-.5,(Lp.y-2.50)*.9)))); 
    em=warm*2.6*lamp*(1.-.62*head)*uCar[0].w; alb=vec3(.02); sp=.6; rough=.05; ao=1.; }
  if(m==2.){ alb*=.4; sp=.25; rough=.3; } if(m==3.){ em=vec3(1.,.9,.68)*34.*uCar[0].w*step(0.,dot(normalize(uHeadD),-V)+.35); } if(m==4.){ sp=.12; rough=.18; alb*=.9+.2*t.x; }
  if(m==8.){ float on=step(.25,fract(D.y*7.31+floor(Lp.x*.8+7.)*.37+floor(Lp.y*.5)*.61+floor(Lp.z*.8+9.)*.23)); float age=uWfc-D.x; em=vec3(1.,.55,.20)*3.2*on*smoothstep(.45,.75,age); alb=vec3(.03); sp=.5; rough=.05; }
  if(m==9.){ float age=uWfc-D.x; em=vec3(1.,.66,.30)*13.*(D.x<0.?1.:smoothstep(.5,.7,age)); }
  if(m==10.){ alb=mix(C,C*.45,t.x); } // foliage
  if(m==11.){ alb=C*(.55+.6*t.x)*mix(.6,1.,texture(uNoise,vec2(tp.x/2.3,tp.y/30.)).x+.3); } // weathered concrete
  if(uSnow>.5&&(m==0.||m==10.||m==11.||m==2.||m==7.)){ float k=smoothstep(.45,.72,n.y+(t.x-.5)*.5+(m==10.?.09:0.)); alb=mix(alb,vec3(.84,.89,.95),k*(m==2.?.0:1.)*(m==7.?.75:1.)); }
  vec3 L=lit(alb,n,P,ao,m==10.?.25:0.); 
  if(sp>0.){ vec3 r=reflect(V,n); float f=sp*.12+(1.-sp*.12)*pow(1.-sat(dot(-V,n)),5.)*sp*1.6; L+=sky(normalize(vec3(r.x,abs(r.y)*(1.-rough)+.02,r.z)))*min(f,1.)*.8; }
  if(D.x>=0.){ float age=uWfc-D.x; L+=vec3(.10,.55,.75)*exp(-max(age,0.)*5.5)*.45; }
  o=vec4(aerial(L+em,P),1.); }`];

// coach interior (attached to the moving coach) and its cloth
S.cabin = [HEAD + COMMON + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in float aM; uniform mat4 uVP,uM; out vec3 P,Nn,C,Lp; flat out float Mt; void main(){ vec4 w=uM*vec4(aP,1.); P=w.xyz; Lp=aP; Nn=aN; C=aC; Mt=aM; gl_Position=uVP*w; }`,
HEAD + COMMON + OUT + `in vec3 P,Nn,C,Lp; flat in float Mt; uniform mat4 uM;
void main(){ vec3 n=normalize(Nn), wn=normalize(mat3(uM)*n), V=normalize(P-uCam); if(dot(wn,V)>0.){n=-n;wn=-wn;} float m=floor(Mt+.5); if(m==5.)discard; vec3 alb=C;
  vec4 t=texture(uNoise,vec2(Lp.x+Lp.z*.7,Lp.y+Lp.z*.3)*1.7), f=texture(uNoise,vec2(Lp.x+Lp.z,Lp.y)*9.); alb*=.78+.3*t.x+.12*(f.x-.5); n=normalize(n+(f.xyz-.5)*.12);
  vec3 E=vec3(0.); for(int i=-2;i<3;i++){ vec3 l=vec3(float(i)*3.6+.6,3.36,0.)-Lp; float d2=dot(l,l); vec3 k=normalize(l); E+=vec3(1.,.63,.33)*sat(dot(n,k)*.8+.2)*1.8/(1.+d2*.55); }
  E+=vec3(.05,.036,.022); // bounce
  // daylight entering through both window lines
  for(int s=-1;s<2;s+=2){ vec3 l=vec3(0.,2.43-Lp.y,float(s)*1.5-Lp.z); float d=length(l); E+=amb(normalize(mat3(uM)*vec3(0.,.25,float(s))))*sat(dot(n,l/d)+.15)*.42/(1.+d*d*.9); }
  float corner=smoothstep(0.,.35,1.5-abs(Lp.z))*.5+.5; float sp=m==2.?.5:.10; vec3 h=normalize(normalize(vec3(.6,3.3,0.)-Lp)-normalize(inverse(mat3(uM))*V)); 
  vec3 L=alb*E*corner/PI*1.9+vec3(1.,.66,.36)*sp*.35*pow(sat(dot(n,h)),42.); o=vec4(L,1.); }`];
S.cloth = [HEAD + COMMON + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU; uniform mat4 uVP,uM; out vec3 P,Nn,Lp; out vec2 U; void main(){ vec4 w=uM*vec4(aP,1.); P=w.xyz; Lp=aP; Nn=mat3(uM)*aN; U=aU; gl_Position=uVP*w; }`,
HEAD + COMMON + OUT + `in vec3 P,Nn,Lp; in vec2 U; uniform mat4 uM;
void main(){ vec3 n=normalize(Nn), V=normalize(P-uCam); if(dot(n,V)>0.)n=-n;
  // handloom weave: madder ground, indigo and cream borders
  vec3 c=vec3(.27,.062,.040); float b=U.y; vec2 g=U*vec2(150.,190.); float fw=fwidth(g.x)+fwidth(g.y);
  c=mix(c,vec3(.62,.47,.25),smoothstep(.004,.0,abs(b-.90)-.006)+smoothstep(.004,.0,abs(b-.82)-.006)); if(b>.835&&b<.885){ float z=abs(fract(U.x*14.)-.5)*2.; c=mix(c,vec3(.62,.47,.25),smoothstep(.12,.0,abs(z-(b-.835)/.05)-.12)); } if(b>.915)c=mix(c,vec3(.045,.06,.16),.85);
  float wv=.5+.5*sin(g.x*6.28)*sin(g.y*6.28); c*=mix(.78+.4*wv,1.,sat(fw)); 
  vec3 lamp=(uM*vec4(-.4,3.3,-.2,1.)).xyz-P; float d2=dot(lamp,lamp); lamp=normalize(lamp); float ln=dot(n,lamp);
  vec3 E=vec3(1.,.63,.33)*(sat(ln*.85+.15)+.35*sat(-ln))*1.7/(1.+d2*.5)+vec3(.05,.036,.022);
  vec3 outw=normalize(mat3(uM)*vec3(0.,.2,1.)); E+=amb(outw)*(sat(dot(n,outw))+.75*sat(-dot(n,outw)))*.9+uSunCol*uE*sunVis(P)*.35*abs(dot(n,uSun));   // light transmitted through the cloth
  float sheen=pow(1.-abs(dot(n,V)),4.)*.10; o=vec4(c*E/PI*2.+sheen*E*.25,1.); }`];

S.water = [HEAD + COMMON + `layout(location=0) in vec3 a; uniform mat4 uVP; out vec3 P; out vec2 U; void main(){ P=a; U=vec2(0.); gl_Position=uVP*vec4(a.x,a.y,a.z,1.); }`,
HEAD + COMMON + OUT + `in vec3 P; uniform sampler2D uFlow,uRefl; uniform mat4 uRVP; 
float rz(float x){return 235.*tanh(x/230.)+55.*sin(x/640.);} 
void main(){ float x=P.x, sl=rz(x+1.)-rz(x-1.); sl*=.5; float L=sqrt(1.+sl*sl), d=(P.z-rz(x))/L; vec2 T=vec2(1.,sl)/L, B=vec2(-sl,1.)/L; 
  vec4 F=texture(uFlow,vec2((x+3072.)/6144.,.5+d/144.)); vec2 f=T*F.x+B*F.y;           // flow map -> world velocity
  float sp=length(f), per=2.6, t=uTime/per+texture(uNoise,P.xz/140.).x*1.5, p0=fract(t), p1=fract(t+.5), w=abs(1.-2.*p0);    // two phases, offset per pixel to hide the pulse
  vec2 u0=P.xz-f*(p0-.5)*per*1.5, u1=P.xz-f*(p1-.5)*per*1.5+17.3; float dist=length(P-uCam);
  #define WV(u) ((texture(uNoise,(u)/19.).yz-.5)*.5+(texture(uNoise,(u).yx/6.3).zy-.5)*.55+(texture(uNoise,(u)/1.9).yz-.5)*.35)
  vec2 g=mix(WV(u0),WV(u1),w)*(.12+.24*sp)*mix(1.,.35,smoothstep(20.,400.,dist)); vec3 n=normalize(vec3(-g.x,1.,-g.y)), V=normalize(P-uCam);
  float fr=.02+.98*pow(1.-sat(dot(-V,n)),5.); vec4 c=uRVP*vec4(P.x,0.,P.z,1.); vec2 uv=c.xy/c.w*.5+.5; uv+=n.xz*vec2(.30,.42)*min(1.,18./max(c.w,1.)+.12);
  vec3 R=textureLod(uRefl,clamp(uv,.002,.998),0.).rgb; vec3 deep=vec3(.010,.032,.036)*(amb(vec3(0.,1.,0.))/PI*3.+trainGlow(P,n)*.4);
  vec3 col=mix(deep,R,min(fr*1.15+.03,1.));
  // drifting pancake ice, sheared by the same flow map
  float i0=texture(uNoise,u0/27.).x*.65+texture(uNoise,u0/7.).x*.35, i1=texture(uNoise,u1/27.).x*.65+texture(uNoise,u1/7.).x*.35; float q=mix(i0,i1,w)+smoothstep(.75,.15,F.w)*.22-.06; float ice=smoothstep(.565,.60,q);
  float st=mix(texture(uNoise,u0/2.6).x,texture(uNoise,u1/2.6).x,w); float foam=sat(F.z*1.5)*smoothstep(.40,.66,st+F.z*.22);
  vec3 wn=normalize(n+vec3((st-.5)*.5,0.,(st-.5)*.4)); col=mix(col,lit(mix(vec3(.60,.70,.78),vec3(.82,.88,.93),smoothstep(.60,.70,q)),wn,P,.95,.2),max(ice*.94,foam*.8)); 
  o=vec4(aerial(col,P),1.); }`];

// WFC superposition: undecided cells flicker through their remaining candidates
S.ghost = [HEAD + COMMON + `layout(location=0) in vec3 aP; layout(location=4) in vec4 i0; layout(location=5) in vec4 i1; uniform mat4 uVP; uniform float uWfc; out float A; out vec3 P;
void main(){ float dt=i0.w-uWfc; float k=floor(uTime*(5.+3.*i1.y)+i1.y*9.); float r=fract(sin(k*12.9+i1.y*78.2)*43758.5); float h=r<i1.z?.25+6.5*fract(r*7.3):.12; vec3 q=vec3(aP.x*(5.4),aP.y*h,aP.z*(5.4)); q.xz=mat2(uVil.z,uVil.w,-uVil.w,uVil.z)*q.xz; P=i0.xyz+q; A=step(0.,dt)*smoothstep(-.1,1.1,uWfc+.6-i1.x*.0)*(.25+.75*exp(-dt*1.2)); gl_Position=uVP*vec4(P,1.); }`,
HEAD + COMMON + OUT + `in float A; in vec3 P; void main(){ if(A<.01)discard; o=vec4(vec3(.16,.75,1.)*A*.85,0.); }`];

S.wire = [HEAD + COMMON + `layout(location=0) in vec3 a; layout(location=1) in vec3 b; layout(location=2) in vec2 s; uniform mat4 uVP; uniform vec2 uRes; uniform float uW; out float A; out vec3 P;
void main(){ vec4 A0=uVP*vec4(a,1.), B0=uVP*vec4(b,1.); P=a; vec2 d=normalize((B0.xy/max(B0.w,.1)-A0.xy/max(A0.w,.1))*uRes+1e-5); if(s.y>0.)d=-d; float px=uW*uRes.y/max(A0.w,.1); float w=max(px,1.1); A=min(1.,px/1.1); A0.xy+=vec2(-d.y,d.x)*s.x*w/uRes*A0.w; gl_Position=A0; }`,
HEAD + COMMON + OUT + `in float A; in vec3 P; void main(){ if(P.y<uClip)discard; o=vec4(aerial(vec3(.02)*amb(vec3(0.,1.,0.)),P),A*.9); }`];

S.flake = [HEAD + COMMON + `layout(location=0) in vec4 a; uniform mat4 uVP; uniform vec2 uRes; uniform vec3 uBox, uFwd; uniform float uSize; out float A; void main(){ vec3 q=a.xyz*uBox+uTime*vec3(2.2,-.9,.7)*(.6+.8*a.w)+.7*sin(uTime*.8+a.wxy*40.); vec3 c=uCam+uFwd*uBox.x*.5; q=mod(q-c,uBox)-uBox*.5+c; vec4 p=uVP*vec4(q,1.); gl_Position=p; float s=uSize*(.5+a.w)*uRes.y/max(p.w,.2); gl_PointSize=clamp(s,1.,40.); A=min(1.,s*s)*smoothstep(uBox.x*.5,uBox.x*.3,p.w)*smoothstep(.6,2.,p.w)*min(1.,60./(s*s)); }`,
HEAD + COMMON + OUT + `in float A; void main(){ float r=length(gl_PointCoord-.5)*2.; vec3 c=(amb(vec3(0.,1.,0.))+trainGlow(uCam,vec3(0.,1.,0.))*.1)/PI*.9; o=vec4(c,A*.7*smoothstep(1.,.2,r)); }`];
// snow thrown up by the train
S.puff = [HEAD + COMMON + `layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform mat4 uVP; uniform vec2 uRes; out float A,K; out vec3 P; out vec2 J; void main(){ P=a.xyz; J=b.zw; vec4 p=uVP*vec4(a.xyz,1.); gl_Position=p; gl_PointSize=min(b.x*uRes.y/max(p.w,.5),900.); A=b.y; K=a.w; }`,
HEAD + COMMON + OUT + `in float A,K; in vec3 P; in vec2 J; void main(){ if(P.y<uClip)discard; vec2 u=gl_PointCoord-.5; float r=length(u)*2.; float t=texture(uNoise,u*.45+J).x*.6+texture(uNoise,u*1.3+J.yx).x*.4; float d=smoothstep(1.,.1,r+(.5-t)*1.1)*A; if(d<.004)discard; vec3 L=lit(vec3(.85,.9,.95),vec3(0.,1.,0.),P+vec3(0.,(.5-gl_PointCoord.y)*2.,0.),1.,.5); o=vec4(aerial(L,P),d*.55); }`];

S.ssao = [VSQ, HEAD + OUT + `in vec2 uv; uniform sampler2D uDepth; uniform mat4 uIP,uP; uniform vec2 uRes; uniform float uR;
vec3 vp(vec2 u){ vec4 q=uIP*vec4(vec3(u,textureLod(uDepth,u,0.).r)*2.-1.,1.); return q.xyz/q.w; }
void main(){ vec3 p=vp(uv); if(-p.z>1500.){o=vec4(1.);return;} vec2 e=1./uRes; vec3 dx=vp(uv+vec2(e.x,0.))-p, dx2=p-vp(uv-vec2(e.x,0.)), dy=vp(uv+vec2(0.,e.y))-p, dy2=p-vp(uv-vec2(0.,e.y)); if(abs(dx2.z)<abs(dx.z))dx=dx2; if(abs(dy2.z)<abs(dy.z))dy=dy2; vec3 n=normalize(cross(dx,dy));
  float R=max(uR,-p.z*.012), rr=min(R*uP[1][1]*.5/-p.z,.22), a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283, s=0.; 
  for(int i=0;i<11;i++){ float r=rr*sqrt((float(i)+.6)/11.); a+=2.39996; vec3 q=vp(uv+vec2(cos(a)*uRes.y/uRes.x,sin(a))*r)-p; float d=dot(q,q); s+=max(0.,dot(q,n)-.015*-p.z*.05-.02)/(d+.02*R)*smoothstep(R*2.2,0.,sqrt(d)); }
  o=vec4(clamp(1.-s*R*.16,0.,1.)); }`];

// --- volumetric clouds: ray-marched slab(s), light marched towards the sun, terrain-shadowed in 3D
S.cloud = [VSQ, HEAD + COMMON + OUT + `in vec2 uv; uniform sampler2D uDepth; uniform sampler3D uVol; uniform mat4 uIVP; uniform vec4 uC, uC2; uniform float uFrame;   // base, top, coverage, density
float den(vec3 p, bool fine, vec4 C){ float h=(p.y-C.x)/(C.y-C.x); if(h<0.||h>1.)return 0.; vec3 w=p+vec3(uTime*7.,0.,uTime*3.); w.xz+=vec2(.9,.45)*(p.y-C.x); 
  vec2 wp=(textureLod(uNoise,w.xz/5200.,0.).yz-.5)*900.; float cov=textureLod(uNoise,(w.xz+wp)/6400.,0.).x; cov=sat((cov-.5)*1.7+C.z);
  vec4 a=textureLod(uVol,vec3(w.x+wp.x*.5,w.y*1.7,w.z+wp.y*.5)/1050.,0.); float tp=.35+.65*cov; float prof=smoothstep(0.,.14,h)*smoothstep(tp,tp*.35,h);
  float d=a.x-1.+cov*prof*1.12; if(d<=0.)return 0.; if(fine){ vec4 b=textureLod(uVol,(w+vec3(0.,-uTime*3.,0.))*vec3(1.,1.3,1.)/270.,0.); d-=(1.-b.y)*.34*(1.-sat(d*1.3)); } return max(d,0.)*C.w; }
vec4 slab(vec3 ro, vec3 rd, float zmax, vec4 C, float jit){
  float t0,t1; if(abs(rd.y)<1e-4)rd.y=1e-4; float a=(C.x-ro.y)/rd.y,b=(C.y-ro.y)/rd.y; t0=max(min(a,b),0.); t1=min(max(a,b),zmax); t1=min(t1,t0+11000.); if(t1<=t0||C.w<=0.)return vec4(0.,0.,0.,1.);
  const int N=64; float T=1.; vec3 L=vec3(0.); float cs=dot(rd,uSun); float g1=.72,g2=-.18; float ph=mix((1.-g2*g2)/pow(1.+g2*g2-2.*g2*cs,1.5),(1.-g1*g1)/pow(1.+g1*g1-2.*g1*cs,1.5),.55)/(4.*PI);
  vec3 up=amb(vec3(0.,1.,0.)), dn=amb(vec3(0.,-1.,0.)); float len=t1-t0, depthW=0., wsum=0.;
  for(int i=0;i<N;i++){ float u=(float(i)+jit)/float(N); float k=pow(u,1.7), t=t0+len*k, dt=len*1.7*pow(u,.7)/float(N); vec3 p=ro+rd*t; float d=den(p,true,C); if(d<=0.)continue;
    float od=0.; float st=(C.y-C.x)*.16; for(int j=0;j<3;j++){ od+=den(p+uSun*st*(float(j)+.7)+vec3(0.,st*.25*float(j),0.),false,C)*st; st*=1.8; }
    float h=(p.y-C.x)/(C.y-C.x); vec3 E=uSunCol*uE*sunVis(p)*(exp(-od)+.35*exp(-od*.25)*.7)*ph*4.2+(mix(dn*.55,up,.25+.75*h))/(4.*PI)*2.9*(.45+.55*exp(-d*60./max(C.w,.001)*.02));
    E+=trainGlow(p,vec3(0.,1.,0.))*.10; float s=exp(-d*dt); L+=T*(1.-s)*E; depthW+=T*(1.-s)*t; wsum+=T*(1.-s); T*=s; if(T<.015){T=0.;break;} }
  if(wsum>0.){ vec3 q=ro+rd*(depthW/wsum); L=aerial(L/wsum,q)*wsum; } return vec4(L,T); }
void main(){ float z=textureLod(uDepth,uv,0.).r; vec4 a=uIVP*vec4(uv*2.-1.,z*2.-1.,1.), f=uIVP*vec4(uv*2.-1.,1.,1.); vec3 rd=normalize(f.xyz/f.w-uCam); float zm=z>.999999?60000.:length(a.xyz/a.w-uCam);
  vec3 jq=fract(vec3(gl_FragCoord.xyx)*.1031); jq+=dot(jq,jq.yzx+33.33); float j=.15+.7*fract((jq.x+jq.y)*jq.z); vec4 A=slab(uCam,rd,zm,uC,j), B=slab(uCam,rd,zm,uC2,j);
  bool low=uCam.y<(uC.y+uC2.x)*.5; vec4 X=low?A:B, Y=low?B:A; o=vec4(X.rgb+X.a*Y.rgb,X.a*Y.a); }`];

S.compose = [VSQ, HEAD + OUT + `in vec2 uv; uniform sampler2D uCol,uAO,uCl,uDepth; uniform vec2 uHalf; uniform float uAOk,uClOn; 
void main(){ vec3 c=textureLod(uCol,uv,0.).rgb; float a=0., W=0., z=1.-textureLod(uDepth,uv,0.).r; vec4 cl=vec4(0.); vec2 b0=floor(uv*uHalf-.5); for(int y=-1;y<3;y++)for(int x=-1;x<3;x++){ vec2 q=(b0+vec2(x,y)+.5)/uHalf; float zz=1.-textureLod(uDepth,q,0.).r; vec2 d=q*uHalf-uv*uHalf; float w=exp(-dot(d,d)*.7)/(.004+abs(z-zz)/(z+zz+1e-7)); W+=w; a+=textureLod(uAO,q,0.).r*w; cl+=textureLod(uCl,q,0.)*w; } a/=W; cl/=W; float l=max(c.r,max(c.g,c.b)); c*=mix(1.,a,uAOk*exp(-l*1.2)); if(uClOn>.5)c=c*cl.a+cl.rgb; o=vec4(min(c,vec3(60.)),1.); }`];
S.down = [VSQ, HEAD + OUT + `in vec2 uv; uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst; void main(){ vec3 s=vec3(0.); float W=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec3 c=textureLod(uT,uv+vec2(x,y)*uPx*1.5,0.).rgb; float w=(x==0?2.:1.)*(y==0?2.:1.); if(uFirst>.5)w/=1.+max(c.r,max(c.g,c.b))*.25; s+=c*w; W+=w; } o=vec4(s/W,1.); }`];
S.up = [VSQ, HEAD + OUT + `in vec2 uv; uniform sampler2D uT,uB; uniform vec2 uPx; uniform float uK; void main(){ vec3 s=vec3(0.); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)s+=textureLod(uB,uv+vec2(x,y)*uPx,0.).rgb*(x==0?2.:1.)*(y==0?2.:1.); o=vec4(mix(textureLod(uT,uv,0.).rgb,s/16.,uK),1.); }`];
S.final = [VSQ, HEAD + OUT + `in vec2 uv; uniform sampler2D uT,uB,uDepth; uniform mat4 uIP; uniform vec2 uRes; uniform float uBloom,uFade,uSeed,uFocus,uAper,uSat; uniform vec3 uGain,uLift;
float lz(vec2 u){ vec4 q=uIP*vec4(vec3(u,textureLod(uDepth,u,0.).r)*2.-1.,1.); return -q.z/q.w; }
float coc(float z){ return min(abs(1./uFocus-1./z)*uAper,.022); }
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 tone(vec3 x){ x*=.72; mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
void main(){ vec3 c=textureLod(uT,uv,0.).rgb; if(uAper>0.){ float z=lz(uv), r0=coc(z), R=max(r0,.0); vec3 s=c; float W=1.; float a=h12(gl_FragCoord.xy)*6.28; for(int i=0;i<72;i++){ float r=uAper*1.1*sqrt((float(i)+.5)/72.); a+=2.39996; vec2 q=uv+vec2(cos(a)*uRes.y/uRes.x,sin(a))*r; float z2=lz(q), r2=coc(z2); if(z2>z)r2=min(r2,r0*1.4); float w=smoothstep(r-.0022,r+.0008,r2); s+=textureLod(uT,q,0.).rgb*w; W+=w; } c=s/W; }
  c=mix(c,textureLod(uB,uv,0.).rgb,uBloom); vec2 v=(uv-.5)*vec2(1.,.8); c*=1.-dot(v,v)*.75; c=c*uGain+uLift; float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,uSat),0.); c=pow(tone(c),vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.22);
  float g=h12(gl_FragCoord.xy+uSeed*37.)+h12(gl_FragCoord.yx+uSeed*91.)-1.; c+=g*.014; o=vec4(c*uFade,1.); }`];
S.copy = [VSQ, HEAD + OUT + `in vec2 uv; uniform sampler2D uT; uniform float uK; void main(){ o=vec4(textureLod(uT,uv,0.).rgb*uK,1.); }`];
