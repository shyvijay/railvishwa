import {DynamicTexture,Mesh,Texture,VertexData,type TransformNode,type Scene} from '@babylonjs/core';
import {look,type Air} from '../world/look';
import {formation} from '../railway/formations';
// One strip per vehicle, shared by both sides. No per-passenger draw calls.
export const W=2048,H=144,stride=180;
const classes:Record<string,string>={GN:'GENERAL',S:'SLEEPER',SE:'SLEEPER',D:'SECOND SEATING',DL:'SECOND • LUGGAGE',C:'AC CHAIR CAR',B:'AC 3 TIER',BE:'AC 3 TIER',M:'AC 3 ECONOMY',A:'AC 2 TIER',H:'FIRST AC',AB:'AC 2 / 3 TIER',HA:'FIRST AC / AC 2',EV:'VISTADOME',PC:'DINING CAR',GRD:'LUGGAGE • GUARD',PWR:'POWER CAR'};
export function drawCoach(c:CanvasRenderingContext2D,code:string,row:number,blue:boolean){
 let seed=8931+row*173;
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const pick=(a:string[])=>a[Math.floor(rnd()*a.length)];
 const type=code.replace(/\d+$/,''),gn=type==='GN',sleep=type==='S'||type==='SE',power=type==='PWR',guard=type==='GRD',dining=type==='PC',vista=type==='EV';
 const barred=gn||sleep||type==='D'||type==='DL'||guard;
 const tint=blue?'#749bc0':power?'#a1a8aa':vista?'#203749':'#ce391f';
 const rect=(x:number,y:number,w:number,h:number,col:string)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
 const oval=(x:number,y:number,w:number,h:number,col:string)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();};
 const line=(x:number,y:number,u:number,v:number,width:number,col:string)=>{c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();};
 function passenger(x:number,y:number,scale:number){
  c.save();c.translate(x,y);c.scale(scale,scale);c.rotate((rnd()-.5)*.26);
  const skin=pick(['#985b3e','#c28760','#915436','#d2996c','#b7764f']),shirt=pick(['#dc7737','#4d90ad','#f3e6c9','#276962','#bd4254','#f3ad31','#9b78a8','#82965c','#d6dcde']),hair=pick(['#221f21','#241b16','#14161e','#51463e']);
  const turn=(rnd()-.5)*7;
  oval(0,47,28,28,shirt);rect(-26,44,52,55,shirt);
  rect(-6,10,12,14,skin);oval(0,0,14,18,hair);
  oval(turn,2,11.6,15,skin);oval(-turn,-11,13,6,hair);
  for(const a of [-1,1]){oval(turn*1.5+a*4.4,1,1.55,1.2,'#312620');line(turn*1.5+a*4-2,-2,turn*1.5+a*4+2,-2,1.3,hair);}
  line(turn,4,turn+1,7,1.6,'#80412e');line(turn-3,10,turn+3,10,1.4,'#753529');
  if(rnd()<.4)oval(turn,8,5,1.5,hair);
  if(rnd()<.18){oval(0,-14,16,6,'#e7ddc8');rect(-13,-20,26,6,'#fbefd9');}
  line(-10,22,0,31,3,'#ffffff72');line(10,22,0,31,3,'#ffffff72');
  if(rnd()<.42){line(17,32,23,51,12,shirt);line(23,51,3,56,9,skin);oval(1,56,6,4,skin);}
  c.restore();
 }
 c.save();c.translate(0,row*stride);rect(0,0,W,H,tint);
 rect(0,3,W,3,'#ffffff37');rect(0,H-6,W,4,'#00000035');
 const count=power?7:guard?9:vista?6:gn?14:sleep?12:barred?13:dining?9:8;
 const pitch=1984/count;
 for(let i=0;i<count;i++){
  const louvre=power||(guard&&i>=2&&i<=6)||(type==='DL'&&i>9);
  const x=32+i*pitch+8,w=pitch-16,y=vista?8:barred?22:16,h=H-2*y;
  rect(x-4,y-4,w+8,h+8,barred?'#988d7e':'#dedbd1');
  rect(x-2,y-2,w+4,h+4,'#24272b');
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.translate(x,y);
  if(louvre){
   rect(0,0,w,h,'#374044');
   for(let j=2;j<h;j+=7)rect(0,j,w,3,'#909596');
   for(let j=0;j<w;j+=w/3)rect(j,0,4,h,'#242a30');
  }else if(barred){
   rect(0,0,w,h,'#292827');rect(0,3,w,7,'#9e997e');
   if(!guard){
    const n=gn?4:sleep?1:2;
    for(let j=0;j<n;j++)passenger((j+.5)*w/n,gn?16+rnd()*14:34+rnd()*17,.7);
    rect(0,0,w,h,'#12162460');
    for(let j=0;j<(gn?3:2);j++)passenger((j+.5)*w/(gn?3:2),44+rnd()*18,.84+rnd()*.18);
   }
   if(sleep||rnd()<.15)for(let j=0;j<(sleep?22:12);j+=5)rect(0,j,w,5,j%2?'#847e72':'#b4afa0');
   for(let j=14;j<h;j+=19){rect(0,j,w,3,'#222328');rect(0,j,w,1.4,'#dbd8cc');}
   rect(w*.5-2,0,4,h,'#a7aca7');
  }else{
   const grad=c.createLinearGradient(0,0,0,h);grad.addColorStop(0,vista?'#608697':'#33495b');grad.addColorStop(1,'#101a21');c.fillStyle=grad;c.fillRect(0,0,w,h);
   if(dining||vista||type==='C'){for(let j=0;j<4;j++)passenger((j+.5)*w/4,66+rnd()*12,.78);rect(0,0,w,h,'#1a344c97');}
   else{const curtain=type==='H'||type==='HA'?'#a68767':type==='A'?'#526571':'#375679';const width=w*(.06+rnd()*.28);for(let j=0;j<width;j+=6){rect(j,0,5,h,curtain);rect(w-j-5,0,5,h,curtain);}}
   line(w*.68,-4,w*.43,h+3,22,'#e6fcff18');
   if(vista)rect(0,0,w,12,'#b5dae3');
  }
  c.restore();
 }
 rect(0,145,350,34,'#efc347');rect(351,145,36,34,'#e2ddc7');
 c.fillStyle='#1a1513';c.font='bold 24px sans-serif';c.fillText(code+'   '+classes[type],8,171,334);
 // Identification boards on the two end pillars.
 for(const x of [18,W-18]){
  c.save();c.translate(x,H/2);c.rotate(-Math.PI/2);rect(-68,-15,136,30,'#f5c843');
  c.fillStyle='#1a1b1a';c.textAlign='center';c.font='bold 14px sans-serif';c.fillText(classes[type]??code,0,5,131);c.restore();
 }
 c.restore();
}

export function coachSides(scene:Scene,air:Air,number:string,blue:boolean){
 const codes=formation(number);
 if(!codes.length)return;
 const height=stride*codes.length;
 const atlas=new DynamicTexture('Coach windows '+number,{width:W,height},scene,true,Texture.TRILINEAR_SAMPLINGMODE);
 atlas.wrapU=atlas.wrapV=Texture.CLAMP_ADDRESSMODE;
 const ctx=atlas.getContext() as unknown as CanvasRenderingContext2D;
 codes.forEach((code,row)=>drawCoach(ctx,code,row,blue));
 atlas.update(false);atlas.anisotropicFilteringLevel=4;
 const mat=look(scene,air,'train side panels','solid',{map:atlas,doubleSided:true});
 function attach(parent:TransformNode,row:number,labelOnly=false):Mesh|undefined{
  const code=codes[row];if(!code)return;
  const pos:number[]=[],uv:number[]=[],idx:number[]=[],norm:number[]=[];
  for(const side of [-1,1]){
   // Local Z follows the track. Reverse it on the opposite side to keep lettering readable.
   function panel(depth:number,z:number,y:number,w:number,h:number,u:number,v:number,du:number,dv:number){
    const start=pos.length/3;
    for(const [s,t] of [[0,0],[1,0],[1,1],[0,1]]){
     pos.push(side*depth,y+(.5-t)*h,side*(z+(s-.5)*w));norm.push(side,0,0);
     uv.push((u+s*du)/W,(row*stride+v+t*dv)/height);
    }
    idx.push(start,start+1,start+2,start,start+2,start+3);
   }
   if(!labelOnly)panel(1.661,0,2.38,18.32,1.26,1,1,W-2,H-2);
   if(labelOnly||code!=='GN')panel(1.655,4,1.47,2.95,.29,2,147,346,30);
   // Raised metal rods over each opening share the same draw call.
   if(!labelOnly&&/^(GN|S|D)/.test(code)){
    const n=code==='GN'?14:code.startsWith('S')?12:13;
    for(let i=0;i<n;i++){
     if(code.startsWith('DL')&&i>9)continue;
     const pitch=1984/n;
     for(const offset of [36,55,74,93,112])
      panel(1.685,(32+(i+.5)*pitch-W/2)*18.32/(W-2),2.38+(72-offset)*1.26/(H-2),(pitch-16)*18.32/(W-2),.013,363,156,8,8);
    }
   }
  }
  const mesh=new Mesh('train '+number+' coach '+(row+1)+' '+code,scene),data=new VertexData();
  data.positions=pos;data.indices=idx;data.uvs=uv;data.normals=norm;data.applyToMesh(mesh);
  mesh.parent=parent;mesh.material=mat;mesh.isPickable=false;mesh.receiveShadows=true;
  if(!labelOnly&&code==='GN')attach(parent,row,true);
  return mesh;
 }
 return {attach,light(dusk:number){mat.emissiveColor.set(.095*dusk,.076*dusk,.05*dusk);}};
}
