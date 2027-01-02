'use client';
import {useEffect,useRef,useState} from 'react';
import {route,landscape} from '../engine/railway/route';
import {chosen,train,inCity} from '../engine/railway/active';
import {linkTo} from '../engine/railway/search';
import Picker from './Picker';
import Export from './Export';
import {geographyStatus} from '../engine/railway/geography';
import {statusAt,timeAtKm} from '../engine/status/status';
import {stops,START,END,clockText,durationText,service,istMidnight} from '../engine/status/timetable';
import {RATES,readClock,replay,type Clock} from '../engine/status/clock';
import {sunPosition,PRESET,type Lighting,type Sun} from '../engine/status/daylight';
import RouteMap from './RouteMap';
import Hud,{delayText,headline,StationLabel} from './Hud';
import {places,rideTo,beside} from '../engine/railway/scenic';
import {stationNow} from '../engine/status/station';
import type {View,Side,Quality} from '../engine/scene';
import {createSound,type Sound} from '../engine/sound';
import {notice} from '../engine/status/voices';
import {callNow} from '../engine/status/call';
import {LANGUAGE,spokenOn} from '../engine/railway/languages';
type Sim=Awaited<ReturnType<typeof import('../engine/scene').createSimulation>>;
type Light=Lighting|'auto';
const LIGHTS:Record<Light,string>={auto:'Time of day',day:'Day',sunset:'Golden hour',blue:'Blue hour',night:'Night'};
const KIND={river:'River bridge',lake:'Lake',fall:'Waterfall',fort:'Hill fort',peak:'Peak',viaduct:'Viaduct',tunnel:'Tunnel'};
const DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
/** Where the shortcut to the best scenery starts. */
const sceneKm=chosen?route.points.length&&chosen.file.stations.find(s=>s[1]===chosen!.info.scene.map)![0]/1000+chosen.info.scene.by/1000:65.4;
const runsOn=train.days.length===7?'Runs every day':train.days.length===6?`Runs every day except ${DAYS.find((_,d)=>!train.days.includes(d))}`:`Runs on ${train.days.map(d=>DAYS[d]).join(', ').replace(/, (?=[^,]*$)/,' and ')}`;
/** What is happening now. On days without a run the train waits at its first station. */
const present=(c:Clock,t:number,ms:number)=>statusAt(c.mode==='now'&&!service(ms).runs?START-60:t);
const views:{id:View;label:string;symbol:string;title?:string}[]=[{id:'passenger',label:'Window',symbol:'▣'},{id:'locomotive',label:'Cab',symbol:'⇧'},{id:'aerial',label:'Overhead',symbol:'◇'},{id:'drone',label:'FPV',symbol:'✣',title:'First-person view from a drone flying around the train'}];
function sunAt(choice:Light,time:number,km:number):Sun{
 if(choice!=='auto')return PRESET[choice];
 const {lat,lon}=geographyStatus(km);return sunPosition(istMidnight(Date.now())+time*1000,lat,lon);
}
export default function Journey(){
 const canvas=useRef<HTMLCanvasElement>(null),sim=useRef<Sim|null>(null),viewer=useRef<HTMLDivElement>(null),sound=useRef<Sound|null>(null);
 const [audible,setAudible]=useState(false),[exporting,setExporting]=useState(false),[filming,setFilming]=useState(false);
 const [compare,setCompare]=useState(false),[blades,setBlades]=useState(true),[active,setActive]=useState(0);
 const [clock,setClock]=useState<Clock>({mode:'now'}),[time,setTime]=useState<number|null>(null);
 const [view,setView]=useState<View>('passenger'),[side,setSide]=useState<Side>('right'),[light,setLight]=useState<Light>('auto'),[telephoto,setTelephoto]=useState(false),[fog,setFog]=useState(false),[platform,setPlatform]=useState(true),[staged,setStaged]=useState(false),[quality,setQuality]=useState<Quality>('high'),[backend,setBackend]=useState('Loading engine'),[error,setError]=useState('');
 const state=useRef({clock,view,side,light,telephoto,fog,platform});state.current={clock,view,side,light,telephoto,fog,platform};
 // Status keeps its own timer, so it still works when 3D is unavailable.
 // Same paused replay frame for the grass comparison links.
 useEffect(()=>{
  const q=new URLSearchParams(location.search);
  if(q.get('shot')==='general'&&train.rake!=='vande'){
   setClock(replay(timeAtKm(12),Date.now(),1,false));setView('aerial');setPlatform(false);
  }else if(!chosen&&q.get('shot')==='cutting'){
   setCompare(true);setBlades(q.get('meadow')!=='0');
   setClock(replay(timeAtKm(67.9),Date.now(),1,false));setView('aerial');
  }else if(!chosen&&q.get('shot')==='khandala'){
   setClock(replay(timeAtKm(69),Date.now(),1,false));
   setView('aerial');
  }
 },[]);
 useEffect(()=>{
  if(!compare)return;
  const sample=()=>{
   const s=sim.current;if(!s){setActive(0);return;}
   s.setMeadow(blades);
   const meshes=s.scene.getActiveMeshes();let count=0;
   for(let i=0;i<meshes.length;i++){
    const m=meshes.data[i];if(m.name==='Khandala meadow'&&m.isVisible)count++;
   }
   setActive(count);
  };
  sample();const timer=setInterval(sample,400);return()=>clearInterval(timer);
 },[compare,blades,backend]);
 useEffect(()=>{const tick=()=>{setTime(readClock(state.current.clock,Date.now()));setStaged(sim.current?.staged()??false);};tick();const id=setInterval(tick,250);return()=>clearInterval(id);},[clock]);
 useEffect(()=>{if(filming)return; // the film has the graphics to itself
  let cancelled=false;let stopResize=()=>{};setBackend('Loading engine');setError('');
  import('../engine/scene').then(async({createSimulation})=>{if(cancelled||!canvas.current)return;
   const s=await createSimulation(canvas.current,quality);if(cancelled){s.dispose();return;}sim.current=s;setBackend(s.backend);s.setTelephoto(state.current.telephoto);s.setSide(state.current.side);s.setView(state.current.view);s.setFog(state.current.fog);s.setPlatform(state.current.platform);
   let last=performance.now(),elapsed=0,lit=-1e9,sun:Sun=PRESET.day,choice:Light|null=null;
   const resize=()=>s.engine.resize();const observer=new ResizeObserver(resize);observer.observe(canvas.current);stopResize=()=>observer.disconnect();
   s.engine.runRenderLoop(()=>{const now=performance.now(),dt=Math.min(.12,(now-last)/1000);last=now;
    const v=state.current,t=readClock(v.clock,Date.now()),st=present(v.clock,t,Date.now());
    if(st.speed>0&&(v.clock.mode==='now'||v.clock.playing))elapsed+=dt;
    if(v.light!==choice||now-lit>1000){choice=v.light;lit=now;sun=sunAt(choice,t,st.km);}
    s.update(st.km,elapsed,sun,st.speed,st.next?`Next ${st.next.name}`:'Arrived',t,v.clock.mode==='now'&&!service(Date.now()).runs?null:callNow(st,t,v.clock.mode==='now'?1:v.clock.rate));s.scene.render();
   });
  }).catch(e=>{if(!cancelled){setError(e instanceof Error?e.message:'Graphics initialization failed');setBackend('Unavailable');}});
  return()=>{cancelled=true;stopResize();sim.current?.dispose();sim.current=null;};
 },[quality,filming]);
 useEffect(()=>{sim.current?.setTelephoto(telephoto);sim.current?.setView(view);},[view,telephoto]);
 useEffect(()=>{sim.current?.setSide(side);},[side]);
 useEffect(()=>{sim.current?.setFog(fog);},[fog]);
 useEffect(()=>{sim.current?.setPlatform(platform);},[platform]);
 // Sound keeps its own timer too, and starts only when the listener asks for it.
 useEffect(()=>{if(!audible)return;const s=sound.current??=createSound(chosen?.info.rake==='vande');s.start();let last=performance.now();
  const id=setInterval(()=>{const now=performance.now(),dt=Math.min(.3,(now-last)/1000);last=now;const v=state.current,t=readClock(v.clock,Date.now()),st=present(v.clock,t,Date.now()),moving=v.clock.mode==='now'||(v.clock.playing&&t<END);
   s.update(dt,{speed:st.speed,view:sim.current?.heard()??v.view,moving:moving||st.phase==='arrived',passing:sim.current?.passing()??0,...(sim.current?.around(st.km)??{tunnel:0,bridge:0}),stopped:st.speed<.5,station:Math.max(0,1-Math.min(...route.points.map(p=>Math.abs(p.km-st.km)))/.35),urban:chosen?inCity(st.km):landscape(st.km)==='Urban corridor',night:sunAt(v.light,t,st.km).elevation<-3,notice:notice(st,t)});},50);
  const hide=()=>{if(document.hidden)s.stop();else s.start();};document.addEventListener('visibilitychange',hide);
  return()=>{clearInterval(id);document.removeEventListener('visibilitychange',hide);s.stop();};},[audible]);
 useEffect(()=>()=>{sound.current?.dispose();sound.current=null;},[]);
 const list=useRef<HTMLOListElement>(null),upcoming=time===null?undefined:present(clock,time,Date.now()).next?.name;
 // A long list scrolls inside the panel to keep the next stop in view.
 useEffect(()=>{const box=list.current,k=route.points.findIndex(p=>p.name===upcoming),item=box?.children[Math.max(0,k<0?route.points.length-1:k-1)] as HTMLElement|undefined;if(box&&item)box.scrollTop+=item.getBoundingClientRect().top-box.getBoundingClientRect().top;},[upcoming]);
 const now=clock.mode==='now',t=time??START,run=service(Date.now()),status=present(clock,t,Date.now()),{km}=status,geo=geographyStatus(km);
 const day=now&&!run.runs?`${DAYS[run.day]} `:''; // the train does not leave today
 const rate=now?1:clock.rate,playing=!now&&clock.playing&&t<END;
 const ride=(from:number,r=rate,play=true)=>setClock(replay(from,Date.now(),r,play));
 const board=time===null?null:stationNow(status);
 const parked=now&&(status.phase==='waiting'||status.phase==='arrived');
 return <main className="shell">
 <header className="header"><a className="brand" href="/" aria-label="RailVishwa home"><span className="brandmark">R<span>╱</span></span><span>RailVishwa <small>रेलविश्व</small></span></a><div className="switch" role="group" aria-label="Time shown"><button className={now?'active':''} aria-pressed={now} onClick={()=>setClock({mode:'now'})}>Now</button><button className={now?'':'active'} aria-pressed={!now} onClick={()=>{if(now)ride(parked?START:t);}}>Replay</button></div></header>
 <section className="intro"><div><div className="trainline"><Picker/> <span>{chosen?.info.away?'Train from':train.up?'Up train,':'Down train,'} {train.from} to {train.to}. {runsOn}.</span> <a className="return" href={linkTo(train.pair)}>See the return train, {train.pair}</a></div><h1 aria-live="polite">{time===null?'Finding the train…':headline(status,t,day)}</h1>
  <p>{now?<>Timetable estimate for {clockText(t)} IST. Not live tracking.</>:<>Replay of the timetable at {clockText(t)}. <button className="link" onClick={()=>setClock({mode:'now'})}>Back to now</button></>}</p></div></section>
 {parked&&time!==null&&<div className="parked"><span>{run.until>86400?`The next train leaves ${train.from} on ${DAYS[run.day]} at ${clockText(START)}.`:`The next train leaves ${train.from} in ${durationText(run.until)}.`}</span><button onClick={()=>ride(START)}>Ride from {train.from}</button><button onClick={()=>ride(timeAtKm(sceneKm))}>{chosen?.info.scene.label??'Ride the ghats'}</button></div>}
 <div className="workspace">
 <div className="stage">
 <section className="viewer-card" aria-label="Train view">
 <div className="scene" ref={viewer}><canvas ref={canvas} aria-label="Simulated 3D view from the train"/>
 <div className="scene-top">{compare?<button type="button" className="location" style={{pointerEvents:'auto',cursor:'pointer'}} aria-pressed={blades} onClick={()=>{sim.current?.setMeadow(!blades);setActive(0);setBlades(!blades);}}>
 {km.toFixed(1)} km · {blades?active?'3D grass':'3D inactive':'Original grass'} · Switch
 </button>:<span className="location"><i/> {landscape(km)}</span>}<button className="glass-button" onClick={()=>{if(document.fullscreenElement)void document.exitFullscreen();else void viewer.current?.requestFullscreen?.();}} aria-label="Toggle fullscreen">⛶</button></div>
 {error&&<div className="error"><strong>3D view unavailable</strong><p>The status still works. For the view, try a browser with WebGL2.</p><button onClick={()=>window.location.reload()}>Retry</button></div>}
 {backend==='Loading engine'&&!error&&<div className="loading">Loading the view…</div>}
 {board&&<StationLabel at={board} status={status}/>}
 {time!==null&&<Hud view={staged?'aerial':view} status={status} time={t} day={day}/>}
 <span className="simulated">{now?'Simulated view, timetable estimate':'Simulated view, replay'}{fog&&', fog added for effect'}</span>
 </div>
 <div className="controls"><div className="camera-group" role="group" aria-label="View from">{views.map(v=><button key={v.id} aria-pressed={view===v.id} title={v.title} onClick={()=>setView(v.id)} className={view===v.id?'active':''}><span aria-hidden>{v.symbol}</span> {v.label}</button>)}</div>{view==='passenger'&&<div className="camera-group" role="group" aria-label="Window side, facing forwards">{(['left','right'] as const).map(s=><button key={s} aria-pressed={side===s} title={`Look out of the ${s}-hand side, facing forwards`} onClick={()=>setSide(s)} className={side===s?'active':''}>{s==='left'?'← Left':'Right →'}</button>)}</div>}<div className="settings"><button aria-pressed={audible} title={`Running sound, horn, and stations announced in ${spokenOn(train).map(l=>LANGUAGE[l]).join(' and ')}`} className={audible?'active':''} onClick={()=>setAudible(!audible)}>{audible?'Sound on':'Sound off'}</button>{audible&&view==='locomotive'&&<button onClick={()=>sound.current?.horn()}>Horn</button>}<label className="quality">Light <select value={light} onChange={e=>setLight(e.target.value as Light)}>{Object.entries(LIGHTS).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label><button aria-pressed={fog} className={fog?'active':''} onClick={()=>setFog(!fog)} title="A visual effect, not the real weather">Fog</button><button aria-pressed={platform} className={platform?'active':''} onClick={()=>setPlatform(!platform)} title="At each stop, show the train from the platform">Platform at stops</button>{view==='aerial'&&<button aria-pressed={telephoto} className={telephoto?'active':''} onClick={()=>setTelephoto(!telephoto)}>Telephoto</button>}<label className="quality">Graphics <select value={quality} onChange={e=>setQuality(e.target.value as Quality)}><option value="high">Cinematic</option><option value="low">Balanced</option></select></label><button onClick={()=>{setAudible(false);setExporting(true);}}>Export video</button></div></div>
 </section>
 {!now&&<section className="playback" aria-label="Replay controls"><button className="play" onClick={()=>ride(t>=END?START:t,rate,!playing)} aria-label={playing?'Pause replay':'Play replay'}>{playing?'Ⅱ':'▶'}</button><div className="slider-wrap"><label htmlFor="seek">Replay time <span>{clockText(t)}</span></label><input id="seek" type="range" min={START} max={END} step="10" value={t} aria-valuetext={clockText(t)} onChange={e=>ride(Number(e.target.value),rate,clock.playing)}/></div><div className="rate" role="group" aria-label="Replay speed" title="At 1× the train moves at the speed shown">{RATES.map(r=><button key={r} aria-pressed={rate===r} className={rate===r?'active':''} onClick={()=>ride(t,r,playing)}>{r}×</button>)}</div></section>}
 </div>
 <aside className="journey"><div className="stats"><div><small>Next stop</small><strong>{status.next?.name??'None'}</strong></div><div><small>{status.source==='live'?'Expected':'Scheduled'}</small><strong>{status.eta===null?'Arrived':clockText(status.eta)}</strong></div><div><small>Speed</small><strong>{Math.round(status.speed)} <em>km/h</em></strong></div><div><small>Delay</small><strong>{delayText(status)}</strong></div></div>
 <div className="progress"><div style={{width:km/route.distance*100+'%'}}/></div><p className="segment">{km.toFixed(1)} km from {train.from}, {(route.distance-km).toFixed(1)} km to go</p>
 <ol className="stations" ref={list}>{route.points.map(p=>{const stop=stops.find(s=>s.name===p.name),here=status.at?.name===p.name,passed=!here&&km>p.km;
  return <li key={p.name}><button className={'station'+(stop?' stop':'')+(passed?' passed':'')+(here?' here':'')} onClick={()=>ride(timeAtKm(p.km))} aria-label={`Replay from ${p.name}`}><span className="station-dot"/><span>{p.name}<small>{here?'Train is here':stop?`${chosen?Math.round(p.km):p.km} km`:p.unsure?'Stops here, time not confirmed':'Passes without stopping'}</small></span><span className="station-km">{stop?clockText(stop.arrive??stop.depart!):`about ${clockText(timeAtKm(p.km))}`}</span></button></li>;})}</ol>{chosen?.info.note&&<p className="segment">{chosen.info.note}</p>}
 {places.length>0&&<details className="scenic"><summary>Scenic places on this route ({places.length})</summary><ul>{places.map(p=><li key={p.en+p.m}><button onClick={()=>ride(timeAtKm(rideTo(p)))} aria-label={`Ride to ${p.en}`}><span><strong>{p.en}</strong> <span lang="mr">{p.mr}</span></span><small>{KIND[p.kind]}{p.from===undefined?`, ${(beside(p).away/1000).toFixed(1)} km to the ${beside(p).side}`:''}</small></button></li>)}</ul></details>}
 <RouteMap km={km}/><p className="segment">{geo.lat.toFixed(4)}° N, {geo.lon.toFixed(4)}° E. {geo.mapped?'Mapped track here.':'Approximate track here.'}</p>
 </aside>
 </div>
 <footer><span>Times come from the published timetable, not an official railway feed. Position and speed between stops are estimated. Check NTES or call 139 before you travel.</span><span><a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>{chosen&&<>, <a href="https://overturemaps.org/">Overture Maps</a></>} · <a href="https://www.opentopodata.org/datasets/srtm/">SRTM elevation (NASA/USGS)</a> · <a href="/sounds/credits.html">Sound recordings</a></span></footer>
 {exporting&&<Export at={parked?START:t} view={view} side={side} telephoto={telephoto} fog={fog} platform={platform} quality={quality} light={(t,km)=>sunAt(light,t,km)} lightName={LIGHTS[light].toLowerCase()} onBusy={setFilming} onClose={()=>setExporting(false)}/>}
 </main>;
}
