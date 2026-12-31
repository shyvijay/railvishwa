import {Mesh,VertexData,type Scene} from '@babylonjs/core';
export type RGB=[number,number,number];
/** Collects coloured shapes into one mesh. Flat shapes (arch, disc) face local -z. */
export function kit(){
 const pos:number[]=[],nor:number[]=[],col:number[]=[],idx:number[]=[];let mx=0,my=0,mz=0,mc=1,ms=0;
 const add=(p:number[],n:number[],c:RGB)=>{pos.push(mx+p[0]*mc+p[2]*ms,my+p[1],mz-p[0]*ms+p[2]*mc);nor.push(n[0]*mc+n[2]*ms,n[1],-n[0]*ms+n[2]*mc);col.push(...c,1);};
 const put=(p:number[],n:number[],o:number[],c:RGB,rx:number,rz:number)=>{const f=(v:number[])=>{const a=Math.cos(rz),b=Math.sin(rz),x=v[0]*a-v[1]*b,y=v[0]*b+v[1]*a,e=Math.cos(rx),g=Math.sin(rx);return [x,y*e-v[2]*g,y*g+v[2]*e];},q=f(p),m=f(n);add([q[0]+o[0],q[1]+o[1],q[2]+o[2]],m,c);};
 /** A flat convex face, its corners given clockwise as seen from its front. */
 const face=(list:number[][],c:RGB)=>{const [a,b,d]=list,u=b.map((v,i)=>v-a[i]),v=d.map((w,i)=>w-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1,q=pos.length/3;for(const p of list)add(p,n.map(x=>x/l),c);for(let i=1;i<list.length-1;i++)idx.push(q,q+i+1,q+i);};
 const self={
  /** Everything after this is turned by `yaw` and moved, until the next call. */
  move(x:number,y:number,z:number,yaw:number){mx=x;my=y;mz=z;mc=Math.cos(yaw);ms=Math.sin(yaw);return self;},
  box(x:number,y:number,z:number,w:number,h:number,d:number,c:RGB,rx=0,rz=0){const half=[w/2,h/2,d/2];
   for(let k=0;k<3;k++)for(const s of [1,-1]){const u=(k+1)%3,v=(k+2)%3,q=pos.length/3,n=[0,0,0];n[k]=s;for(const [a,b] of s>0?[[-1,-1],[1,-1],[1,1],[-1,1]]:[[-1,-1],[-1,1],[1,1],[1,-1]]){const p=[0,0,0];p[k]=s*half[k];p[u]=a*half[u];p[v]=b*half[v];put(p,n,[x,y,z],c,rx,rz);}idx.push(q,q+2,q+1,q,q+3,q+2);}
   return self;},
  /** An upright cylinder, or a cone if the two widths differ. With few sides it is a prism, its first corner at angle `turn`. */
  tube(x:number,y:number,z:number,h:number,low:number,top:number,c:RGB,n=10,rx=0,rz=0,turn=0){const lift=(low-top)/2/h,flat=n<=8&&Math.max(low,top)>1.4;
   for(let i=0;i<n;i++){const q=pos.length/3;for(const j of [0,1]){const a=(i+j)/n*2*Math.PI+turn,m=flat?(i+.5)/n*2*Math.PI+turn:a,l=Math.hypot(1,lift),N=[Math.cos(m)/l,lift/l,Math.sin(m)/l];put([Math.cos(a)*low/2,-h/2,Math.sin(a)*low/2],N,[x,y,z],c,rx,rz);put([Math.cos(a)*top/2,h/2,Math.sin(a)*top/2],N,[x,y,z],c,rx,rz);}idx.push(q,q+2,q+1,q+1,q+2,q+3);}
   for(const s of [1,-1]){const r=(s>0?top:low)/2;if(r<.06)continue;const k=pos.length/3;for(let i=0;i<n;i++){const a=i/n*2*Math.PI+turn;put([Math.cos(a)*r,s*h/2,Math.sin(a)*r],[0,s,0],[x,y,z],c,rx,rz);}for(let i=1;i<n-1;i++)idx.push(k,...(s>0?[k+i,k+i+1]:[k+i+1,k+i]));}
   return self;},
  /** A dome or other turned shape from its [radius, height] outline, bottom first. */
  lathe(x:number,z:number,line:[number,number][],c:RGB,n=16,turn=0){const q=pos.length/3;line.forEach(([r,y],j)=>{const [r0,y0]=line[Math.max(0,j-1)],[r1,y1]=line[Math.min(line.length-1,j+1)],l=Math.hypot(r1-r0,y1-y0),o=(y1-y0)/l,u=(r0-r1)/l;for(let i=0;i<=n;i++){const a=i/n*2*Math.PI+turn;add([x+Math.cos(a)*r,y,z+Math.sin(a)*r],[Math.cos(a)*o,u,Math.sin(a)*o],c);}});
   for(let j=0;j<line.length-1;j++)for(let i=0;i<n;i++){const a=q+j*(n+1)+i,b=a+n+1;idx.push(a,a+1,b,b,a+1,b+1);}return self;},
  ball(x:number,y:number,z:number,r:number,c:RGB){return self.lathe(x,z,Array.from({length:6},(_,i):[number,number]=>[Math.sin(i*Math.PI/5)*r,y-Math.cos(i*Math.PI/5)*r]),c,8);},
  /** A round-headed opening, `y` at its sill. */
  arch(x:number,y:number,z:number,w:number,h:number,c:RGB){const r=w/2,list=[[x-r,y,z]];for(let i=0;i<=8;i++){const a=Math.PI*(1-i/8);list.push([x+Math.cos(a)*r,y+h-r+Math.sin(a)*r,z]);}list.push([x+r,y,z]);face(list,c);return self;},
  disc(x:number,y:number,z:number,r:number,c:RGB){face(Array.from({length:20},(_,i)=>{const a=-i/20*2*Math.PI;return [x+Math.cos(a)*r,y+Math.sin(a)*r,z];}),c);return self;},
  /** A triangular block, `y` at its base, facing both ways along z. */
  gable(x:number,y:number,z:number,w:number,h:number,d:number,c:RGB){const l=x-w/2,r=x+w/2,f=z-d/2,b=z+d/2,t=y+h;face([[l,y,f],[x,t,f],[r,y,f]],c);face([[r,y,b],[x,t,b],[l,y,b]],c);face([[l,y,b],[x,t,b],[x,t,f],[l,y,f]],c);face([[r,y,f],[x,t,f],[x,t,b],[r,y,b]],c);return self;},
  /** A pitched roof whose ridge runs along x. */
  ridge(x:number,y:number,z:number,l:number,h:number,d:number,c:RGB){const a=x-l/2,b=x+l/2,f=z-d/2,k=z+d/2,t=y+h;face([[a,y,f],[a,t,z],[b,t,z],[b,y,f]],c);face([[b,y,k],[b,t,z],[a,t,z],[a,y,k]],c);face([[a,y,k],[a,t,z],[a,y,f]],c);face([[b,y,f],[b,t,z],[b,y,k]],c);return self;},
  /** A thin bar between two points in the same x or z plane. */
  bar(a:number[],b:number[],t:number,c:RGB){const d=b.map((v,i)=>v-a[i]),l=Math.hypot(...d),m=a.map((v,i)=>(v+b[i])/2);return Math.abs(d[2])<1e-6?self.box(m[0],m[1],m[2],l,t,t,c,0,Math.atan2(d[1],d[0])):self.box(m[0],m[1],m[2],t,t,l,c,Math.atan2(-d[1],d[2]));},
  data(){const d=new VertexData();d.positions=pos;d.normals=nor;d.colors=col;d.indices=idx;return d;},
  mesh(name:string,scene:Scene){const m=new Mesh(name,scene);self.data().applyToMesh(m);m.isPickable=false;m.receiveShadows=true;return m;},
 };return self;
}
export type Kit=ReturnType<typeof kit>;
