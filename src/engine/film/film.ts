import {AudioBufferSource,BufferTarget,CanvasSource,Mp4OutputFormat,Output,StreamTarget,WebMOutputFormat,getFirstEncodableAudioCodec,getFirstEncodableVideoCodec,type AudioCodec,type VideoCodec} from 'mediabunny';
import {createSimulation,type Quality,type Side,type View} from '../scene';
import {chosen,inCity,train} from '../railway/active';
import {landscape,route} from '../railway/route';
import {statusAt} from '../status/status';
import {START,END,clockText} from '../status/timetable';
import type {Sun} from '../status/daylight';
import {ticker} from '../ticker';
import {notice,spokenBetween} from '../status/voices';
import {callNow} from '../status/call';
import {caption} from './caption';
import {createSoundtrack} from './soundtrack';
import {FPS,filmBytes,filmSeconds,type Part,type Shape} from './plan';
// Makes a video file of the whole run on the viewer's own device. Every frame is drawn in turn, however long it takes, so the film is even on a slow one too.
export type FilmOrder={view:View;/** Which side the window view looks out of. */side:Side;telephoto:boolean;fog:boolean;/** Shows the stops from the platform. */platform:boolean;light(time:number,km:number):Sun;/** What to show. */part:Part;speed:number;shape:Shape;quality:Quality;words:boolean;/** Shows each frame. */canvas:HTMLCanvasElement;progress(done:number,left:number|null):void;/** 'save' ends the film early, 'cancel' drops it. */wish():'go'|'save'|'cancel'};
export type Film={file:Blob;name:string;seconds:number};
const TEMP='railvishwa-film';
const folder=async()=>{try{return await navigator.storage?.getDirectory?.();}catch{return undefined;}};
/** Frees the disk space of the last film. */
export async function clearFilm(){try{await (await folder())?.removeEntry(TEMP);}catch{/* there was none */}}
async function store(bytes:number){
 await clearFilm();const dir=await folder();
 try{const h=await dir?.getFileHandle(TEMP,{create:true}),w=await h?.createWritable();if(h&&w){const {quota=Infinity,usage=0}=await navigator.storage.estimate();if(quota-usage<bytes*1.1){await w.abort();await clearFilm();throw new RangeError('There is not enough free space on this device. Choose a shorter part.');}return {w,h};}}catch(e){if(e instanceof RangeError)throw e;}
 if(bytes>1.2e9)throw new RangeError('This film is too long for this browser. Choose a shorter part.');return null;
}
export async function makeFilm(o:FilmOrder):Promise<Film|null>{
 const {width,height,bitrate}=o.shape,{from,to}=o.part,total=Math.ceil(filmSeconds(o.part,o.speed)*FPS),none='This browser cannot make video files. Try the latest Chrome, Edge or Safari.';
 if(typeof VideoEncoder==='undefined'||typeof AudioEncoder==='undefined')throw new Error(none);
 const pick=(list:VideoCodec[])=>getFirstEncodableVideoCodec(list,{width,height,bitrate}),sounds=(list:AudioCodec[])=>getFirstEncodableAudioCodec(list,{numberOfChannels:1,sampleRate:48000,bitrate:128e3});
 const avc=await pick(['avc']),codec=avc??await pick(['vp9','vp8','av1']),voice=await sounds(avc?['aac','opus']:['opus']);if(!codec||!voice)throw new Error(none);
 const disk=await store(filmBytes(total/FPS,o.shape)),target=disk?new StreamTarget(disk.w,{chunked:true}):new BufferTarget(),output=new Output({format:avc?new Mp4OutputFormat({fastStart:false}):new WebMOutputFormat(),target});
 o.canvas.width=width;o.canvas.height=height;const g=o.canvas.getContext('2d',{alpha:false})!,picture=new CanvasSource(o.canvas,{codec,bitrate,keyFrameInterval:2}),audio=new AudioBufferSource({codec:voice,bitrate:128e3});
 output.addVideoTrack(picture,{frameRate:FPS});output.addAudioTrack(audio);
 let sim:Awaited<ReturnType<typeof createSimulation>>|undefined,lost=false,made=false;const {port1,port2}=new MessageChannel(),breathe=()=>new Promise<void>(r=>{port1.onmessage=()=>r();port2.postMessage(0);}); // not slowed in a background tab, as timers are
 try{
  ticker.set(0);const track=await createSoundtrack(chosen?.info.rake==='vande',from>START&&statusAt(from).speed>1,spokenBetween(from,to));
  const s=sim=await createSimulation(document.createElement('canvas'),o.quality,{width,height});s.engine.onContextLostObservable.add(()=>{lost=true;});
  s.setTelephoto(o.telephoto);s.setSide(o.side);s.setView(o.view);s.setFog(o.fog);s.setPlatform(o.platform);
  let elapsed=0,sun=o.light(from,statusAt(from).km);const draw=(time:number)=>{const shown=Math.min(time,END),st=statusAt(shown);s.update(st.km,elapsed,sun,st.speed,st.next?`Next ${st.next.name}`:'Arrived',time,callNow(st,time,o.speed));s.engine.beginFrame();s.scene.render();s.engine.endFrame();return st;};
  // The place, its textures and its shaders are complete before the first frame.
  for(let i=0,end=performance.now()+2e4;i<6||performance.now()<end&&s.scene.textures.some(t=>!t.isReadyOrNotBlocking());i++){draw(from);await (i<6?breathe():new Promise(r=>setTimeout(r,50)));}s.setView(o.view);
  await output.start();const began=performance.now();let frame=0;
  for(;frame<total;frame++){
   if(lost)throw new Error('The graphics stopped, perhaps for lack of memory. Close other tabs or choose Balanced graphics and try again.');
   const wish=o.wish();if(wish==='cancel')return null;if(wish==='save'&&frame>FPS)break;
   ticker.set((frame+1)*1000/FPS);const time=from+frame/FPS*o.speed;if(frame%FPS===0)sun=o.light(Math.min(time,END),statusAt(Math.min(time,END)).km);
   const st=draw(time);if(st.speed>0)elapsed+=1/FPS;g.drawImage(s.engine.getRenderingCanvas()!,0,0,width,height);caption(g,width,height,st,Math.min(time,END),o.words,o.fog);
   await picture.add(frame/FPS,1/FPS);
   track.push({speed:st.speed,view:s.heard(),moving:true,passing:s.passing(),...s.around(st.km),stopped:st.speed<.5,station:Math.max(0,1-Math.min(...route.points.map(p=>Math.abs(p.km-st.km)))/.35),urban:chosen?inCity(st.km):landscape(st.km)==='Urban corridor',night:sun.elevation<-3,notice:notice(st,Math.min(time,END))});
   const sound=await track.next();if(sound)await audio.add(sound);
   if(frame%10===0){const spent=(performance.now()-began)/1000;o.progress(frame/total,spent>6?spent/(frame+1)*(total-frame):null);}
   await breathe();
  }
  picture.close();for await(const sound of track.finish())await audio.add(sound);audio.close();await output.finalize();
  const type=avc?'video/mp4':'video/webm',file=disk?await disk.h.getFile():new Blob([(target as BufferTarget).buffer!]);made=true;
  return {file:file.slice(0,file.size,type),seconds:frame/FPS,name:`railvishwa-${train.number}-${o.view==='passenger'?`window-${o.side}`:o.view==='locomotive'?'cab':o.view==='drone'?'fpv':o.telephoto?'telephoto':'overhead'}${from>START||to<END?`-${clockText(from)}-${clockText(to)}`.replaceAll(':',''):''}.${avc?'mp4':'webm'}`};
 }finally{
  ticker.set(null);port1.close();sim?.dispose();if(!made){await output.cancel().catch(()=>{});await clearFilm();}
 }
}
