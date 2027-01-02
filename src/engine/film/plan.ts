import {BASE_RATE} from '../status/clock';
export const FPS=30,RATE=48000;
/** Seconds the film stays on after the arrival. */
export const HOLD=3;
export const SHAPES=[{id:'wide',label:'Wide, 1280 × 720',width:1280,height:720,bitrate:6e6},{id:'full',label:'Wide, 1920 × 1080 (slower)',width:1920,height:1080,bitrate:11e6},{id:'tall',label:'Tall, 720 × 1280 (phone)',width:720,height:1280,bitrate:6e6}] as const;
export type Shape=typeof SHAPES[number];
/** Length of a film of a run of `run` timetable seconds, at a replay speed as the buttons name it. */
export const filmSeconds=(run:number,speed:number)=>run/(speed*BASE_RATE)+HOLD;
export const filmBytes=(seconds:number,s:Shape)=>seconds*(s.bitrate+128e3)/8;
export function lengthText(seconds:number){const s=Math.round(seconds),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?`${h} h ${m} min`:m>=10?`${Math.round(s/60)} min`:m?`${m} min ${s%60} s`:`${s} s`;}
export const sizeText=(bytes:number)=>bytes>=1e9?`${(bytes/1e9).toFixed(1)} GB`:`${Math.max(1,Math.round(bytes/1e6))} MB`;
// The sound is made in pieces, so that a long film does not need it all in memory. Each piece starts LEAD early, unheard, to let horns and
// loops of the piece before run on, and the two are blended over BLEND. All in frames.
export const PIECE=30*FPS,LEAD=8*FPS,BLEND=FPS/2;
/** What to compute for piece k of a film of `total` frames (or of one still being made): computed from..to, heard start..next. */
export function piece(k:number,total=Infinity){const start=k*PIECE,next=Math.min(total,start+PIECE),last=next>=total;return {start,next,last,from:Math.max(0,start-LEAD),to:last?total:Math.min(total,next+BLEND)};}
/** Lays the end of the piece before over the beginning of this one. */
export function blend(into:Float32Array,tail:Float32Array){for(let i=0;i<tail.length&&i<into.length;i++){const t=(i+.5)/tail.length;into[i]=into[i]*Math.sqrt(t)+tail[i]*Math.sqrt(1-t);}}
