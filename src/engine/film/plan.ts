import {BASE_RATE} from '../status/clock';
import {START,END} from '../status/timetable';
export const FPS=30,RATE=48000;
/** Seconds the film stays on after the arrival. */
export const HOLD=12;
export const SHAPES=[{id:'wide',label:'Wide, 1280 × 720',width:1280,height:720,bitrate:6e6},{id:'full',label:'Wide, 1920 × 1080 (slower)',width:1920,height:1080,bitrate:11e6},{id:'tall',label:'Tall, 720 × 1280 (phone)',width:720,height:1280,bitrate:6e6}] as const;
export type Shape=typeof SHAPES[number];
/** The stretch of the journey a film shows, in timetable seconds. */
export type Part={from:number;to:number};
/** Length of a film of a stretch, at a replay speed as the buttons name it. It stays on a little after an arrival at the last station. */
export const filmSeconds=({from,to}:Part,speed:number)=>(to-from)/(speed*BASE_RATE)+(to>=END?HOLD:0);
/** The stretch that starts at `from` and fills a film of `length` seconds, or runs to the end of the journey without one. */
export function partFrom(from:number,length:number|null,speed:number):Part{const a=Math.max(START,Math.min(END-60,from));return {from:a,to:length===null?END:Math.min(END,a+length*speed*BASE_RATE)};}
export const filmBytes=(seconds:number,s:Shape)=>seconds*(s.bitrate+128e3)/8;
export function lengthText(seconds:number){const s=Math.round(seconds),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?`${h} h ${m} min`:m>=10?`${Math.round(s/60)} min`:m?s%60?`${m} min ${s%60} s`:`${m} min`:`${s} s`;}
export const sizeText=(bytes:number)=>bytes>=1e9?`${(bytes/1e9).toFixed(1)} GB`:`${Math.max(1,Math.round(bytes/1e6))} MB`;
// The sound is made in pieces, so that a long film does not need it all in memory. Each piece starts LEAD early, unheard, to let horns and
// loops of the piece before run on, and the two are blended over BLEND. All in frames.
export const PIECE=30*FPS,LEAD=8*FPS,BLEND=FPS/2;
/** What to compute for piece k of a film of `total` frames (or of one still being made): computed from..to, heard start..next. */
export function piece(k:number,total=Infinity){const start=k*PIECE,next=Math.min(total,start+PIECE),last=next>=total;return {start,next,last,from:Math.max(0,start-LEAD),to:last?total:Math.min(total,next+BLEND)};}
/** Lays the end of the piece before over the beginning of this one. */
export function blend(into:Float32Array,tail:Float32Array){for(let i=0;i<tail.length&&i<into.length;i++){const t=(i+.5)/tail.length;into[i]=into[i]*Math.sqrt(t)+tail[i]*Math.sqrt(1-t);}}
