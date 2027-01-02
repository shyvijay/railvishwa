import {createSound,type Scene,type SoundState,type Tape} from '../sound';
import {BLEND,FPS,LEAD,RATE,blend,piece} from './plan';
// Only recordings in the public domain go into a film. The coach and wheel recordings are CC BY-SA, which would pass on to the film:
// the tunnel recording, also made aboard, stands in for the first, and the wheels are made from tones.
export const FILM_TAPES:Tape[]=['run-outside','run-tunnel','horn-engine','horn-long','horn-emu'];
export async function createSoundtrack(emu:boolean){
 const open=new OfflineAudioContext(1,1,RATE),tapes:Partial<Record<Tape,AudioBuffer>>={};
 await Promise.all(FILM_TAPES.filter(n=>!n.startsWith('horn')||emu===(n==='horn-emu')).map(async n=>{const r=await fetch(`/sounds/${n}.mp3`);if(!r.ok)throw new Error('The sound recordings could not be loaded.');tapes[n]=await open.decodeAudioData(await r.arrayBuffer());}));
 const steps:Scene[]=[],at=RATE/FPS;let dropped=0,k=0,state:SoundState|undefined,tail=new Float32Array(0);
 async function make(total?:number){
  const p=piece(k,total),ctx=new OfflineAudioContext(1,(p.to-p.from)*at,RATE);let now=0;const s=createSound(emu,{ctx,tapes,now:()=>now,state});s.start();
  const save=p.next-LEAD;let saved:SoundState|undefined;
  for(let i=p.from;i<p.to;i++){now=(i-p.from)/FPS;if(i===save)saved=s.state();s.update(1/FPS,steps[i-dropped]);}
  const raw=(await ctx.startRendering()).getChannelData(0),skip=(p.start-p.from)*at,n=(p.next-p.start)*at,out=new AudioBuffer({length:n,sampleRate:RATE,numberOfChannels:1}),d=out.getChannelData(0);
  d.set(raw.subarray(skip,skip+n));blend(d,tail);tail=raw.slice(skip+n);
  if(p.last)for(let i=0,f=Math.min(n,RATE);i<f;i++)d[n-1-i]*=i/f;
  state=saved;k++;const keep=piece(k).from;steps.splice(0,Math.max(0,keep-dropped));dropped=Math.max(dropped,keep);return out;
 }
 return {/** Adds one frame. */push(s:Scene){steps.push(s);},/** The next stretch of sound, once enough frames are in. */async next(){return dropped+steps.length>=piece(k).to+BLEND?make():null;},
  /** What is left at the end. */async *finish(){const total=dropped+steps.length;while(piece(k).start<total)yield await make(total);}};
}
