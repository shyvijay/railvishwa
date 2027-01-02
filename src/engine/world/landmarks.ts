import type {VertexData} from '@babylonjs/core';
import {chosen} from '../railway/active';
import {focusOf,type Span} from '../railway/structures';
import {builder,type Origin,type P} from './faces';
import {sweep} from './track';
import {girders} from './works';
// Three bridges drawn from their published sizes rather than a pattern.
// Chenab: 1315 m; spans from the Katra end 55+2x65, the 467 m arch, 65+55+40+9x50+40 m (Konkan Railway).
// Anji Khad: 473 m on 96 cables from one pylon, 193 m from its foot, with a main span of 290 m.
// Pamban: 99 spans of 18.3 m and a 72.5 m lift span about 470 m from the Pamban end, towers of 34 m; the old bridge beside it.
// Member sizes, bracing and the shape of the piers are simplified, and so are the exact places of the foundations.
type Parts={pale:VertexData;trim:VertexData;steel?:VertexData};
type Maker=ReturnType<typeof builder>;
/** Middle of the two tracks the decks are wide enough for, and the edges of the deck. */
const C=2.35,X0=-3.75,X1=8.45;
const railing=(from:number,to:number,o:Origin)=>[X0-.1,X1+.1].flatMap(s=>[.55,.95,1.35].map(y=>sweep(from,to,12,[[s-.04,y-.04],[s-.04,y+.04],[s+.04,y+.04],[s+.04,y-.04],[s-.04,y-.04]],o,.3)));
/** A box girder hung below the track. */
const box=(from:number,to:number,o:Origin,deep:number,half:number)=>sweep(from,to,8,[[X0-.3,-.45],[X0-.3,.12],[X0,.12],[X0,-.35],[X1,-.35],[X1,.12],[X1+.3,.12],[X1+.3,-.45],[C+half,-1.5],[C+half*.86,-deep],[C-half*.86,-deep],[C-half,-1.5],[X0-.3,-.45]],o,.2);
/** A steel tower on four legs that lean outwards, tied by crosses. */
function trestle(k:Maker,m:number,top:number,foot:number,half:number,w:number,lean=.085){
 const h=top-foot,n=Math.max(1,Math.round(h/15)),at=(i:number,a:number,c:number):P=>{const y=top-h*i/n,d=top-y;return [m+a*(1.9+d*.022),C+c*(half+d*lean),y];};
 for(const a of [-1,1])for(const c of [-1,1])k.bar(at(0,a,c),at(n,a,c),w);
 for(let i=0;i<n;i++){for(const a of [-1,1]){k.bar(at(i,a,-1),at(i+1,a,1),w*.5);k.bar(at(i,a,1),at(i+1,a,-1),w*.5);k.bar(at(i+1,a,-1),at(i+1,a,1),w*.5);}for(const c of [-1,1]){k.bar(at(i,-1,c),at(i+1,1,c),w*.4);k.bar(at(i+1,-1,c),at(i+1,1,c),w*.4);}}
}
function chenab(b:Span,o:Origin,low:boolean,ground:(m:number,s:number)=>number):Parts{
 const steel=builder(o),stone=builder(o),back=!!chosen?.info.back,at=(u:number)=>back?b.to-u:b.from+u,L=b.to-b.from,A0=185,A1=652,MID=(A0+A1)/2,HALF=(A1-A0)/2,deck=-5.4,crown=-9;
 const gone=(u:number)=>ground(at(u),C);
 // The arch: two leaning ribs, each a truss, deeper towards its feet.
 const feet=[Math.min(-95,Math.max(-150,gone(A0)+14)),Math.min(-95,Math.max(-150,gone(A1)+14))],top=(v:number)=>crown-(-feet[v<0?0:1]+crown)*v*v,low_=(v:number)=>top(v)-7-6*v*v,side=(y:number,e:number)=>C+e*(5.6+Math.max(0,crown-y)*.085);
 const n=low?20:30,rib=(i:number,e:number,under:boolean):P=>{const v=i/n*2-1,y=under?low_(v):top(v);return [at(MID+v*HALF),side(y,e),y];};
 for(let i=0;i<=n;i++){
  for(const e of [-1,1]){steel.bar(rib(i,e,false),rib(i,e,true),.7);if(i<n){steel.bar(rib(i,e,false),rib(i+1,e,false),1.5,1.9);steel.bar(rib(i,e,true),rib(i+1,e,true),1.5,1.9);const d=(i<n/2)===true;steel.bar(rib(i,e,d),rib(i+1,e,!d),.8);}}
  for(const u of [false,true]){steel.bar(rib(i,-1,u),rib(i,1,u),.6);if(i<n){const d=i%2?1:-1;steel.bar(rib(i,d,u),rib(i+1,-d,u),.5);}}
 }
 for(let k=1;k<10;k++){const v=k/10*2-1,y=top(v);if(deck-y>3)trestle(steel,at(MID+v*HALF),deck,y,5,.8);}
 // Viaducts on both sides, and the two tall piers over the feet of the arch.
 [A0,A1].forEach((u,i)=>{const g=gone(u),f=feet[i],foot=f+4;trestle(steel,at(u),deck,foot,5,1.2);const e=side(f,1)-C;for(const c of [-1,1])stone.box(at(u)-9,at(u)+9,C+c*e-5.5,C+c*e+5.5,Math.min(g,f)-26,f+1);stone.box(at(u)-6,at(u)+6,C-e,C+e,Math.min(g,f)-26,f-3);});
 for(const u of [55,120,A1+65,A1+120,A1+160,...Array.from({length:8},(_,k)=>A1+210+k*50)]){if(u>L-12)continue;const g=gone(u);if(g<deck-7){trestle(steel,at(u),deck,g+1.5,4.4,.9,.06);stone.box(at(u)-5,at(u)+5,C-6-(deck-g)*.06,C+6+(deck-g)*.06,g-14,g+1.8);}else stone.box(at(u)-1.5,at(u)+1.5,C-5,C+5,Math.min(g,deck)-10,deck);}
 for(const [p,q] of [[b.from-3,b.from+4],[b.to-4,b.to+3]])stone.box(p,q,X0-.6,X1+.6,-26,-1.2);
 return {pale:steel.data().merge([box(b.from,b.to,o,-deck,4.6),...railing(b.from,b.to,o)]),trim:stone.data()};
}
function anji(b:Span,o:Origin,low:boolean,ground:(m:number,s:number)=>number):Parts{
 const steel=builder(o),stone=builder(o),p=focusOf(b),back=!!chosen?.info.back,dir=back?-1:1,foot=Math.min(-40,ground(p,C)),top=foot+193,join=Math.min(58,top-40),deck=-3.2;
 // An inverted Y: two legs either side of the deck that meet high above it.
 for(const e of [-1,1]){stone.bar([p,C+e*14,foot-12],[p,C+e*12.5,-6],6,5);stone.bar([p,C+e*12.5,-6],[p,C+e*1.8,join],5,4);}
 stone.bar([p,C-13,-9],[p,C+13,-9],5,4);stone.bar([p,C,join-3],[p,C,top],5.5,5);stone.box(p-11,p+11,C-22,C+22,foot-30,foot+3);
 const N=24,main=(k:number)=>12+k*11.5,rear=(k:number)=>10+k*Math.min(7.2,(b.to-b.from-290-16)/N);
 for(let k=0;k<N;k++)for(const [d,x] of [[-dir,main(k)],[dir,rear(k)]])for(const e of [-1,1])if(!low||k%2)steel.bar([p+d*2.4,C+e*1.2,join+6+(top-join-10)*k/(N-1)],[p+d*x,C+e*6.6,.3],low?.34:.24);
 const pier=p+dir*96,g=ground(pier,C);if(g<-8)stone.box(pier-1.6,pier+1.6,C-4,C+4,g-8,deck);
 for(const [q,r] of [[b.from-3,b.from+4],[b.to-4,b.to+3]])stone.box(q,r,X0-.6,X1+.6,Math.max(-60,Math.min(-14,ground((q+r)/2,C)-8)),-1.2);
 return {pale:steel.data().merge([box(b.from,b.to,o,-deck,6),...railing(b.from,b.to,o)]),trim:stone.data()};
}
function pamban(b:Span,o:Origin,low:boolean):Parts{
 const mid=focusOf(b),H=36.25,pale=builder(o),stone=builder(o),old=builder(o),parts=[girders({...b,to:mid-H-9},o,low,18.3,true),girders({...b,from:mid+H+9},o,low,18.3,true)],foot=-b.depth-5;
 // The lift span: two trusses with the train running between them.
 const S=[C-6.9,C+6.9],n=8,bot=-1.0,y=(i:number)=>8.9+2.6*Math.sin(Math.PI*i/n),m=(i:number)=>mid-H+2*H*i/n;
 for(const s of S){for(let i=0;i<n;i++){pale.bar([m(i),s,bot],[m(i+1),s,bot],.7,.9);if(i&&i<n-1)pale.bar([m(i),s,y(i)],[m(i+1),s,y(i+1)],.7,.8);const up=i%2===0;pale.bar([m(i),s,up?bot:y(i)],[m(i+1),s,up?y(i+1):bot],.55,.6);if(i)pale.bar([m(i),s,bot],[m(i),s,y(i)],.4);}}
 for(let i=1;i<n;i++){pale.bar([m(i),S[0],y(i)],[m(i),S[1],y(i)],.45);if(i<n-1){pale.bar([m(i),S[0],y(i)],[m(i+1),S[1],y(i+1)],.25);pale.bar([m(i),S[1],y(i)],[m(i+1),S[0],y(i+1)],.25);}}
 for(let i=0;i<=n*2;i++){const q=mid-H+2*H*i/n/2;pale.bar([q,S[0],bot],[q,S[1],bot],.35,.8);}
 // A tower at each end, 34 m tall, with its sheaves and the counterweight, which hangs high while the span is down.
 const top=34-4.5;
 for(const e of [-1,1]){
  const a=mid+e*(H+1),z=a+e*7.5,legs:[number,number][]=[[a,S[0]-1.5],[a,S[1]+1.5],[z,S[0]-1.5],[z,S[1]+1.5]];for(const [q,s] of legs)pale.bar([q,s,-3],[q,s,top],.85);
  const levels=[9.6,14.5,19.5,24.5,top];levels.forEach((h,i)=>{for(const s of [S[0]-1.5,S[1]+1.5])pale.bar([a,s,h],[z,s,h],.4);for(const q of [a,z])pale.bar([q,S[0]-1.5,h],[q,S[1]+1.5,h],.45);if(i){const g=levels[i-1];for(const s of [S[0]-1.5,S[1]+1.5]){pale.bar([a,s,g],[z,s,h],.28);pale.bar([z,s,g],[a,s,h],.28);}for(const q of [a,z]){pale.bar([q,S[0]-1.5,g],[q,C,h],.3);pale.bar([q,S[1]+1.5,g],[q,C,h],.3);}}});
  for(const s of [S[0]-1.5,S[1]+1.5]){pale.bar([a,s,-3],[z,s,9.6],.28);}
  pale.box(Math.min(a,z)-.8,Math.max(a,z)+.8,S[0]-2.3,S[1]+2.3,top,top+.35);pale.box(Math.min(a,z)+1,Math.max(a,z)-1,C-3.4,C+3.4,top+.35,top+3.2);
  for(const s of [S[0]-.6,S[1]+.6]){const r=1.9,hub=a+e*2;for(let k=0;k<10;k++){const t=(j:number):P=>[hub+Math.cos(j*Math.PI/5)*r,s,top+2+Math.sin(j*Math.PI/5)*r];pale.bar(t(k),t(k+1),.5,.35);if(k<5)pale.bar(t(k),t(k+5),.2);}
   for(const d of [-.25,.25])pale.bar([a-e*1.4,s+d,y(0)-7],[a-e*.1,s+d,top+2],.1);}
  stone.box(Math.min(a,z)+1.6,Math.max(a,z)-.6,S[0]+.6,S[1]-.6,19.6,24.2);
  stone.box(Math.min(a,z)-1.4,Math.max(a,z)+1.4,S[0]-3.2,S[1]+3.2,foot,-3);
 }
 // The bridge of 1914, out of use: low plate girders on stone piers, 16 to 45 m away. The gap is where its rolling lift span stood; that is being taken down.
 const back=!!chosen?.info.back,len=b.to-b.from,off=(u:number)=>u<.72?16+29*u/.72:u<.9?45:45-27*(u-.9)/.1,step=low?24:12.5,drop=-3;
 const spot=(u:number):[number,number]=>[back?b.to-u:b.from+u,(back?-1:1)*off(u/len)+(back?0:4.7)];
 for(let u=6;u<len-6;u+=step){const gone=Math.abs(u+step/2-(len-470))<34,[p,s]=spot(u),[q,r]=spot(Math.min(len-6,u+step));
  stone.box(p-.9,p+.9,s-2.1,s+2.1,foot,drop-1.15);if(gone)continue;for(const e of [-1.05,1.05])old.bar([p,s+e,drop-.55],[q,r+e,drop-.55],.3,1.15);old.bar([p,s,drop+.05],[q,r,drop+.05],2.6,.14);}
 return {pale:pale.data().merge(parts.map(x=>x.steel)),trim:stone.data().merge(parts.map(x=>x.trim)),steel:old.data()};
}
export function landmark(b:Span,o:Origin,low:boolean,ground:(m:number,s:number)=>number):Parts{return b.known==='chenab'?chenab(b,o,low,ground):b.known==='anji'?anji(b,o,low,ground):pamban(b,o,low);}
