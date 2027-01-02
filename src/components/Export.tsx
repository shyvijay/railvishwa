'use client';
import {useEffect,useRef,useState} from 'react';
import {train} from '../engine/railway/active';
import {START,END} from '../engine/status/timetable';
import {RATES} from '../engine/status/clock';
import {SHAPES,filmBytes,filmSeconds,lengthText,sizeText} from '../engine/film/plan';
import type {Film} from '../engine/film/film';
import type {Sun} from '../engine/status/daylight';
import type {Quality,View} from '../engine/scene';
type Mode=View|'telephoto';
const MODES:{id:Mode;label:string;about:string}[]=[{id:'passenger',label:'Window',about:'From a seat'},{id:'locomotive',label:'Cab',about:'From the front'},{id:'aerial',label:'Overhead',about:'Beside the engine'},{id:'telephoto',label:'Telephoto',about:'The whole train, from afar'},{id:'drone',label:'FPV',about:'A drone, in and around the train'}];
/** Asks what the film should show, makes it, and offers the file. The page's own 3D view rests meanwhile (`onBusy`). */
export default function Export({view,telephoto,fog,quality,light,lightName,onBusy,onClose}:{view:View;telephoto:boolean;fog:boolean;quality:Quality;light(time:number,km:number):Sun;lightName:string;onBusy(busy:boolean):void;onClose():void}){
 const dialog=useRef<HTMLDialogElement>(null),canvas=useRef<HTMLCanvasElement>(null),wish=useRef<'go'|'save'|'cancel'>('go');
 const [mode,setMode]=useState<Mode>(view==='aerial'&&telephoto?'telephoto':view),[speed,setSpeed]=useState(10),[shape,setShape]=useState<typeof SHAPES[number]['id']>('wide'),[words,setWords]=useState(true);
 const [stage,setStage]=useState<'ask'|'making'|'done'>('ask'),[part,setPart]=useState<{done:number;left:number|null}>({done:0,left:null}),[ending,setEnding]=useState(false),[error,setError]=useState(''),[film,setFilm]=useState<(Film&{url:string})|null>(null);
 const size=SHAPES.find(s=>s.id===shape)!,seconds=filmSeconds(END-START,speed);
 useEffect(()=>{dialog.current?.showModal();return()=>{wish.current='cancel';};},[]);
 useEffect(()=>{if(!film)return;return()=>{URL.revokeObjectURL(film.url);void import('../engine/film/film').then(f=>f.clearFilm());};},[film]);
 useEffect(()=>{if(stage!=='making')return;const warn=(e:BeforeUnloadEvent)=>e.preventDefault();addEventListener('beforeunload',warn);return()=>removeEventListener('beforeunload',warn);},[stage]);
 async function make(){
  wish.current='go';setError('');setEnding(false);setPart({done:0,left:null});setStage('making');onBusy(true);let awake:WakeLockSentinel|undefined;
  try{
   awake=await navigator.wakeLock?.request('screen').catch(()=>undefined);await new Promise(r=>setTimeout(r,80)); // lets the page's own view go first
   const {makeFilm}=await import('../engine/film/film'),made=await makeFilm({view:mode==='telephoto'?'aerial':mode,telephoto:mode==='telephoto',fog,light,speed,shape:size,quality,words,canvas:canvas.current!,progress:(done,left)=>setPart({done,left}),wish:()=>wish.current});
   if(made){setFilm({...made,url:URL.createObjectURL(made.file)});setStage('done');}else setStage('ask');
  }catch(e){setError(e instanceof Error&&e.message?e.message:'The video could not be made.');setStage('ask');}
  finally{void awake?.release().catch(()=>{});onBusy(false);}
 }
 const close=()=>{if(stage!=='making')onClose();};
 return <dialog ref={dialog} className="export" aria-labelledby="export-title" onCancel={e=>{e.preventDefault();close();}}>
  <h2 id="export-title">{stage==='ask'?'Export video':stage==='making'?'Making your video':'Your video is ready'}</h2>
  {stage==='ask'&&<form onSubmit={e=>{e.preventDefault();void make();}}>
   <p>The whole journey from {train.from} to {train.to}, with sound.</p>
   <fieldset><legend>Which view?</legend><div className="modes">{MODES.map(m=><label key={m.id}><input type="radio" name="mode" value={m.id} checked={mode===m.id} onChange={()=>setMode(m.id)}/><span>{m.label}<small>{m.about}</small></span></label>)}</div></fieldset>
   <label className="row">Speed <select value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{[...RATES].reverse().map(r=><option key={r} value={r}>{r}×, {lengthText(filmSeconds(END-START,r))} long</option>)}</select></label>
   <label className="row">Picture <select value={shape} onChange={e=>setShape(e.target.value as typeof shape)}>{SHAPES.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
   <label className="tick"><input type="checkbox" checked={words} onChange={e=>setWords(e.target.checked)}/> Show station names, time and speed</label>
   <p className="fine">About {sizeText(filmBytes(seconds,size))}. Light: {lightName}{fog?', with fog':''}. Graphics: {quality==='high'?'Cinematic':'Balanced'}. Change these on the page first if you like. The video is made on your device and is not uploaded. Keep this page open until it is done: it can take longer than the video itself.</p>
   {error&&<p className="problem" role="alert">{error}</p>}
   <div className="actions"><button type="button" onClick={close}>Close</button><button className="main">Make video</button></div>
  </form>}
  <canvas ref={canvas} hidden={stage!=='making'} aria-label="The frame being made"/>
  {stage==='making'&&<><progress value={part.done} max={1} aria-label="Progress"/><p>{ending?'Finishing the file…':part.done===0?'Getting ready…':`${Math.floor(part.done*100)}% done${part.left===null?'':`, about ${lengthText(part.left)} left`}`}</p>
   <div className="actions"><button onClick={()=>{wish.current='cancel';}}>Cancel</button><button disabled={part.done===0||ending} onClick={()=>{wish.current='save';setEnding(true);}}>Stop here and keep it</button></div></>}
  {stage==='done'&&film&&<><video src={film.url} controls playsInline/><p>{lengthText(film.seconds)}, {sizeText(film.file.size)}. Save it before you close this window.</p><div className="actions"><button onClick={close}>Close</button><a className="main" href={film.url} download={film.name}>Save video</a></div></>}
 </dialog>;
}
