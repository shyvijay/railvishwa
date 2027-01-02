'use client';
import {useEffect,useRef,useState} from 'react';
import {train} from '../engine/railway/active';
import {START,END,clockText,stops} from '../engine/status/timetable';
import {RATES} from '../engine/status/clock';
import {SHAPES,partFrom,filmBytes,filmSeconds,lengthText,sizeText} from '../engine/film/plan';
import type {Film} from '../engine/film/film';
import type {Sun} from '../engine/status/daylight';
import type {Quality,Side,View} from '../engine/scene';
type Mode=View|'telephoto'|'left';
const MODES:{id:Mode;label:string;about:string}[]=[{id:'passenger',label:'Right window',about:'From a seat, facing forwards'},{id:'left',label:'Left window',about:'From a seat, facing forwards'},{id:'locomotive',label:'Cab',about:'From the front'},{id:'aerial',label:'Overhead',about:'Beside the engine'},{id:'telephoto',label:'Telephoto',about:'The whole train, from afar'},{id:'drone',label:'FPV',about:'A drone, in and around the train'}];
/** Asks what the film should show, makes it, and offers the file. The page's own 3D view rests meanwhile (`onBusy`). */
export default function Export({at,view,side,telephoto,fog,platform,quality,light,lightName,onBusy,onClose}:{/** The time shown on the page. */at:number;view:View;side:Side;telephoto:boolean;fog:boolean;platform:boolean;quality:Quality;light(time:number,km:number):Sun;lightName:string;onBusy(busy:boolean):void;onClose():void}){
 const dialog=useRef<HTMLDialogElement>(null),canvas=useRef<HTMLCanvasElement>(null),wish=useRef<'go'|'save'|'cancel'>('go');
 const [mode,setMode]=useState<Mode>(view==='aerial'&&telephoto?'telephoto':view==='passenger'&&side==='left'?'left':view),[speed,setSpeed]=useState(1),[start,setStart]=useState('now'),[long,setLong]=useState('60'),[own,setOwn]=useState('3'),[shape,setShape]=useState<typeof SHAPES[number]['id']>('wide'),[words,setWords]=useState(true),[stops_,setStops]=useState(platform);
 const [stage,setStage]=useState<'ask'|'making'|'done'>('ask'),[gone,setGone]=useState<{done:number;left:number|null}>({done:0,left:null}),[ending,setEnding]=useState(false),[error,setError]=useState(''),[film,setFilm]=useState<(Film&{url:string})|null>(null);
 const size=SHAPES.find(s=>s.id===shape)!,here=useRef(Math.max(START,Math.min(END-60,at))).current,minutes=Number(own),given=long==='own'?minutes>0?Math.min(600,Math.max(.1,minutes))*60:60:long==='end'?null:Number(long);
 const part=partFrom(start==='now'?here:Number(start),given,speed),seconds=filmSeconds(part,speed),cut=given!==null&&seconds<given-1;
 useEffect(()=>{dialog.current?.showModal();return()=>{wish.current='cancel';};},[]);
 useEffect(()=>{if(!film)return;return()=>{URL.revokeObjectURL(film.url);void import('../engine/film/film').then(f=>f.clearFilm());};},[film]);
 useEffect(()=>{if(stage!=='making')return;const warn=(e:BeforeUnloadEvent)=>e.preventDefault();addEventListener('beforeunload',warn);return()=>removeEventListener('beforeunload',warn);},[stage]);
 async function make(){
  wish.current='go';setError('');setEnding(false);setGone({done:0,left:null});setStage('making');onBusy(true);let awake:WakeLockSentinel|undefined;
  try{
   awake=await navigator.wakeLock?.request('screen').catch(()=>undefined);await new Promise(r=>setTimeout(r,80)); // lets the page's own view go first
   const {makeFilm}=await import('../engine/film/film'),made=await makeFilm({view:mode==='telephoto'?'aerial':mode==='left'?'passenger':mode,side:mode==='left'?'left':'right',telephoto:mode==='telephoto',fog,platform:stops_,light,part,speed,shape:size,quality,words,canvas:canvas.current!,progress:(done,left)=>setGone({done,left}),wish:()=>wish.current});
   if(made){setFilm({...made,url:URL.createObjectURL(made.file)});setStage('done');}else setStage('ask');
  }catch(e){setError(e instanceof Error&&e.message?e.message:'The video could not be made.');setStage('ask');}
  finally{void awake?.release().catch(()=>{});onBusy(false);}
 }
 const close=()=>{if(stage!=='making')onClose();};
 return <dialog ref={dialog} className="export" aria-labelledby="export-title" onCancel={e=>{e.preventDefault();close();}}>
  <h2 id="export-title">{stage==='ask'?'Export video':stage==='making'?'Making your video':'Your video is ready'}</h2>
  {stage==='ask'&&<form onSubmit={e=>{e.preventDefault();void make();}}>
   <p>{train.number} {train.name}, {train.from} to {train.to}, with sound.</p>
   <fieldset className="part"><legend>Which part?</legend>
    <label className="row">Start <select value={start} onChange={e=>setStart(e.target.value)}><option value="now">Where the page is, {clockText(here)}</option>{stops.slice(0,-1).map(s=><option key={s.name} value={s.depart!}>{s.name}, {clockText(s.depart!)}</option>)}</select></label>
    <label className="row">Video length <select value={long} onChange={e=>setLong(e.target.value)}>{[15,30,60,120,300,600].map(n=><option key={n} value={n}>{n<60?`${n} s`:`${n/60} min`}</option>)}<option value="own">Your own length</option><option value="end">Up to {train.to}</option></select></label>
    {long==='own'&&<label className="row">Minutes <input type="number" min=".1" max="600" step="any" required value={own} onChange={e=>setOwn(e.target.value)}/></label>}
    <p className="fine" role="status">Shows {clockText(part.from)} to {clockText(part.to)} of the timetable. The video is {lengthText(seconds)} long{cut?', because the journey ends there':''}.</p></fieldset>
   <fieldset><legend>Which view?</legend><div className="modes">{MODES.map(m=><label key={m.id}><input type="radio" name="mode" value={m.id} checked={mode===m.id} onChange={()=>setMode(m.id)}/><span>{m.label}<small>{m.about}</small></span></label>)}</div></fieldset>
   <label className="row">Speed <select value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{RATES.map(r=><option key={r} value={r}>{r===1?'1×, true speed':`${r}×`}</option>)}</select></label>
   <label className="row">Picture <select value={shape} onChange={e=>setShape(e.target.value as typeof shape)}>{SHAPES.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
   <label className="tick"><input type="checkbox" checked={stops_} onChange={e=>setStops(e.target.checked)}/> Show each stop from the platform</label>
   <label className="tick"><input type="checkbox" checked={words} onChange={e=>setWords(e.target.checked)}/> Show station names, time and speed</label>
   <p className="fine">About {sizeText(filmBytes(seconds,size))}. Light: {lightName}{fog?', with fog':''}. Graphics: {quality==='high'?'Cinematic':'Balanced'}. Change these on the page first if you like. The video is made on your device and is not uploaded. Keep this page open until it is done: it can take longer than the video itself.</p>
   {error&&<p className="problem" role="alert">{error}</p>}
   <div className="actions"><button type="button" onClick={close}>Close</button><button className="main">Make video</button></div>
  </form>}
  <canvas ref={canvas} hidden={stage!=='making'} aria-label="The frame being made"/>
  {stage==='making'&&<><progress value={gone.done} max={1} aria-label="Progress"/><p>{ending?'Finishing the file…':gone.done===0?'Getting ready…':`${Math.floor(gone.done*100)}% done${gone.left===null?'':`, about ${lengthText(gone.left)} left`}`}</p>
   <div className="actions"><button onClick={()=>{wish.current='cancel';}}>Cancel</button><button disabled={gone.done===0||ending} onClick={()=>{wish.current='save';setEnding(true);}}>Stop here and keep it</button></div></>}
  {stage==='done'&&film&&<><video src={film.url} controls playsInline/><p>{lengthText(film.seconds)}, {sizeText(film.file.size)}. Save it before you close this window.</p><div className="actions"><button onClick={close}>Close</button><a className="main" href={film.url} download={film.name}>Save video</a></div></>}
 </dialog>;
}
