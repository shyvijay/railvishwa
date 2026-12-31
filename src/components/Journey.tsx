'use client';
import {useEffect,useRef,useState} from 'react';
import {route,landscape} from '../engine/railway/route';
import {geographyStatus} from '../engine/railway/geography';
import {statusAt,timeAtKm} from '../engine/status/status';
import {stops,START,END,clockText,durationText,istMidnight} from '../engine/status/timetable';
import {readClock,replay,type Clock} from '../engine/status/clock';
import {sunPosition,PRESET,type Lighting,type Sun} from '../engine/status/daylight';
import RouteMap from './RouteMap';
import Hud,{delayText,headline} from './Hud';
import type {View,Quality} from '../engine/scene';
import {createSound,type Sound} from '../engine/sound';
type Sim=Awaited<ReturnType<typeof import('../engine/scene').createSimulation>>;
type Light=Lighting|'auto';
const views:{id:View;label:string;symbol:string}[]=[{id:'passenger',label:'Window',symbol:'▣'},{id:'locomotive',label:'Cab',symbol:'⇧'},{id:'aerial',label:'Overhead',symbol:'◇'}];
function sunAt(choice:Light,time:number,km:number):Sun{
 if(choice!=='auto')return PRESET[choice];
 const {lat,lon}=geographyStatus(km);return sunPosition(istMidnight(Date.now())+time*1000,lat,lon);
}
export default function Journey(){
 const canvas=useRef<HTMLCanvasElement>(null),sim=useRef<Sim|null>(null),viewer=useRef<HTMLDivElement>(null),sound=useRef<Sound|null>(null);
 const [audible,setAudible]=useState(false);
 const [clock,setClock]=useState<Clock>({mode:'now'}),[time,setTime]=useState<number|null>(null);
 const [view,setView]=useState<View>('passenger'),[light,setLight]=useState<Light>('auto'),[telephoto,setTelephoto]=useState(false),[fog,setFog]=useState(false),[quality,setQuality]=useState<Quality>('low'),[backend,setBackend]=useState('Loading engine'),[error,setError]=useState('');
 const state=useRef({clock,view,light,telephoto,fog});state.current={clock,view,light,telephoto,fog};
 // Status keeps its own timer, so it still works when 3D is unavailable.
 useEffect(()=>{const tick=()=>setTime(readClock(state.current.clock,Date.now()));tick();const id=setInterval(tick,250);return()=>clearInterval(id);},[clock]);
 useEffect(()=>{let cancelled=false;let stopResize=()=>{};setBackend('Loading engine');setError('');
  import('../engine/scene').then(async({createSimulation})=>{if(cancelled||!canvas.current)return;
   const s=await createSimulation(canvas.current,quality);if(cancelled){s.dispose();return;}sim.current=s;setBackend(s.backend);s.setView(state.current.view);s.setTelephoto(state.current.telephoto);s.setFog(state.current.fog);
   let last=performance.now(),elapsed=0,lit=-1e9,sun:Sun=PRESET.day,choice:Light|null=null;
   const resize=()=>s.engine.resize();const observer=new ResizeObserver(resize);observer.observe(canvas.current);stopResize=()=>observer.disconnect();
   s.engine.runRenderLoop(()=>{const now=performance.now(),dt=Math.min(.12,(now-last)/1000);last=now;
    const v=state.current,t=readClock(v.clock,Date.now()),st=statusAt(t);
    if(st.speed>0&&(v.clock.mode==='now'||v.clock.playing))elapsed+=dt;
    if(v.light!==choice||now-lit>1000){choice=v.light;lit=now;sun=sunAt(choice,t,st.km);}
    s.update(st.km,elapsed,sun,st.speed,st.next?`Next ${st.next.name}`:'Arrived',t);s.scene.render();
   });
  }).catch(e=>{if(!cancelled){setError(e instanceof Error?e.message:'Graphics initialization failed');setBackend('Unavailable');}});
  return()=>{cancelled=true;stopResize();sim.current?.dispose();sim.current=null;};
 },[quality]);
 useEffect(()=>{sim.current?.setView(view);sim.current?.setTelephoto(telephoto);},[view,telephoto]);
 useEffect(()=>{sim.current?.setFog(fog);},[fog]);
 // Sound keeps its own timer too, and starts only when the listener asks for it.
 useEffect(()=>{if(!audible)return;const s=sound.current??=createSound();s.start();let last=performance.now();
  const id=setInterval(()=>{const now=performance.now(),dt=Math.min(.3,(now-last)/1000);last=now;const v=state.current,t=readClock(v.clock,Date.now()),st=statusAt(t),moving=v.clock.mode==='now'||(v.clock.playing&&t<END);
   s.update(dt,{speed:st.speed,view:v.view,moving,passing:sim.current?.passing()??0,...(sim.current?.around(st.km)??{tunnel:0,bridge:0}),stopped:st.speed<.5,station:Math.max(0,1-Math.min(...route.points.map(p=>Math.abs(p.km-st.km)))/.35),urban:landscape(st.km)==='Urban corridor',night:sunAt(v.light,t,st.km).elevation<-3});},50);
  const hide=()=>{if(document.hidden)s.stop();else s.start();};document.addEventListener('visibilitychange',hide);
  return()=>{clearInterval(id);document.removeEventListener('visibilitychange',hide);s.stop();};},[audible]);
 useEffect(()=>()=>{sound.current?.dispose();sound.current=null;},[]);
 const now=clock.mode==='now',t=time??START,status=statusAt(t),{km}=status,geo=geographyStatus(km);
 const rate=now?1:clock.rate,playing=!now&&clock.playing&&t<END;
 const ride=(from:number,r=rate,play=true)=>setClock(replay(from,Date.now(),r,play));
 const parked=now&&(status.phase==='waiting'||status.phase==='arrived');
 const untilNext=status.phase==='arrived'?START+86400-t:START-t;
 return <main className="shell">
 <header className="header"><a className="brand" href="/" aria-label="RailVishwa home"><span className="brandmark">R<span>╱</span></span><span>RailVishwa <small>रेलविश्व</small></span></a><div className="switch" role="group" aria-label="Time shown"><button className={now?'active':''} aria-pressed={now} onClick={()=>setClock({mode:'now'})}>Now</button><button className={now?'':'active'} aria-pressed={!now} onClick={()=>{if(now)ride(parked?START:t);}}>Replay</button></div></header>
 <section className="intro"><div><p className="trainline"><b>12124</b> Deccan Queen, Pune to Mumbai CSMT</p><h1 aria-live="polite">{time===null?'Finding the train…':headline(status,t)}</h1>
  <p>{now?<>Timetable estimate for {clockText(t)} IST. Not live tracking.</>:<>Replay of the timetable at {clockText(t)}. <button className="link" onClick={()=>setClock({mode:'now'})}>Back to now</button></>}</p></div></section>
 {parked&&time!==null&&<div className="parked"><span>{status.phase==='waiting'?'Today’s':'Tomorrow’s'} train leaves Pune in {durationText(untilNext)}.</span><button onClick={()=>ride(START)}>Ride from Pune</button><button onClick={()=>ride(timeAtKm(65.4))}>Ride the ghats</button></div>}
 <div className="workspace">
 <div className="stage">
 <section className="viewer-card" aria-label="Train view">
 <div className="scene" ref={viewer}><canvas ref={canvas} aria-label="Simulated 3D view from the train"/>
 <div className="scene-top"><span className="location"><i/> {landscape(km)}</span><button className="glass-button" onClick={()=>{if(document.fullscreenElement)void document.exitFullscreen();else void viewer.current?.requestFullscreen?.();}} aria-label="Toggle fullscreen">⛶</button></div>
 {error&&<div className="error"><strong>3D view unavailable</strong><p>The status still works. For the view, try a browser with WebGL2.</p><button onClick={()=>window.location.reload()}>Retry</button></div>}
 {backend==='Loading engine'&&!error&&<div className="loading">Loading the view…</div>}
 {time!==null&&<Hud view={view} status={status} time={t}/>}
 <span className="simulated">{now?'Simulated view, timetable estimate':'Simulated view, replay'}{fog&&', fog added for effect'}</span>
 </div>
 <div className="controls"><div className="camera-group" role="group" aria-label="View from">{views.map(v=><button key={v.id} aria-pressed={view===v.id} onClick={()=>setView(v.id)} className={view===v.id?'active':''}><span aria-hidden>{v.symbol}</span> {v.label}</button>)}</div><div className="settings"><button aria-pressed={audible} className={audible?'active':''} onClick={()=>setAudible(!audible)}>{audible?'Sound on':'Sound off'}</button>{audible&&view==='locomotive'&&<button onClick={()=>sound.current?.horn()}>Horn</button>}<label className="quality">Light <select value={light} onChange={e=>setLight(e.target.value as Light)}><option value="auto">Time of day</option><option value="day">Day</option><option value="sunset">Golden hour</option><option value="blue">Blue hour</option><option value="night">Night</option></select></label><button aria-pressed={fog} className={fog?'active':''} onClick={()=>setFog(!fog)} title="A visual effect, not the real weather">Fog</button>{view==='aerial'&&<button aria-pressed={telephoto} className={telephoto?'active':''} onClick={()=>setTelephoto(!telephoto)}>Telephoto</button>}<label className="quality">Graphics <select value={quality} onChange={e=>setQuality(e.target.value as Quality)}><option value="low">Balanced</option><option value="high">Cinematic</option></select></label></div></div>
 </section>
 {!now&&<section className="playback" aria-label="Replay controls"><button className="play" onClick={()=>ride(t>=END?START:t,rate,!playing)} aria-label={playing?'Pause replay':'Play replay'}>{playing?'Ⅱ':'▶'}</button><div className="slider-wrap"><label htmlFor="seek">Replay time <span>{clockText(t)}</span></label><input id="seek" type="range" min={START} max={END} step="10" value={t} aria-valuetext={clockText(t)} onChange={e=>ride(Number(e.target.value),rate,clock.playing)}/></div><div className="rate" role="group" aria-label="Replay speed">{[1,2,5,10].map(r=><button key={r} aria-pressed={rate===r} className={rate===r?'active':''} onClick={()=>ride(t,r,playing)}>{r}×</button>)}</div></section>}
 </div>
 <aside className="journey"><div className="stats"><div><small>Next stop</small><strong>{status.next?.name??'None'}</strong></div><div><small>{status.source==='live'?'Expected':'Scheduled'}</small><strong>{status.eta===null?'Arrived':clockText(status.eta)}</strong></div><div><small>Speed</small><strong>{Math.round(status.speed)} <em>km/h</em></strong></div><div><small>Delay</small><strong>{delayText(status)}</strong></div></div>
 <div className="progress"><div style={{width:km/route.distance*100+'%'}}/></div><p className="segment">{km.toFixed(1)} km from Pune, {(route.distance-km).toFixed(1)} km to go</p>
 <ol className="stations">{route.points.map(p=>{const stop=stops.find(s=>s.name===p.name),here=status.at?.name===p.name,passed=!here&&km>p.km;
  return <li key={p.name}><button className={'station'+(stop?' stop':'')+(passed?' passed':'')+(here?' here':'')} onClick={()=>ride(timeAtKm(p.km))} aria-label={`Replay from ${p.name}`}><span className="station-dot"/><span>{p.name}<small>{here?'Train is here':stop?`${p.km} km`:'Passes without stopping'}</small></span><span className="station-km">{stop?clockText(stop.arrive??stop.depart!):`about ${clockText(timeAtKm(p.km))}`}</span></button></li>;})}</ol>
 <RouteMap km={km}/><p className="segment">{geo.lat.toFixed(4)}° N, {geo.lon.toFixed(4)}° E. {geo.mapped?'Mapped track here.':'Approximate track here.'}</p>
 </aside>
 </div>
 <footer><span>Times come from the published timetable, not an official railway feed. Position and speed between stops are estimated. Check NTES or call 139 before you travel.</span><span><a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> · <a href="https://www.opentopodata.org/datasets/srtm/">SRTM elevation (NASA/USGS)</a></span></footer>
 </main>;
}
