import {Color3,DynamicTexture,Mesh,MeshBuilder,RawTexture,Texture,TransformNode,VertexData,type AbstractMesh,type Scene,type StandardMaterial} from '@babylonjs/core';
import {look,type Air} from '../world/look';
// The detailed locomotive and coach, modelled by scripts/models/build_train.py.
export type Part={vehicle:string;material:string;positions:Float32Array;normals:Float32Array;uvs:Float32Array;colors:Float32Array;indices:Uint32Array};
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
  const positions=flip(p.attributes.POSITION),normals=flip(p.attributes.NORMAL),n=positions.length/3,uvs=new Float32Array(n*2),colors=new Float32Array(n*4).fill(1);
  if(p.attributes.TEXCOORD_0!==undefined){const u=read(p.attributes.TEXCOORD_0).data;for(let k=0;k<n;k++){uvs[k*2]=u[k*2];uvs[k*2+1]=1-u[k*2+1];}}
  if(p.attributes.COLOR_0!==undefined){const {a,data}=read(p.attributes.COLOR_0),w=WIDTH[a.type],max=a.componentType===5126?1:a.componentType===5123?65535:255;for(let k=0;k<n;k++)for(let c=0;c<3;c++)colors[k*4+c]=(data[k*w+c]/max)**(1/2.2);}
  return {vehicle:m.name,material:g.materials[p.material].name,positions,normals,uvs,colors,indices:Uint32Array.from(read(p.indices).data)};
 }));
}
export async function loadModel():Promise<Part[]|undefined>{
 try{const r=await fetch('/models/train.glb.gz');if(!r.ok)return undefined;const b=await r.arrayBuffer(),m=new Uint8Array(b);
  // Some servers unpack .gz files on the way.
  return readModel(m[0]===0x1f&&m[1]===0x8b?await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():b);
 }catch{return undefined;}
}
function lettering(scene:Scene){
 const t=new DynamicTexture('train lettering',{width:2048,height:512},scene,true),c=t.getContext() as unknown as CanvasRenderingContext2D,font=(px:number)=>{c.font=`700 ${px}px "Noto Sans Devanagari","Mukta","Kohinoor Devanagari","Nirmala UI",Arial,sans-serif`;};
 c.clearRect(0,0,2048,512);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#f3ead0';
 font(112);c.fillText('डेक्कन क्वीन  DECCAN QUEEN',768,70,1500);font(76);c.fillText('पुणे – मुंबई   PUNE – MUMBAI',512,194,980);font(96);c.fillText('12124',1280,196,480);c.fillText('WAP-7',256,324,480);
 c.beginPath();c.arc(1792,256,253,0,7);c.fillStyle='#f3ead0';c.fill();c.beginPath();c.arc(1792,256,228,0,7);c.lineWidth=16;c.strokeStyle='#12356f';c.stroke();c.fillStyle='#12356f';font(104);c.fillText('डेक्कन क्वीन',1792,168,360);font(98);c.fillText('DECCAN',1792,282,390);c.fillText('QUEEN',1792,380,300);
 t.update();t.anisotropicFilteringLevel=8;return t;
}
/** Distance from the middle of the first coach to the middle of the locomotive, and between coaches. */
export const HEAD=22.5,PITCH=23.6;
type Train={root:TransformNode;exterior:TransformNode;locomotiveExterior:TransformNode;cab:TransformNode;alignment:{group:TransformNode;offset:number}[]};
export function fitModel(scene:Scene,air:Air,train:Train,parts:Part[],coaches:number){
 const letters=typeof document==='undefined'?undefined:lettering(scene),make=(name:string,kind:Parameters<typeof look>[3],color:string,spec=0,power=48)=>{const m=look(scene,air,'train '+name,kind,{color,spec});m.specularPower=power;return m;};
 const mats:Record<string,StandardMaterial>={blue:make('blue','paint','#1f4680',.28,260),cream:make('cream','paint','#e9e2cd',.28,260),red:make('red','paint','#8e2a20',.2,120),roof:make('roof','paint','#8f979b',.10,40),rubber:make('rubber','solid','#1b1d1f',.04,24),under:make('underframe','solid','#3b3a39',.05,20),steel:make('steel','steel','#a3a6a8',.5,60),copper:make('copper','steel','#a5653d',.4,60),lamp:make('lamp','solid','#f4eedb'),tail:make('tail lamp','paint','#a01410',.4,120)};
 const unlit=make('unlit tail lamp','paint','#7a1512',.4,120);mats.decal=letters?look(scene,air,'train lettering','solid',{map:letters,alphaTest:true}):mats.cream;
 const pane=make('coach window','pane','#141b20',.8,500),cabPane=make('cab window','pane','#141b20',.8,500);
 const sources=new Map<string,Mesh[]>();
 for(const p of parts){const m=new Mesh(`train ${p.vehicle} ${p.material}`,scene),d=new VertexData();d.positions=p.positions;d.normals=p.normals;d.uvs=p.uvs;d.colors=p.colors;d.indices=p.indices;d.applyToMesh(m);
  m.material=p.material==='glass'?(p.vehicle==='coach'?pane:cabPane):p.material==='tail'&&p.vehicle==='loco'?unlit:mats[p.material];m.isPickable=false;m.receiveShadows=true;const list=sources.get(p.vehicle)??[];list.push(m);sources.set(p.vehicle,list);}
 // A soft shade beneath each vehicle, where little daylight reaches.
 const S=32,px=new Uint8Array(S*S*4);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const u=1-Math.abs(x/(S-1)*2-1),v=1-Math.abs(y/(S-1)*2-1),e=(t:number)=>{const q=Math.min(1,t);return q*q*(3-2*q);};px[(y*S+x)*4+3]=Math.round(205*e(u*1.7)*e(v*14));}
 const soft=look(scene,air,'shade under train','solid',{color:'#000000'}),mask=RawTexture.CreateRGBATexture(px,S,S,scene,false,false,Texture.BILINEAR_SAMPLINGMODE);mask.hasAlpha=true;mask.wrapU=mask.wrapV=Texture.CLAMP_ADDRESSMODE;soft.opacityTexture=mask;soft.disableDepthWrite=true;
 const casters:AbstractMesh[]=[],solid=/blue|cream|roof|under|steel/;
 function fit(vehicle:string,group:TransformNode,length:number,last=false){
  for(const old of group.getChildMeshes())old.dispose();
  for(const source of sources.get(vehicle)??[]){if(vehicle==='coach'&&source.name.endsWith('tail')){source.isVisible=false;if(!last)continue;} // red lamps mark the end of the train
   let m:AbstractMesh=source;if(vehicle==='coach'){source.isVisible=false;m=source.createInstance(source.name);}m.parent=group;m.isPickable=false;if(solid.test(source.name))casters.push(m);}
  const shade=MeshBuilder.CreateGround('shade under train',{width:4.4,height:length},scene);shade.parent=group;shade.position.y=-.08;shade.material=soft;shade.isPickable=false;
 }
 const at=(group:TransformNode,offset:number)=>{const have=train.alignment.find(a=>a.group===group);if(have)have.offset=offset;else train.alignment.push({group,offset});};
 fit('loco',train.locomotiveExterior,20.4);at(train.locomotiveExterior,HEAD);at(train.cab,HEAD);fit('coach',train.exterior,PITCH,coaches===1);
 for(const a of [...train.alignment])if(a.group.name==='carriage'){a.group.dispose();train.alignment.splice(train.alignment.indexOf(a),1);}
 for(let k=1;k<coaches;k++){const g=new TransformNode('carriage',scene);g.parent=train.root;fit('coach',g,PITCH,k===coaches-1);at(g,-k*PITCH);}
 return {casters,/** Lit windows after dark: warm in the coaches, dim in the cab. */light(dusk:number){pane.emissiveColor=new Color3(1,.62,.27).scale(dusk*.62);cabPane.emissiveColor=new Color3(1,.62,.3).scale(dusk*.3);mats.lamp.emissiveColor=new Color3(1,.92,.74).scale(.25+2.4*dusk);mats.tail.emissiveColor=new Color3(1.6,.05,.03).scale(dusk);}};
}
