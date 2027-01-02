import {createThrough} from './through';
import {kit,type RGB} from '../world/kit';
import {Color3,DynamicTexture,Mesh,MeshBuilder,RawTexture,Texture,TransformNode,VertexData,type AbstractMesh,type Scene,type StandardMaterial} from '@babylonjs/core';
import {train as service,chosen,region} from '../railway/active';
import {look,type Air} from '../world/look';
// The detailed locomotive and coach, modelled by scripts/models/build_train.py.
export type Part={vehicle:string;/** Side windows of a driving car, lit like a coach's. */side?:boolean;material:string;positions:Float32Array;normals:Float32Array;uvs:Float32Array;colors:Float32Array;indices:Uint32Array};
type Gltf={meshes:{name:string;primitives:{attributes:Record<string,number>;indices:number;material:number}[]}[];materials:{name:string}[];accessors:{bufferView:number;byteOffset?:number;componentType:number;count:number;type:string}[];bufferViews:{byteOffset?:number}[]};
const ARRAYS={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array} as const,WIDTH:Record<string,number>={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
/** Reads the plain, unanimated GLB this project writes. Not a general glTF loader. */
export function readModel(glb:ArrayBuffer):Part[]{
 const head=new DataView(glb);if(head.getUint32(0,true)!==0x46546c67)throw new Error('Not a GLB file');
 const size=head.getUint32(12,true),g=JSON.parse(new TextDecoder().decode(new Uint8Array(glb,20,size))) as Gltf,start=28+size;
 const read=(i:number)=>{const a=g.accessors[i],T=ARRAYS[a.componentType as keyof typeof ARRAYS];return {a,data:new T(glb,start+(g.bufferViews[a.bufferView].byteOffset??0)+(a.byteOffset??0),a.count*WIDTH[a.type])};};
 return g.meshes.flatMap(m=>m.primitives.map(p=>{
  // glTF is right-handed; Babylon's scene is left-handed, so z changes sign.
  const flip=(i:number)=>{const v=Float32Array.from(read(i).data);for(let k=2;k<v.length;k+=3)v[k]=-v[k];return v;};
  const positions=flip(p.attributes.POSITION),normals=p.attributes.NORMAL===undefined?new Float32Array(positions.length):flip(p.attributes.NORMAL),n=positions.length/3,uvs=new Float32Array(n*2),colors=new Float32Array(n*4).fill(1);
  if(p.attributes.TEXCOORD_0!==undefined){const u=read(p.attributes.TEXCOORD_0).data;for(let k=0;k<n;k++){uvs[k*2]=u[k*2];uvs[k*2+1]=1-u[k*2+1];}}
  if(p.attributes.COLOR_0!==undefined){const {a,data}=read(p.attributes.COLOR_0),w=WIDTH[a.type],max=a.componentType===5126?1:a.componentType===5123?65535:255;for(let k=0;k<n;k++)for(let c=0;c<3;c++)colors[k*4+c]=(data[k*w+c]/max)**(1/2.2);}
  const indices=Uint32Array.from(read(p.indices).data);if(p.attributes.NORMAL===undefined)VertexData.ComputeNormals(positions,indices,normals);return {vehicle:m.name,material:g.materials?.[p.material]?.name??'prototype',positions,normals,uvs,colors,indices};
 }));
}
const VANDE=service.rake==='vande',ICF=service.rake==='icf';
export async function loadModel():Promise<Part[]|undefined>{
 // The Vande Bharat trainset has a file of its own. It takes the places of the locomotive and the coach.
 const [base,set]=await Promise.all([loadFile('train'),VANDE?loadFile('vande'):undefined]);if(!base)return base;if(!VANDE){const names=['wap7','general','sleeper','ac3tier','chaircar','vistadome','dining','generator'];const extra=await Promise.all(names.map(async name=>{try{const r=await fetch(`/models/${name}.glb`);if(!r.ok)return [];return readModel(await r.arrayBuffer()).map(p=>({...p,vehicle:'prototype-'+name,material:'prototype'}));}catch{return [];}}));return [...base,...extra.flat()];}if(!set)return base;
 return [...base.filter(p=>p.vehicle!=='loco'&&p.vehicle!=='coach'),...set.flatMap(p=>p.vehicle==='vbfront'&&p.material==='glass'?splitGlass(p):[p]).map(p=>({...p,vehicle:p.vehicle==='vbfront'?'loco':'coach'}))];
}
/** A driving car has passengers behind its side windows, which are lit, and the crew's dark cab ahead of z = 6. */
function splitGlass(p:Part):Part[]{const cab:number[]=[],side:number[]=[];for(let i=0;i<p.indices.length;i+=3){const t=[p.indices[i],p.indices[i+1],p.indices[i+2]],z=t.reduce((a,k)=>a+p.positions[k*3+2]/3,0);(z>6.1?cab:side).push(...t);}return [{...p,indices:Uint32Array.from(cab)},{...p,side:true,indices:Uint32Array.from(side)}];}
async function loadFile(name:string):Promise<Part[]|undefined>{
 try{const r=await fetch(`/models/${name}.glb.gz`);if(!r.ok)return undefined;const b=await r.arrayBuffer(),m=new Uint8Array(b);
  // Some servers unpack .gz files on the way.
  return readModel(m[0]===0x1f&&m[1]===0x8b?await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():b);
 }catch{return undefined;}
}
export function lettering(scene:Scene,dark=false){
 const ink=VANDE?'#f4f4f0':dark?'#20262b':'#f3ead0',name=service.name.replace(/^(Mumbai|Pune|Solapur) (?=Vande)/,'').toUpperCase(),short=chosen?chosen.info.mr:'डेक्कन क्वीन',ends=chosen?`${chosen.info.halts[0].mr} – ${chosen.info.halts.at(-1)!.mr}   ${service.from} – ${service.to}`.toUpperCase():'पुणे – मुंबई   PUNE – MUMBAI';
 const t=new DynamicTexture('train lettering'+(dark?' dark':''),{width:2048,height:512},scene,true),c=t.getContext() as unknown as CanvasRenderingContext2D,font=(px:number)=>{c.font=`700 ${px}px "Noto Sans Devanagari","Mukta","Kohinoor Devanagari","Nirmala UI",Arial,sans-serif`;};
 c.clearRect(0,0,2048,512);c.textAlign='center';c.textBaseline='middle';c.fillStyle=ink;
 font(112);c.fillText(VANDE?'वंदे भारत  VANDE BHARAT':`${short}  ${name}`,768,70,1500);font(76);c.fillText(ends,512,194,980);font(96);c.fillText(service.number,1280,196,480);c.fillText('WAP-4',256,324,480);c.fillStyle='#20262b';c.fillText('WAP-4',768,324,480);c.fillText(region==='tamil'||region==='kerala'?'दक्षिण  SR':region?'उत्तर  NR':'मध्य  CR',1280,324,480);font(70);c.fillText(/Deccan/.test(service.name)||VANDE?'AC CHAIR CAR':ICF?'UNRESERVED':'AC 3 TIER',1280,452,490);c.fillStyle='#ffb52e';font(96);c.fillText('मुंबई लोकल  LOCAL',512,452,980);c.fillStyle='#f3ead0';
 c.beginPath();c.arc(1792,256,253,0,7);c.fillStyle='#f3ead0';c.fill();c.beginPath();c.arc(1792,256,228,0,7);c.lineWidth=16;c.strokeStyle='#12356f';c.stroke();c.fillStyle='#12356f';font(104);c.fillText(short,1792,168,360);font(98);{const w=name.split(' ');c.fillText(w.slice(0,Math.ceil(w.length/2)).join(' '),1792,282,390);c.fillText(w.slice(Math.ceil(w.length/2)).join(' '),1792,380,300);}
 t.update();t.anisotropicFilteringLevel=8;return t;
}
/** One mesh from one part of the model file. */
export function meshOf(scene:Scene,p:Part){const m=new Mesh(`train ${p.vehicle} ${p.material}`,scene),d=new VertexData();d.positions=p.positions;d.normals=p.normals;d.uvs=p.uvs;d.colors=p.colors;d.indices=p.indices;d.applyToMesh(m);m.isPickable=false;m.receiveShadows=true;return m;}
/** Distance from the middle of the first coach to the middle of the locomotive, and between coaches. */
export const HEAD=22.5,PITCH=23.6;
type Train={root:TransformNode;interior:TransformNode;exterior:TransformNode;locomotiveExterior:TransformNode;cab:TransformNode;alignment:{group:TransformNode;offset:number}[]};
const RED='#b3261e',ZERO=-225;
/** Faces of the cab instruments. The speedometer and the screen follow the train; the rest are set dressing. */
function instruments(scene:Scene){
 const S=1024,C=S/4,t=new DynamicTexture('cab instruments',S,scene,true),c=t.getContext() as unknown as CanvasRenderingContext2D;t.anisotropicFilteringLevel=8;let shown=-1,note='';
 const dial=(cell:number,label:string,max:number,major:number,value:number,red?:number)=>{const x=(cell%4+.5)*C,y=(Math.floor(cell/4)+.5)*C,R=C*.47,at=(v:number)=>(ZERO+270*v/max)*Math.PI/180;
  c.fillStyle='#f1eee2';c.beginPath();c.arc(x,y,C*.5,0,7);c.fill();if(red!==undefined){c.strokeStyle=RED;c.lineWidth=9;c.beginPath();c.arc(x,y,R*.88,at(red),at(max));c.stroke();}
  c.strokeStyle='#16191b';c.fillStyle='#16191b';c.textAlign='center';c.textBaseline='middle';c.font=`700 ${max>99?22:26}px Arial,sans-serif`;
  for(let v=0;v<=max+1e-6;v+=major/5){const big=Math.abs(v/major-Math.round(v/major))<1e-3,a=at(v);c.lineWidth=big?5:2;c.beginPath();c.moveTo(x+Math.cos(a)*R*.95,y+Math.sin(a)*R*.95);c.lineTo(x+Math.cos(a)*R*(big?.78:.86),y+Math.sin(a)*R*(big?.78:.86));c.stroke();if(big)c.fillText(String(Math.round(v)),x+Math.cos(a)*R*.60,y+Math.sin(a)*R*.60);}
  c.font='700 19px Arial,sans-serif';c.fillText(label,x,y+R*.72);const a=at(Math.min(max,value));c.strokeStyle=RED;c.lineWidth=8;c.lineCap='round';c.beginPath();c.moveTo(x-Math.cos(a)*R*.18,y-Math.sin(a)*R*.18);c.lineTo(x+Math.cos(a)*R*.80,y+Math.sin(a)*R*.80);c.stroke();c.lineCap='butt';c.fillStyle='#16191b';c.beginPath();c.arc(x,y,13,0,7);c.fill();};
 c.fillStyle='#101315';c.fillRect(0,0,S,S);dial(1,'kg/cm²',10,2,5);dial(2,'kg/cm²',10,2,6);dial(3,'kg/cm²',10,2,8.4,9);dial(4,'kg/cm²',10,2,.2);dial(5,'kg/cm²',10,2,5);dial(6,'kV',30,5,25.4,27.5);dial(7,'kN',400,100,90,340);
 c.fillStyle='#f5f1e4';c.fillRect(C*2,C*3,C,C);c.fillStyle='#222';c.font='700 21px Arial,sans-serif';c.fillText(`${service.number} ${service.name}`.toUpperCase(),C*2.5,C*3+30,C-20);c.strokeStyle='#8a8a84';c.lineWidth=2;for(let i=0;i<9;i++){c.beginPath();c.moveTo(C*2+18,C*3+62+i*21);c.lineTo(C*3-18-(i*37)%60,C*3+62+i*21);c.stroke();}
 return {t,show(speed:number,next:string){const v=Math.round(speed);if(v===shown&&next===note)return;shown=v;note=next;dial(0,'km/h',160,20,v,140);
  c.fillStyle='#07130f';c.fillRect(0,C*3,C*2,C);c.fillStyle='#8ff0b4';c.textAlign='left';c.font='700 72px Arial,sans-serif';c.fillText(String(v),26,C*3+62);c.font='26px Arial,sans-serif';c.fillText('km/h',26+(v>99?140:v>9?98:56),C*3+76);c.fillStyle='#d8e7de';c.font='28px Arial,sans-serif';c.fillText(next,26,C*3+138,C*2-52);c.fillStyle='#5a7a6a';c.font='22px Arial,sans-serif';c.fillText('25 kV   VCB closed   Panto up',26,C*3+190,C*2-52);
  c.fillStyle='#8ff0b4';c.fillRect(26,C*3+220,(C*2-52)*Math.min(1,v/140),12);t.update();}};
}
export function fitModel(scene:Scene,air:Air,train:Train,parts:Part[],coaches:number){
 const letters=typeof document==='undefined'?undefined:lettering(scene),make=(name:string,kind:Parameters<typeof look>[3],color:string,spec=0,power=48)=>{const m=look(scene,air,'train '+name,kind,{color,spec});m.specularPower=power;return m;};
 const mats:Record<string,StandardMaterial>={livery:make('livery','paint','#d63a1a',.28,260),sand:make('sand','paint','#f0c46c',.28,260),grey:make('grey','paint','#a9aeb0',.22,200),slate:make('slate','paint','#565c61',.18,160),louvre:make('louvre','paint','#8c2114',.16,120),blue:make('blue','paint','#1f4680',.28,260),cream:make('cream','paint','#e9e2cd',.28,260),red:make('red','paint','#8e2a20',.2,120),roof:make('roof','paint','#8f979b',.10,40),rubber:make('rubber','solid','#1b1d1f',.04,24),under:make('underframe','solid','#3b3a39',.05,20),steel:make('steel','steel','#a3a6a8',.5,60),copper:make('copper','steel','#a5653d',.4,60),lamp:make('lamp','solid','#f4eedb'),tail:make('tail lamp','paint','#a01410',.4,120),amber:make('door lamp','paint','#d08a2a',.3,120),black:make('lamp housing','paint','#15181a',.4,200)};
 if(VANDE){for(const [m,c] of [['livery','#ee5a12'],['sand','#8f877a'],['blue','#2c3135'],['grey','#9a9fa1'],['roof','#454a4e']] as const)mats[m].diffuseColor=Color3.FromHexString(c).toLinearSpace();}
 if(ICF){mats.icf=make('icf blue','paint','#1b3a70',.24,200);mats.icfBand=make('icf light blue','paint','#6f9cc6',.24,200);}
 const unlit=make('unlit tail lamp','paint','#7a1512',.4,120);mats.decal=letters?look(scene,air,'train lettering','solid',{map:letters,alphaTest:true}):mats.cream;
 const plain=letters&&look(scene,air,'train dark lettering','solid',{map:lettering(scene,true),alphaTest:true});
 const pane=make('coach window','pane','#141b20',.8,500),cabPane=make('cab window','pane','#141b20',.8,500);
 // The saloon and cab have their own materials, because each is lit by its own lamps.
 const ROOMS=new Set(['saloon','seat','cab']),rooms:{m:StandardMaterial;cab:boolean}[]=[],lit:{m:StandardMaterial;cab:boolean}[]=[],made=new Map<string,StandardMaterial>(),desk=typeof document==='undefined'?undefined:instruments(scene);desk?.show(0,'');
 const skins:Record<string,[Parameters<typeof look>[3],string,number]>={panel:['solid','#d9d4c5',.08],trim:['solid','#6b7175',.16],cloth:['cloth',VANDE?'#a8502a':'#2c4f7c',0],cloth2:['cloth',VANDE?'#c8703f':'#47709f',0],cover:['solid','#d8d1bf',.02],floor:['solid','#5d5f61',.10],light:['solid','#fff6e2',0],black:['solid','#1c1e20',.12],chrome:['steel','#b9bcbe',.6],green:['solid','#2b6b46',.1],amber:['solid','#d08a2a',.1],bag:['cloth','#54382c',0],red:['solid','#a02c22',.12],glass:['pane','#20282c',.8],vestibule:['solid','#ffffff',.08],clear:['gloss','#9db5ba',.8]};
 function room(cab:boolean,name:string){const key=(cab?'cab ':'saloon ')+name;let m=made.get(key);if(m)return m;
  if(name==='decal'&&letters)m=look(scene,air,'train board','solid',{map:letters,alphaTest:true});else if(name==='dials'&&desk)m=look(scene,air,'train dials','solid',{map:desk.t});else{const [kind,color,spec]=skins[name]??skins.trim;m=look(scene,air,'train '+key,kind,{color,spec});}
  if(name==='clear')m.alpha=.06;if(name==='panel'||name==='cover')m.backFaceCulling=false;(name==='light'?lit:name==='clear'||name==='glass'?[]:rooms).push({m,cab});made.set(key,m);return m;}
 const skin=(p:Pick<Part,'vehicle'|'material'>)=>ICF&&p.vehicle==='coach'&&(p.material==='livery'||p.material==='grey'||p.material==='sand')?mats[p.material==='grey'?'icf':'icfBand']:mats[p.material];
 mats.prototype=make('prototype','solid','#ffffff',.15);mats.prototype.backFaceCulling=false;const sources=new Map<string,Mesh[]>();
 for(const p of parts){if(/^(emu|pass|person|rider|walk)/.test(p.vehicle))continue;const m=meshOf(scene,p);
  m.material=ROOMS.has(p.vehicle)?room(p.vehicle==='cab',p.material):p.material==='glass'?(p.vehicle==='coach'?pane:VANDE&&p.vehicle==='loco'&&p.side?pane:cabPane):p.material==='tail'&&p.vehicle==='loco'?unlit:p.material==='grey'&&p.vehicle==='loco'&&!VANDE?mats.slate:p.material==='decal'&&p.vehicle==='coach'&&plain?plain:skin(p);if(p.vehicle.startsWith('prototype-'))m.isVisible=false;const list=sources.get(p.vehicle)??[];list.push(m);sources.set(p.vehicle,list);}
 // A soft shade beneath each vehicle, where little daylight reaches.
 const S=32,px=new Uint8Array(S*S*4);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const u=1-Math.abs(x/(S-1)*2-1),v=1-Math.abs(y/(S-1)*2-1),e=(t:number)=>{const q=Math.min(1,t);return q*q*(3-2*q);};px[(y*S+x)*4+3]=Math.round(205*e(u*1.7)*e(v*14));}
 const soft=look(scene,air,'shade under train','solid',{color:'#000000'}),mask=RawTexture.CreateRGBATexture(px,S,S,scene,false,false,Texture.BILINEAR_SAMPLINGMODE);mask.hasAlpha=true;mask.wrapU=mask.wrapV=Texture.CLAMP_ADDRESSMODE;soft.opacityTexture=mask;soft.disableDepthWrite=true;
 const casters:AbstractMesh[]=[],solid=/livery|icf|grey|sand|blue|cream|roof|under|steel/;
 let shades:Mesh|undefined;
 function fit(vehicle:string,group:TransformNode,length:number,last=false,near=true){
  for(const old of group.getChildMeshes())old.dispose();
  for(const source of sources.get(vehicle)??[]){if(vehicle==='coach'&&source.name.endsWith('tail')){source.isVisible=false;if(!last)continue;} // red lamps mark the end of the train
   let m:AbstractMesh=source;if(vehicle==='coach'||vehicle.startsWith('prototype-')){source.isVisible=false;m=source.createInstance(source.name);}m.parent=group;m.isPickable=false;if(near&&solid.test(source.name))casters.push(m);}
  if(!shades){shades=MeshBuilder.CreateGround('shade under train',{width:4.4,height:1},scene);shades.material=soft;shades.isVisible=false;}
  const shade=shades.createInstance('shade under train');shade.parent=group;shade.position.y=-.08;shade.scaling.z=length;shade.isPickable=false;
 }
 const at=(group:TransformNode,offset:number)=>{const have=train.alignment.find(a=>a.group===group);if(have)have.offset=offset;else train.alignment.push({group,offset});};
 const pick=(name:string,fallback:string)=>sources.has('prototype-'+name)?'prototype-'+name:fallback;const experimental=!VANDE&&/Deccan/i.test(service.name);fit(experimental?pick('wap7','loco'):'loco',train.locomotiveExterior,20.4);at(train.locomotiveExterior,HEAD);at(train.cab,HEAD);fit('coach',train.exterior,PITCH,coaches===1);
 for(const a of [...train.alignment])if(a.group.name==='carriage'){a.group.dispose();train.alignment.splice(train.alignment.indexOf(a),1);}
 for(let k=1;k<coaches;k++){const g=new TransformNode('carriage',scene);g.parent=train.root;const kind=experimental?(k===coaches-1?'generator':k===Math.floor(coaches/2)?'dining':k===coaches-2?'vistadome':'chaircar'):ICF?'general':k===coaches-1?'generator':k===1||k===coaches-2?'general':k<Math.ceil(coaches*.4)?'ac3tier':'sleeper';fit(VANDE?'coach':pick(kind,'coach'),g,PITCH,k===coaches-1&&!VANDE,k<18);at(g,-k*PITCH);}
 // Coach-specific exterior detailing, sharing one mesh per class across the rake.
 // Illustrative formations until individual service formations are verified.
 if(!VANDE){
  const chair=/Deccan|Koyna/i.test(service.name);
  const detail=new Map<string,Mesh>();
  function coachDetail(kind:string){
   const existing=detail.get(kind);if(existing)return existing;
   const k=kit(),steel:RGB=[.42,.44,.45],dark:RGB=[.12,.13,.14],ivory:RGB=[.84,.81,.70];
   for(const s of [-1,1]){
    const x=s*1.65;
    for(let j=0;j<8;j++){
     const z=(j-3.5)*2.28;
     if(kind==='general'||kind==='sleeper'){
      for(let b=0;b<5;b++)k.box(x,2.12+b*.15,z,.045,.038,1.60,steel);
      k.box(x,2.45,z,.045,.84,.045,steel);
     }
     if(kind==='dining')k.box(x,2.15,z,.035,.12,1.58,ivory);
    }
    for(const z of [-9.72,9.72]){
     for(const d of [-.49,.49])k.box(x,1.98,z+d,.045,1.02,.045,steel);
     for(let step=0;step<3;step++)k.box(s*(1.36+step*.08),.84-step*.18,z,.34,.065,.66,dark);
    }
    for(const z of [-6.7,6.7])for(const d of [-.6,.6]){
     k.box(s*1.22,.63,z+d,.16,.30,.20,dark);
     for(let n=0;n<4;n++)k.box(s*1.31,.53+n*.065,z+d,.12,.028,.22,steel);
    }
    if(kind==='generator')for(let j=0;j<8;j++){
     const z=(j-3.5)*2.28;k.box(x,2.45,z,.055,1.0,1.80,dark);
     for(let b=0;b<9;b++)k.box(s*1.69,2.04+b*.10,z,.04,.045,1.70,steel);
    }
   }
   const m=k.mesh('coach details '+kind,scene);m.material=look(scene,air,'coach details '+kind,'solid',{color:'#ffffff',spec:.15});m.isVisible=false;detail.set(kind,m);return m;
  }
  for(let i=0;i<coaches;i++){
   const kind=ICF?'general':i===0?'ac':i===coaches-1?'generator':chair?(i===Math.floor(coaches/2)?'dining':'chair'):(i===1||i===coaches-2?'general':i<Math.ceil(coaches*.4)?'ac':'sleeper');
   const group=i===0?train.exterior:train.alignment.find(a=>a.offset===-i*PITCH)?.group;
   if(group&&(i===0||!sources.has('prototype-'+(experimental?(i===coaches-1?'generator':i===Math.floor(coaches/2)?'dining':i===coaches-2?'vistadome':'chaircar'):kind==='ac'?'ac3tier':kind)))){const m=coachDetail(kind).createInstance('coach detail '+kind);m.parent=group;m.isPickable=false;}
  }
 }
 if(!VANDE){ // the last vehicle carries a yellow cross and an LV board, so that staff can see the train is complete
  const k=kit(),yellow:RGB=[.93,.72,.08],z=-11.84;k.box(0,2.08,z,1.18,.075,.014,yellow,0,Math.atan2(2.1,1.38)).box(0,2.08,z-.008,1.18,.075,.014,yellow,0,-Math.atan2(2.1,1.38));
  k.box(.96,1.72,-11.66,.34,.30,.02,yellow).box(.96,1.72,-11.672,.30,.26,.012,[.05,.05,.05]);
  for(const [x,y,w,h,r] of [[1.035,1.72,.022,.16,0],[1.0,1.65,.085,.022,0],[.925,1.72,.022,.165,.27],[.885,1.72,.022,.165,-.27]] as const)k.box(x,y,-11.682,w,h,.01,yellow,0,r);
  const m=k.mesh('last vehicle marks',scene);m.material=look(scene,air,'last vehicle marks','solid',{color:'#ffffff',spec:.1});m.parent=coaches===1?train.exterior:train.alignment.find(a=>a.offset===-(coaches-1)*PITCH)!.group;
 }
 if(VANDE){ // a driving car at each end
  const g=new TransformNode('carriage',scene),turned=new TransformNode('last car',scene);g.parent=train.root;turned.parent=g;turned.rotation.y=Math.PI;at(g,-(coaches-1)*PITCH-HEAD);
  for(const s of sources.get('loco')??[]){const lamp=/(lamp|tail)$/.exec(s.name)?.[1],m:AbstractMesh=lamp?s.clone(s.name+' last',turned):s.createInstance(s.name+' last');if(lamp)m.material=lamp==='tail'?mats.tail:mats.grey;m.parent=turned;m.isPickable=false;if(coaches<18&&solid.test(s.name))casters.push(m);}
 }
 // Furnish the rooms. The curtain stays, moved to the edge of the new window.
 const furnished=sources.has('saloon')&&sources.has('seat')&&sources.has('cab');
 if(furnished){
  for(const old of train.interior.getChildMeshes()){if(old.name.startsWith('curtain'))old.position.z+=3.24;else old.dispose();}for(const old of train.cab.getChildMeshes())old.dispose();
  const put=(m:AbstractMesh,parent:TransformNode)=>{m.parent=parent;m.isPickable=false;if(/panel|trim|cloth|cover|floor|bag/.test(m.name))casters.push(m);};
  for(const m of sources.get('saloon')!)put(m,train.interior);for(const m of sources.get('cab')!)put(m,train.cab);
  for(const m of sources.get('seat')!){m.isVisible=false;for(let row=0;row<6;row++)for(const x of [-1,1]){const i=m.createInstance(m.name);put(i,train.interior);i.position.set(x,.94,2.42+row*.98);}}
 }
 // At a station the doors on the platform side stand open: a dark vestibule with its lamp on.
 const K=kit(),X=VANDE?-1.662:-1.648,gape=VANDE?9.9:9.72;for(const e of [-1,1]){const z=e*gape;K.box(X,1.985,z,.012,2.0,.88,[.05,.05,.055]).box(X-.004,2.10,z+e*.06,.012,1.62,.56,[.20,.19,.17]).box(X-.006,2.42,z+e*.06,.012,.62,.34,[.07,.08,.09]).box(X-.006,1.02,z,.02,.06,.88,[.62,.50,.12]).box(X-.006,2.92,z,.012,.05,.50,[.95,.92,.82]);}
 const open=K.mesh('open doors',scene),vestibule=look(scene,air,'open doors','solid',{color:'#ffffff',spec:.05});open.material=vestibule;open.isVisible=false;const openings:AbstractMesh[]=[];
 for(const {group,offset} of train.alignment)if(group===train.exterior||group.name==='carriage'&&Math.abs(offset/PITCH-Math.round(offset/PITCH))<1e-6){const i=open.createInstance('open doors');i.parent=group;i.isPickable=false;i.setEnabled(false);openings.push(i);}
 let gaping=false,through:ReturnType<typeof createThrough>|undefined;
 return {casters,letters,furnished,/** Opens or closes the doors on the platform side. */doors(on:boolean){if(on!==gaping){gaping=on;for(const o of openings)o.setEnabled(on);}},/** The first coach with its doors open, for the FPV drone. Made when first needed. A Vande Bharat has automatic doors, locked while it runs, so there is no way in. */through(){if(!furnished||VANDE)return undefined;if(!through){through=createThrough(scene,{parts,interior:train.interior,exterior:train.exterior,door:9.72,mesh:p=>meshOf(scene,p),room:n=>room(false,n),outer:m=>m==='glass'?pane:m==='decal'&&plain?plain:skin({vehicle:'coach',material:m})});casters.push(...through.casters);for(const g of through.groups)at(g,0);}return through;},/** Speed and next stop on the driver's desk. */desk(speed:number,next:string){desk?.show(speed,next);},/** Lit windows after dark: warm in the coaches, dim in the cab. */light(dusk:number){vestibule.emissiveColor=new Color3(1,.82,.57).scale(.05+.22*dusk);for(const {m,cab} of rooms){const g=(cab?.10-.075*dusk:.12+.05*dusk)*(m.name.endsWith('dials')?5:1),w=[1,1-.18*dusk,.95-.38*dusk],d=m.diffuseTexture?Color3.White():m.diffuseColor;m.emissiveColor=new Color3(d.r*w[0],d.g*w[1],d.b*w[2]).scale(g);}for(const {m,cab} of lit)m.emissiveColor=new Color3(1,.93,.80).scale(cab?.7-.5*dusk:1.1);pane.emissiveColor=new Color3(1,.62,.27).scale(dusk*.62);cabPane.emissiveColor=new Color3(1,.62,.3).scale(dusk*.018);mats.lamp.emissiveColor=new Color3(1,.92,.74).scale(.25+2.4*dusk);mats.tail.emissiveColor=new Color3(1.6,.05,.03).scale(dusk);}};
}
