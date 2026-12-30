'use client';
import {useEffect,useRef,useState} from 'react';
import {route,currentLeg,landscape,clampKm} from '../engine/railway/route';
import {geographyStatus} from '../engine/railway/geography';
import RouteMap from './RouteMap';
import {advance,speedAt} from '../engine/simulation/clock';
import type {View,Quality,Lighting} from '../engine/scene';
type Sim=Awaited<ReturnType<typeof import('../engine/scene').createSimulation>>;
const views:{id:View;label:string;symbol:string}[]=[{id:'passenger',label:'Window',symbol:'▣'},{id:'locomotive',label:'Cab',symbol:'⇧'},{id:'aerial',label:'Aerial',symbol:'◇'}];
export default function Journey(){
 const canvas=useRef<HTMLCanvasElement>(null),sim=useRef<Sim|null>(null),viewer=useRef<HTMLDivElement>(null);
 const [km,setKm]=useState(65.4),[playing,setPlaying]=useState(true),[rate,setRate]=useState(1),[view,setView]=useState<View>('passenger'),[lighting,setLighting]=useState<Lighting>('day'),[telephoto,setTelephoto]=useState(false),[quality,setQuality]=useState<Quality>('low'),[backend,setBackend]=useState('Loading engine'),[error,setError]=useState('');
 const state=useRef({km,playing,rate,view,lighting,telephoto});state.current={km,playing,rate,view,lighting,telephoto};
 const seekRequest=useRef<{km:number;id:number}>({km:65.4,id:0});
 useEffect(()=>{let cancelled=false;let stopResize=()=>{};setBackend('Loading engine');setError('');
  import('../engine/scene').then(async({createSimulation})=>{if(cancelled||!canvas.current)return;
   const s=await createSimulation(canvas.current,quality);if(cancelled){s.dispose();return;}sim.current=s;setBackend(s.backend);s.setView(state.current.view);s.setTelephoto(state.current.telephoto);
   let distance=state.current.km,last=performance.now(),ui=0,elapsed=0,lastSeek=seekRequest.current.id;
   const resize=()=>s.engine.resize();const observer=new ResizeObserver(resize);observer.observe(canvas.current);stopResize=()=>observer.disconnect();
   s.engine.runRenderLoop(()=>{const now=performance.now(),dt=Math.min(.12,(now-last)/1000);last=now;
    const v=state.current;if(seekRequest.current.id!==lastSeek){distance=seekRequest.current.km;lastSeek=seekRequest.current.id;}
    distance=advance(distance,dt,v.rate,v.playing);if(v.playing)elapsed+=dt; s.update(distance,elapsed,v.lighting);s.scene.render();
    if(now-ui>180){setKm(distance);ui=now;if(distance>=route.distance)setPlaying(false);}
   });
  }).catch(e=>{if(!cancelled){setError(e instanceof Error?e.message:'Graphics initialization failed');setBackend('Unavailable');}});
  return()=>{cancelled=true;stopResize();sim.current?.dispose();sim.current=null;};
 },[quality]);
 useEffect(()=>{sim.current?.setView(view);sim.current?.setTelephoto(telephoto);},[view,telephoto]);
 const leg=currentLeg(km),progress=km/route.distance*100,geo=geographyStatus(km);
 function seek(value:number){const next=clampKm(value);seekRequest.current={km:next,id:seekRequest.current.id+1};state.current.km=next;setKm(next);}
 return <main className="shell">
 <header className="header"><a className="brand" href="/" aria-label="RailVishwa home"><span className="brandmark">R<span>╱</span></span><span>RailVishwa <small>रेलविश्व</small></span></a><span className="tag">PHASE 2 / GEOSPATIAL DEMO</span><span className="mode"><i/> SIMULATED</span></header>
 <section className="intro"><div><p className="eyebrow">THE WESTERN GHATS EXPRESS EXPERIENCE</p><h1>A window to the journey.</h1><p>Deccan Queen · Pune to Mumbai · Virtual route preview</p></div><div className="train-id"><small>TRAIN NO.</small><strong>12124</strong></div></section>
 <div className="workspace">
 <section className="viewer-card" aria-label="Railway simulator">
 <div className="scene" ref={viewer}><canvas ref={canvas} aria-label="Simulated 3D railway scenery"/>
 <div className="scene-top"><span className="location"><i/> {landscape(km)} · {geo.mapped?'Mapped rail':'Approximate'}</span><span className="engine">SIMULATED · {backend}</span></div>
 {error&&<div className="error"><strong>3D renderer unavailable</strong><p>Try a browser with WebGL2 or WebGPU enabled.</p><button onClick={()=>window.location.reload()}>Retry</button></div>}
 {backend==='Loading engine'&&!error&&<div className="loading">Preparing the journey…</div>}
 <div className="scene-bottom"><div className="speed"><strong>{Math.round(speedAt(km))}</strong><span>KM/H · SIMULATED</span></div><button className="glass-button" onClick={()=>{if(document.fullscreenElement)void document.exitFullscreen();else void viewer.current?.requestFullscreen?.();}} aria-label="Toggle fullscreen">⛶</button></div>
 </div>
 <div className="controls"><div className="camera-group" aria-label="Camera mode">{views.map(v=><button key={v.id} aria-pressed={view===v.id} onClick={()=>setView(v.id)} className={view===v.id?'active':''}><span aria-hidden>{v.symbol}</span> {v.label}</button>)}</div><div className="settings"><label className="quality">Lighting <select value={lighting} onChange={e=>setLighting(e.target.value as Lighting)}><option value="day">Day</option><option value="sunset">Golden hour</option><option value="blue">Blue hour</option><option value="night">Night</option></select></label><button disabled={view!=='aerial'} aria-pressed={telephoto} onClick={()=>setTelephoto(!telephoto)}>Telephoto</button><label className="quality">Graphics <select value={quality} onChange={e=>setQuality(e.target.value as Quality)}><option value="low">Balanced</option><option value="high">Cinematic</option></select></label></div></div>
 </section>
 <aside className="journey"><div className="panel-heading"><span className="eyebrow">YOUR JOURNEY</span><span className="pill">DEMO</span></div><h2>Deccan Queen</h2><p className="sub">Pune Junction → Mumbai CSMT</p><div className="stats"><div><small>DISTANCE</small><strong>{km.toFixed(1)} <em>km</em></strong></div><div><small>REMAINING</small><strong>{(route.distance-km).toFixed(1)} <em>km</em></strong></div></div>
 <div className="progress"><div style={{width:progress+'%'}}/></div><p className="segment">{leg.complete?'Journey complete':`${leg.from.name} → ${leg.to.name}`}</p>
 <RouteMap km={km}/><div className="geo-status"><strong>{geo.mapped?'Mapped rail alignment':'Approximate route connector'}</strong><span>{geo.lat.toFixed(4)}° N, {geo.lon.toFixed(4)}° E</span>{geo.elevation!==null&&<span>Estimated surface elevation: {Math.round(geo.elevation)} m</span>}</div><div className="stations">{route.points.map(p=><button key={p.name} className={'station '+(km>=p.km?'passed':'')} onClick={()=>seek(p.km)} aria-label={`Jump to ${p.name}`}><span className="station-dot"/><span>{p.name}<small>{p.kind==='reference'?'Route reference':p.kind==='origin'?'Origin':'Destination'}</small></span><span className="station-km">{p.km} km</span></button>)}</div>
 <div className="note"><strong>Virtual journey</strong><p>Mapped track and sampled terrain are partial; other sections use procedural scenery. Progress, speed and position are simulated, not GPS.</p></div>
 </aside>
 </div>
 <section className="playback"><button className="play" onClick={()=>{if(km>=route.distance){seek(0);setPlaying(true);}else setPlaying(!playing);}} aria-label={playing?'Pause simulation':'Play simulation'}>{playing?'Ⅱ':'▶'}</button><div className="slider-wrap"><label htmlFor="seek">Journey progress <span>{Math.round(progress)}%</span></label><input id="seek" type="range" min="0" max={route.distance} step=".1" value={km} onChange={e=>seek(Number(e.target.value))}/></div><div className="rate" aria-label="Playback speed">{[1,2,5,10].map(r=><button key={r} aria-pressed={rate===r} className={rate===r?'active':''} onClick={()=>setRate(r)}>{r}×</button>)}</div><button className="reset" onClick={()=>seek(0)}>↺ Restart</button></section>
 <footer><span>RailVishwa · Built for virtual exploration</span><span>Phase 2 · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> · <a href="https://www.opentopodata.org/datasets/srtm/">SRTM elevation (NASA/USGS)</a></span></footer>
 </main>;
}
