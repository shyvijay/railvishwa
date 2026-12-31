import {kit,type Kit,type RGB} from './kit';
// Chhatrapati Shivaji Maharaj Terminus, simplified from photographs: the domed centre with its
// clock, round turrets, and two forward wings with spired towers. The front is local -z, and x
// runs along it. Sizes are read off photographs, not surveyed.
const ochre:RGB=[.60,.44,.26],warm:RGB=[.52,.38,.23],trim:RGB=[.68,.61,.49],grey:RGB=[.38,.35,.31],dark:RGB=[.27,.25,.23],brick:RGB=[.50,.27,.20],tile:RGB=[.68,.39,.31],hollow:RGB=[.085,.075,.07],glass:RGB=[.30,.33,.34],white:RGB=[.86,.85,.80];
export const FRONT={half:57,depth:46,back:14,clockY:24.4,clockR:1.75,clockZ:-4.32};
const F=[0,6.6,13.2,19.6];
function arches(k:Kit,x0:number,x1:number,y:number,n:number,h:number,z=0,open=true,share=.62){const p=(x1-x0)/n;for(let i=0;i<n;i++){const x=x0+(i+.5)*p,w=p*share;k.arch(x,y,z-.05,w+.5,h+.32,i%2?trim:brick).arch(x,y,z-.10,w,h,open?hollow:glass);if(!open)k.box(x,y+h*.42,z-.12,.12,h*.84,.04,trim).box(x,y+h*.5,z-.12,w,.10,.04,trim);if(open)k.box(x-p/2,y+(h-w/2)/2,z-.16,.24,h-w/2,.24,trim);}}
function bands(k:Kit,x0:number,x1:number,z:number,ys:number[]){for(const y of ys)k.box((x0+x1)/2,y,z-.16,x1-x0+.3,.42,.5,trim).box((x0+x1)/2,y-.42,z-.06,x1-x0,.22,.24,brick);}
function parapet(k:Kit,x0:number,x1:number,y:number,z:number){k.box((x0+x1)/2,y+1.0,z,x1-x0,.16,.3,trim);const n=Math.round((x1-x0)/.8);for(let i=0;i<=n;i++)k.box(x0+i*(x1-x0)/n,y+.5,z,.22,.95,.2,trim);}
const pinnacle=(k:Kit,x:number,y:number,z:number,h:number,r:number)=>k.tube(x,y+h*.22,z,h*.44,r*2,r*2,trim,8).tube(x,y+h*.46,z,h*.07,r*2.7,r*2.7,grey,8).tube(x,y+h*.72,z,h*.48,r*2.2,.06,dark,8).tube(x,y+h*.98,z,h*.05,.05,.3,dark,5);
/** Merlons up a slope, like the crockets on the real gables. */
function gable(k:Kit,x:number,y:number,z:number,w:number,h:number,d:number,rose:number){k.gable(x,y,z,w,h,d,ochre);for(const s of [-1,1]){const l=Math.hypot(w/2,h),a=Math.atan2(h,w/2);k.box(x+s*w/4,y+h/2+.12,z-d/2+.1,l+.3,.5,.7,trim,0,-s*a);for(let i=1;i<8;i++)k.box(x+s*w/2*(1-i/8),y+h*i/8+.55,z-d/2+.1,.34,.55,.4,dark,0,-s*a);}if(rose){k.disc(x,y+h*.34,z-d/2-.04,rose+.5,brick).disc(x,y+h*.34,z-d/2-.09,rose,trim).disc(x,y+h*.34,z-d/2-.13,rose*.8,dark);for(let i=0;i<8;i++){const a=i*Math.PI/4;k.disc(x+Math.cos(a)*rose*.5,y+h*.34+Math.sin(a)*rose*.5,z-d/2-.16,rose*.17,trim);}}}
/** Walls of a tower or drum: `n` sides, each with an arched window. */
function drum(k:Kit,x:number,z:number,y:number,h:number,r:number,n:number,win:number,wh:number,c:RGB,turn=0){k.tube(x,y+h/2,z,h,r*2,r*2,c,n,0,0,turn);const f=r*Math.cos(Math.PI/n);for(let i=0;i<n;i++){k.move(x,0,z,(i+.5)*2*Math.PI/n+turn+Math.PI/2);k.arch(0,y+h*.10,-f-.04,win+.5,wh+.3,i%2?trim:brick).arch(0,y+h*.10,-f-.09,win,wh,hollow).box(0,y+h*.10+wh*.4,-f-.11,.12,wh*.8,.04,trim);k.move(0,0,0,0);}k.tube(x,y+h,z,.5,r*2+.7,r*2+.9,trim,n,0,0,turn).tube(x,y+.2,z,.5,r*2+.5,r*2+.5,trim,n,0,0,turn);}
export function terminus(){
 const k=kit(),H=F[3];
 // The long middle range, arcaded on every floor, back and front.
 k.box(0,H/2,7,52,H,14,ochre).box(0,.5,-.05,52,1.0,14.4,grey).ridge(0,H,7,52,5.6,14.4,tile);
 for(const s of [-1,1]){const a=s>0?8.4:-24,b=s>0?24:-8.4;arches(k,a,b,1.0,5,4.7);arches(k,a,b,F[1]+.9,8,4.2);arches(k,a,b,F[2]+.9,12,3.7,0,true,.6);bands(k,a,b,0,[F[1],F[2],H]);parapet(k,a,b,H,-.1);
  for(let i=0;i<3;i++){const x=(a+b)/2+(i-1)*5;k.box(x,H+1.7,1.0,1.9,2.4,2.6,ochre).gable(x,H+2.9,1.0,2.3,1.9,2.8,trim).arch(x,H+.9,-.36,1.1,2.0,hollow).tube(x,H+5.3,-.3,1.4,.22,.04,dark,5);}}
 k.move(0,0,14,Math.PI);for(const [y,n,h] of [[1,14,4.7],[F[1]+.9,18,4.2],[F[2]+.9,22,3.7]] as const)arches(k,-50,50,y,n,h);bands(k,-50,50,0,[F[1],F[2],H]);parapet(k,-50,50,H,0);k.move(0,0,0,0);
 // The centre: a projecting front with the clock, then the octagonal tower and dome.
 k.box(0,H/2,1.4,16.8,H,10.8,ochre).box(0,.6,-4.1,17.2,1.2,.6,grey);bands(k,-8.4,8.4,-4,[F[1],F[2]-.2,H]);
 for(const x of [-4.6,0,4.6]){k.arch(x,1.3,-4.05,3.3,3.9,trim).arch(x,1.3,-4.10,2.7,3.5,glass);}
 arches(k,-7,7,F[1]+1.1,3,4.4,-4,false,.66);for(const x of [-4,4]){arches(k,x-2.9,x+2.9,F[2]+.7,3,3.3,-4,false,.7);k.gable(x,F[2]+4.1,-4.1,5.6,2.6,.5,trim);}
 k.box(0,H+2.4,-1.4,14.2,4.8,5.2,ochre);gable(k,0,H+4.8,-1.4,15.6,6.6,5.4,0);k.disc(0,FRONT.clockY,-4.08,FRONT.clockR+.95,brick).disc(0,FRONT.clockY,-4.14,FRONT.clockR+.55,trim).disc(0,FRONT.clockY,-4.22,FRONT.clockR+.18,dark);
 for(const s of [-1,1]){k.tube(s*8.4,14.5,-3.6,29,2.9,2.9,trim,8);for(const y of [F[1],F[2],H,24.6])k.tube(s*8.4,y,-3.6,.5,3.7,3.7,grey,8);drum(k,s*8.4,-3.6,H+.8,4.2,1.5,8,.6,2.9,white);k.tube(s*8.4,29.4,-3.6,1.0,2.7,3.6,trim,8).tube(s*8.4,32.6,-3.6,5.4,3.0,.10,grey,8).tube(s*8.4,35.7,-3.6,.8,.10,.5,dark,5);}
 const cz=6,R=9.2,t=Math.PI/8;drum(k,0,cz,H,17.2,R,8,3.0,12.6,ochre,t);
 for(let i=0;i<8;i++){const a=i*Math.PI/4+t,x=Math.cos(a)*(R+.25),z=cz+Math.sin(a)*(R+.25);k.tube(x,H+9.4,z,18.8,1.7,1.5,trim,8);pinnacle(k,x,H+18.6,z,7.4,.62);const b=a+t;k.move(Math.cos(b)*(R*.93),0,cz+Math.sin(b)*(R*.93),-b-Math.PI/2);k.gable(0,H+15.4,0,5.6,5.6,.9,trim).gable(0,H+15.9,-.1,4.0,4.0,.9,grey).disc(0,H+17,-.62,.8,dark);k.move(0,0,0,0);}
 const dome:[number,number][]=[[8.9,36.6],[8.8,38.4],[8.3,40.8],[7.2,43.4],[5.6,45.7],[3.7,47.4],[1.9,48.4]];k.lathe(0,cz,dome,[.50,.42,.34],16,t);for(const [r,y] of [[8.75,38.8],[7.8,42.1],[6.0,45.2]])k.tube(0,y,cz,.32,r*2+.35,r*2+.15,trim,16,0,0,t);
 for(let i=0;i<8;i++){const a=i*Math.PI/4+t,c=Math.cos(a),s=Math.sin(a);for(let j=0;j<dome.length-1;j++){const [r0,y0]=dome[j],[r1,y1]=dome[j+1];for(const f of [.15,.65]){const r=r0+(r1-r0)*f+.18,y=y0+(y1-y0)*f;k.move(c*r,y,cz+s*r,-a);k.box(0,0,0,.55,(y1-y0)*.62,.42,grey,0,Math.atan2(r0-r1,y1-y0));}k.move(0,0,0,0);}}
 // Lantern and the figure of Progress, her torch raised.
 k.tube(0,49.0,cz,1.4,3.4,2.4,trim,8).tube(0,50.2,cz,1.2,1.7,1.5,trim,8).tube(0,52.1,cz,2.8,1.5,.75,white,10).tube(0,53.9,cz,1.2,.95,.8,white,8).ball(0,54.85,cz,.62,white).bar([.4,54.2,cz],[.95,55.9,cz],.24,white).tube(.95,56.3,cz,.7,.12,.36,trim,6).bar([-.4,54.2,cz],[-.75,53.0,cz],.22,white);
 for(const s of [-1,1]){
  // Round turrets where the wings meet the middle.
  const x=s*26.6;drum(k,x,-1.2,0,F[1],4.6,12,1.3,4.6,ochre);drum(k,x,-1.2,F[1],F[2]-F[1],4.5,12,1.3,4.6,ochre);drum(k,x,-1.2,F[2],H-F[2]+3.2,4.4,12,1.15,5.6,ochre);k.tube(x,H+3.9,-1.2,1.0,9.6,9.2,grey,16);k.lathe(x,-1.2,[[4.4,24.0],[4.75,25.4],[4.5,27.3],[3.6,29.2],[2.2,30.6],[.7,31.5],[.25,32.6]],dark,16);for(const y of [25.4,27.2])k.tube(x,y,-1.2,.2,9.7,9.5,grey,16);k.tube(x,33.6,-1.2,2.2,.22,.10,dark,6).ball(x,33.2,-1.2,.32,dark).ball(x,34.2,-1.2,.22,dark);
  // The forward wing.
  const a=s>0?31:-56,b=s>0?56:-31,m=(a+b)/2,z0=-26;k.box(m,H/2,(z0+14)/2,25,H,14-z0,ochre).box(m,.5,(z0+14)/2,25.4,1.0,14.4-z0,grey);
  k.move(m,0,(z0+14)/2,Math.PI/2);k.ridge(0,H,0,14-z0,6.4,25.4,tile);for(const q of [-1,1])for(let i=0;i<4;i++)k.box(-13+i*8.6,H+1.8,q*10.6,1.9,2.4,2.4,ochre).gable(-13+i*8.6,H+3,q*10.6,2.4,1.9,2.7,trim);k.move(0,0,0,0);
  for(const [side,yaw] of [[a,Math.PI/2],[b,-Math.PI/2]] as const){k.move(side,0,-6,yaw);const g=16.5;for(const [y,n,h] of [[1,6,4.8],[F[1]+.9,9,4.2],[F[2]+.9,12,3.7]] as const)arches(k,-g,g,y,n,h);bands(k,-g,g,0,[F[1],F[2],H]);parapet(k,-g,g,H,0);k.move(0,0,0,0);}
  bands(k,a,b,z0,[F[1],F[2],H]);const gx=s*49;for(const [y,n,h] of [[1,3,4.8],[F[1]+.9,4,4.2],[F[2]+.9,5,3.8]] as const)arches(k,gx-6.4,gx+6.4,y,n,h,z0);gable(k,gx,H,z0+1.2,14.4,9.4,2.8,2.5);k.box(gx,H+10,z0+1.2,1.6,1.4,1.6,grey).tube(gx,H+11.6,z0+1.2,2.0,1.7,.9,dark,8).ball(gx,H+13,z0+1.2,.48,dark);
  // Its porch, with pointed gablets over the carriage arches.
  k.box(gx,2.9,z0-2.4,14,5.8,4.8,warm);arches(k,gx-6.6,gx+6.6,.3,3,4.7,z0-4.8,true,.74);k.box(gx,5.9,z0-2.4,14.6,.4,5.2,trim);for(const d of [-4.4,0,4.4])k.gable(gx+d,5.9,z0-4.7,3.6,2.3,.5,trim);for(const d of [-7,7])pinnacle(k,gx+d,5.2,z0-4.8,6.2,.5);
  // The square tower and its spire.
  const tx=s*36.6,tz=z0-.6,w=9.4,top=33.4;k.box(tx,top/2,tz,w,top,w,ochre).box(tx,.6,tz,w+.5,1.2,w+.5,grey);
  for(let q=0;q<4;q++){k.move(tx,0,tz,q*Math.PI/2);const f=-w/2;for(const [y,n,h,sh] of [[1.4,1,4.4,.36],[F[1]+1.0,1,4.6,.40],[F[2]+1.0,1,4.6,.34],[H+3.2,1,7.4,.38]] as const){arches(k,-w/2,w/2,y,n,h,f,false,sh);}bands(k,-w/2,w/2,f,[F[1],F[2],H,H+1.9,top-.4]);parapet(k,-w/2,w/2,top,f);k.move(0,0,0,0);}
  for(const cx of [-1,1])for(const cz2 of [-1,1]){const px=tx+cx*w/2,pz=tz+cz2*w/2;k.tube(px,top/2+.6,pz,top+1.2,2.0,2.0,ochre,8);for(const y of [F[1],F[2],H,H+7])k.tube(px,y,pz,.4,2.5,2.5,trim,8);k.tube(px,top+1.4,pz,.9,2.2,3.0,trim,8).tube(px,top+2.5,pz,1.4,2.1,2.1,grey,8).tube(px,top+5.6,pz,4.8,2.5,.08,dark,8).tube(px,top+8.4,pz,.8,.08,.42,dark,5);}
  k.tube(tx,top+1.8,tz,3.6,5.6,5.2,grey,8).tube(tx,top+3.8,tz,.5,6.2,6.2,trim,8).tube(tx,top+9.4,tz,10.8,5.0,.16,dark,8);for(const [y,d] of [[5.6,4.5],[8.0,3.3],[10.4,2.1]])k.tube(tx,top+y,tz,.28,d+.1,d,trim,8);for(let i=0;i<8;i+=2){const q=i*Math.PI/4+Math.PI/4;pinnacle(k,tx+Math.cos(q)*2.9,top+2.6,tz+Math.sin(q)*2.9,4.4,.34);}k.tube(tx,top+16.8,tz,4.6,.12,.05,dark,5).ball(tx,top+15.2,tz,.4,dark);
 }
 return k;
}
/** The street in front: garden with ashoka trees, road and the black and yellow taxis. */
export function forecourt(){const k=kit(),road:RGB=[.30,.30,.31];
 k.box(20,-.85,-41,260,1.6,22,road).box(20,-.75,-58,260,1.6,12,[.55,.51,.44]).box(20,.0,-52,260,.36,.4,[.75,.73,.68]).box(20,-.75,-9,260,1.6,46,[.55,.51,.44]).box(0,.08,-13,46,.24,22,[.24,.35,.15]).box(20,.0,-30,260,.36,.4,[.75,.73,.68]);for(let i=0;i<42;i++)k.box(-106+i*6,-.03,-41,2.6,.04,.18,white);
 for(let i=0;i<60;i++){const x=-29.5+i;if(Math.abs(x)>3)k.box(x,.95,-25,.06,1.5,.06,hollow);}for(const s of [-1,1])k.box(s*16.4,1.6,-25,26.6,.08,.08,hollow);
 for(const x of [-21,-17.5,-14,-10.5,10.5,14,17.5,21]){const h=8.6+((x*7%5)+5)%5*.35,g=(i:number):RGB=>[.10+.02*i,.27+.035*i,.09];k.tube(x,.8,-17,1.6,.3,.26,[.30,.22,.15],6);for(let i=0;i<5;i++)k.tube(x,1.6+h*(i+.5)/5,-17,h/5+.5,2.5-.36*i,1.9-.40*i,g(i%2),9);}
 return k;}
export function taxi(){const b:RGB=[.07,.07,.08],y:RGB=[.92,.68,.10],k=kit();k.box(0,.68,0,1.55,.56,3.55,b).box(0,.42,0,1.58,.12,3.65,[.16,.16,.17]).box(0,1.17,.18,1.40,.46,1.9,[.14,.18,.21]).box(0,1.44,.20,1.42,.12,1.8,y).box(0,1.53,.1,.42,.12,.16,y).box(0,1.16,-.86,1.34,.50,.05,[.14,.18,.21],.62);for(const x of [-.69,.69]){k.box(x,1.17,.22,.08,.48,.10,y).box(x*.78,.74,-1.79,.30,.16,.04,white).box(x*.82,.78,1.79,.22,.18,.04,[.65,.08,.06]);for(const z of [-1.12,1.12])k.tube(x*1.03,.30,z,.18,.60,.60,[.05,.05,.05],10,0,Math.PI/2);}k.box(0,.55,-1.83,.42,.12,.02,y);return k;}
/** One buffer stop, and the floor that closes the end of the platforms. */
export const buffer=()=>{const k=kit(),r:RGB=[.72,.12,.09];for(const x of [-.84,.84])k.box(x,.75,0,.16,1.3,.18,r).bar([x,1.3,0],[x,.15,1.5],.13,r).tube(x,1.05,-.30,.45,.30,.30,[.12,.12,.13],10,Math.PI/2).tube(x,1.05,-.54,.07,.48,.48,[.12,.12,.13],12,Math.PI/2);return k.box(0,1.05,0,2.5,.42,.18,r).box(0,1.05,-.10,.8,.42,.02,white);};
