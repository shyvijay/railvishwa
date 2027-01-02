import type {View} from './scene';
// Horns, running sound and wheel clacks are real recordings (public/sounds, see credits.html there). They load when the listener
// turns sound on. Everything else, and the same sounds until the recordings arrive, is made here from noise and simple tones.
export type Scene={speed:number;view:View;moving:boolean;station:number;passing:number;/** 0 to 1 inside a tunnel, and on a bridge. */tunnel:number;bridge:number;stopped:boolean;urban:boolean;night:boolean;/** The next stop: its name, the files of its announcement, and timetable seconds until it is reached. */next?:{name:string;files:string[];in:number}|null};
const WHEELS=[0,2.56,8.7,11.26]; // metres between the axles that pass one rail joint near the seat
const JOINT=26;
/** Timetable seconds before a stop at which it is announced. */
const SPEAK=170;
function noiseBuffer(ctx:BaseAudioContext,colour:'white'|'pink'|'brown',seconds=5){
 const n=Math.floor(ctx.sampleRate*seconds),fade=Math.floor(ctx.sampleRate*.4),raw=new Float32Array(n+fade);let brown=0,a=0,b=0,c=0;
 for(let i=0;i<raw.length;i++){const w=Math.random()*2-1;if(colour==='white')raw[i]=w*.5;else if(colour==='brown'){brown=(brown+.02*w)/1.02;raw[i]=brown*3.4;}else{a=.99765*a+w*.0990460;b=.96300*b+w*.2965164;c=.57000*c+w*1.0526913;raw[i]=(a+b+c+w*.1848)*.12;}}
 // The end is blended into the start so the loop has no click.
 const buffer=ctx.createBuffer(1,n,ctx.sampleRate),d=buffer.getChannelData(0);for(let i=0;i<n;i++){const t=i<fade?i/fade:1;d[i]=raw[i]*Math.sqrt(t)+(i<fade?raw[n+i]*Math.sqrt(1-t):0);}return buffer;
}
export type Tape='run-coach'|'run-outside'|'run-tunnel'|'joints'|'horn-engine'|'horn-long'|'horn-emu';
const CLACK=.25,CLACKS=8; // joints.mp3 holds eight clacks, one every quarter second
/** What the sound remembers from one moment to the next. Times are seconds from now. */
export type SoundState={travelled:number;previous:number;wasStopped:boolean;nextCall:number;chimed:boolean;blown:number;hornUntil:number;/** The stop announced last, and an announcement under way with the time it began. */told:string;voice?:{files:string[];from:number}};
/** For a film: sound worked out ahead of time, with a clock the caller moves, and only the recordings given. */
export type Offline={ctx:OfflineAudioContext;tapes:Partial<Record<Tape,AudioBuffer>>;/** Announcements by file name. */voices?:Map<string,AudioBuffer>;now():number;state?:SoundState};
/** `emu`: the train has no locomotive (a Vande Bharat), so it takes the horn of an electric multiple unit. */
export function createSound(emu=false,film?:Offline){
 const live=film?undefined:new AudioContext(),ctx:BaseAudioContext=film?.ctx??live!,clock=film?.now??(()=>ctx.currentTime),out=ctx.createGain(),limit=ctx.createDynamicsCompressor();out.gain.value=0;limit.threshold.value=-10;limit.ratio.value=8;out.connect(limit);limit.connect(ctx.destination);
 // Sounds from outside pass through the coach wall or cab before they reach the listener.
 const wall=ctx.createBiquadFilter();wall.type='lowpass';wall.frequency.value=1200;wall.Q.value=.3;wall.connect(out);
 const buffers={white:noiseBuffer(ctx,'white'),pink:noiseBuffer(ctx,'pink'),brown:noiseBuffer(ctx,'brown')};
 function bed(colour:keyof typeof buffers,type:BiquadFilterType,frequency:number,q:number,to:AudioNode=wall){const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=buffers[colour];s.loop=true;f.type=type;f.frequency.value=frequency;f.Q.value=q;g.gain.value=0;s.connect(f);f.connect(g);g.connect(to);s.start(0,Math.random()*4);return {f:f.frequency,g:g.gain};}
 function tone(type:OscillatorType,frequency:number,cut:number,to:AudioNode=wall){const o=ctx.createOscillator(),f=ctx.createBiquadFilter(),g=ctx.createGain();o.type=type;o.frequency.value=frequency;f.type='lowpass';f.frequency.value=cut;g.gain.value=0;o.connect(f);f.connect(g);g.connect(to);o.start();return {f:o.frequency,g:g.gain};}
 const rumble=bed('brown','lowpass',90,.5),roll=bed('pink','bandpass',400,.5),wind=bed('white','bandpass',650,.4),blower=bed('pink','bandpass',820,.8,out),brake=bed('white','bandpass',2700,18),other=bed('pink','bandpass',760,.5),boom=bed('brown','bandpass',150,.8),echo=bed('pink','bandpass',520,.6),crowd=bed('pink','bandpass',620,.9),voices=bed('pink','bandpass',1350,1.4);
 const hum=tone('triangle',100,500,out),motor=tone('sawtooth',60,900),whine=tone('triangle',180,2600),insects=tone('sine',4300,9000);
 const pulse=ctx.createOscillator(),depth=ctx.createGain();pulse.frequency.value=17;depth.gain.value=0;pulse.connect(depth);depth.connect(insects.g);pulse.start();
 const tapes:Partial<Record<Tape,AudioBuffer>>={};
 const load=(name:Tape)=>film?Promise.reject(new Error('not in films')):fetch(`/sounds/${name}.mp3`).then(r=>{if(!r.ok)throw new Error(`${name}: ${r.status}`);return r.arrayBuffer();}).then(b=>ctx.decodeAudioData(b)).then(b=>{tapes[name]=b;return b;});
 // A running loop: the end is blended into the start so it has no seam.
 function seamless(b:AudioBuffer){const d=b.getChannelData(0),skip=Math.floor(b.sampleRate*.08),fade=Math.floor(b.sampleRate*1.2),n=d.length-skip*2-fade,loop=ctx.createBuffer(1,n,b.sampleRate),l=loop.getChannelData(0);for(let i=0;i<n;i++){const t=i<fade?i/fade:1;l[i]=d[skip+i]*Math.sqrt(t)+(i<fade?d[skip+n+i]*Math.sqrt(1-t):0);}return loop;}
 type Run={g:AudioParam;rate:AudioParam};const runs:{coach?:Run;outside?:Run;tunnel?:Run;other?:Run}={};
 function run(loop:AudioBuffer,dest:AudioNode):Run{const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=loop;s.loop=true;g.gain.value=0;s.connect(g);g.connect(dest);s.start(0,Math.random()*loop.duration);return {g:g.gain,rate:s.playbackRate};}
 const missing=()=>{}; // without a recording the made sound simply stays
 // The coach and tunnel were recorded aboard, so they do not pass through the wall again.
 if(film){Object.assign(tapes,film.tapes);const t=film.tapes['run-tunnel'],o=film.tapes['run-outside'];if(t){const loop=seamless(t);runs.tunnel=run(loop,out);runs.coach=run(loop,wall);}if(o){const loop=seamless(o);runs.outside=run(loop,wall);runs.other=run(loop,wall);}}
 load('run-coach').then(b=>{runs.coach=run(seamless(b),out);}).catch(missing);load('run-tunnel').then(b=>{runs.tunnel=run(seamless(b),out);}).catch(missing);
 load('run-outside').then(b=>{const loop=seamless(b);runs.outside=run(loop,wall);runs.other=run(loop,wall);}).catch(missing);
 for(const name of ['joints',...(emu?['horn-emu']:['horn-engine','horn-long'])] as Tape[])load(name).catch(missing);
 const to=(p:AudioParam,v:number,t=.25)=>p.setTargetAtTime(v,clock(),t);
 function burst(at:number,frequency:number,q:number,level:number,length:number,type:'white'|'brown'='white'){const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=buffers[type];f.type='bandpass';f.frequency.value=frequency;f.Q.value=q;g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(level,at+.004);g.gain.exponentialRampToValueAtTime(.0001,at+length);s.connect(f);f.connect(g);g.connect(wall);s.start(at,Math.random()*4,length+.02);}
 function note(at:number,frequency:number,level:number,length:number,type:OscillatorType='sine',dest:AudioNode=wall,slide=frequency){const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(frequency,at);o.frequency.exponentialRampToValueAtTime(slide,at+length);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(level,at+Math.min(.03,length*.3));g.gain.exponentialRampToValueAtTime(.0001,at+length);o.connect(g);g.connect(dest);o.start(at);o.stop(at+length+.05);}
 let blown=film?.state?.blown??0,hornUntil=film?.state?.hornUntil??0;
 function horn(length=1.3){const tape=tapes[emu?'horn-emu':blown%2?'horn-long':'horn-engine'];
  if(tape){if(clock()<hornUntil)return;blown++;const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=tape;g.gain.value=(view==='passenger'?.75:view==='locomotive'?.6:.5)*(emu?1:1.45);s.connect(g);g.connect(view==='passenger'?wall:out);s.start(clock());hornUntil=clock()+tape.duration*.8;return;}
  const t=clock()+.02,f=ctx.createBiquadFilter(),g=ctx.createGain();f.type='lowpass';f.frequency.setValueAtTime(700,t);f.frequency.linearRampToValueAtTime(2100,t+.12);f.Q.value=.8;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(view==='passenger'?.10:.17,t+.09);g.gain.setValueAtTime(view==='passenger'?.10:.17,t+length);g.gain.linearRampToValueAtTime(0,t+length+.22);f.connect(g);g.connect(view==='passenger'?wall:out);
  for(const [hz,k] of [[311,1],[312.6,.6],[370,.9],[371.7,.5]] as const){const o=ctx.createOscillator(),q=ctx.createGain();o.type='sawtooth';o.frequency.setValueAtTime(hz*.95,t);o.frequency.linearRampToValueAtTime(hz,t+.12);o.frequency.setValueAtTime(hz,t+length);o.frequency.linearRampToValueAtTime(hz*.96,t+length+.2);q.gain.value=k;o.connect(q);q.connect(f);o.start(t);o.stop(t+length+.3);}}
 // Announcements do not pass through the coach wall, and the rest grows quieter under them.
 const talk=ctx.createGain(),duck=ctx.createGain();talk.gain.value=0;talk.connect(limit);out.disconnect();out.connect(duck);duck.connect(limit);
 const spoken=film?.voices??new Map<string,AudioBuffer>();let told=film?.state?.told??'',voice=film?.state?.voice,until=0;
 const fetched=(f:string)=>spoken.has(f)?Promise.resolve():fetch(`/voices/${f}`).then(r=>{if(!r.ok)throw new Error(f);return r.arrayBuffer();}).then(b=>ctx.decodeAudioData(b)).then(b=>{spoken.set(f,b);});
 /** Plays a chime and then the files one after another, as if begun at `from`, which may lie in the past. */
 function play(files:string[],from:number){
  const list=files.map(f=>spoken.get(f)).filter(b=>!!b),now=clock();let at=from+1.5;if(!list.length)return;
  if(from>now-.1)[784,659.3].forEach((f,i)=>note(Math.max(now,from)+.05+i*.38,f,.16,1.1,'sine',talk));
  for(const b of list){const late=Math.max(0,now-at);if(late<b.duration){const s=ctx.createBufferSource();s.buffer=b;s.connect(talk);s.start(Math.max(now,at),late);}at+=b.duration+.35;}
  if(at<=now)return;voice={files,from};until=at;duck.gain.setTargetAtTime(.42,Math.max(now,from),.2);duck.gain.setTargetAtTime(1,Math.max(now,at-.1),.5);
 }
 const announce=(files:string[])=>{if(film)play(files,clock());else void Promise.allSettled(files.map(fetched)).then(()=>{if(on&&ctx.state==='running')play(files,clock()+.02);});};
 if(voice)play(voice.files,clock()+voice.from);
 let view:View='passenger',on=false,{travelled,previous,wasStopped,nextCall,chimed}=film?.state??{travelled:0,previous:0,wasStopped:true,nextCall:0,chimed:false};
 return {ctx,output:limit,horn,state:():SoundState=>({travelled,previous,wasStopped,nextCall:nextCall-clock(),chimed,blown,hornUntil:hornUntil-clock(),told,...(voice&&until>clock()?{voice:{files:voice.files,from:voice.from-clock()}}:{})}),
  start(){on=true;void live?.resume();to(out.gain,.9,.3);to(talk.gain,1,.1);},
  stop(){on=false;to(out.gain,0,.08);to(talk.gain,0,.08);setTimeout(()=>{if(!on&&ctx.state==='running')void live?.suspend();},500);},
  update(dt:number,s:Scene){if(!on||!film&&ctx.state!=='running')return;view=s.view;
   const v=s.moving?s.speed:0,k=Math.min(1.2,v/100),inside=s.view==='passenger',cab=s.view==='locomotive',open=!inside&&!cab,quiet=1-Math.min(1,k*1.6),now=clock();
   to(talk.gain,inside?1:cab?.55:.8);
   // The next stop is announced once, shortly before it; after a jump back it can be heard again.
   if(s.next){if(s.next.in>SPEAK+60&&told===s.next.name)told='';if(s.moving&&s.next.in<SPEAK&&s.next.in>15&&told!==s.next.name&&now>=until){told=s.next.name;announce(s.next.files);}}
   to(wall.frequency,inside?1150:cab?2400:9000);
   // Recorded running sound, louder and a little higher with speed. What it replaces is turned down.
   const aboard=!!runs.coach&&!!runs.outside,made=aboard?.15:1,hush=aboard?.4:1,run=v>.5?Math.min(1.15,k)**.75:0,rate=.68+.34*k;
   if(runs.coach){to(runs.coach.g,(inside?1:cab?.55:0)*run*(1-.6*s.tunnel));to(runs.coach.rate,rate,.4);}
   if(runs.outside){to(runs.outside.g,(inside?.35:cab?.55:.8)*run);to(runs.outside.rate,rate,.4);}
   if(runs.tunnel){to(runs.tunnel.g,(inside?1.1:cab?1:.3)*run*s.tunnel,.15);to(runs.tunnel.rate,rate,.4);}
   if(runs.other){to(runs.other.g,(inside?1.5:cab?1:.9)*(s.moving?s.passing:0)**1.5,.12);to(runs.other.rate,.85+.25*s.passing,.12);}
   to(rumble.g,(inside?.52:cab?.44:.32)*Math.sqrt(k)*made);to(rumble.f,70+130*k);to(roll.g,(inside?.42:cab?.34:.46)*k*made);to(roll.f,280+620*k);to(wind.g,(open?.07:cab?.07:.03)*k*k*hush);to(wind.f,500+600*k);
   to(blower.g,cab?.11:0);to(hum.g,cab?.035:0);const pull=(v>.5?.45+.55*(1-Math.min(1,k)):0)*hush;to(motor.g,(cab?.040:open?.030:.010)*pull);to(motor.f,42+v*2.1,.12);to(whine.g,(cab?.022:open?.016:.005)*pull);to(whine.f,170+v*8.6,.12);
   to(other.g,(inside?.55:cab?.38:.40)*(s.moving?s.passing:0)**1.5*(runs.other?.1:1),.12);to(other.f,520+520*s.passing,.12);
   to(boom.g,(inside?.75:cab?.60:.5)*Math.sqrt(k)*Math.max(s.tunnel,s.bridge*.55),.18);to(boom.f,s.bridge>s.tunnel?105:150,.2);to(echo.g,(inside?.42:cab?.32:.34)*k*s.tunnel*(runs.tunnel?.2:1),.18);
   const slowing=(previous-v)/Math.max(dt,.001);previous+=(v-previous)*Math.min(1,dt*2);to(brake.g,v>1&&v<30&&slowing>.05?.16*(1-v/30):0,.3);
   const people=s.station*(.35+.65*quiet)*(inside?.75:cab?.45:1);to(crowd.g,people*(.34+.15*Math.sin(now*1.7)*Math.sin(now*.63)),.4);to(voices.g,people*(.14+.12*Math.sin(now*3.1)*Math.sin(now*1.27)),.2);
   const cricket=s.night&&!s.urban?(open?.010:inside?.008:.003)*(.3+.7*quiet):0;to(insects.g,cricket*.5);to(depth.gain,cricket*.5);
   // Wheels over rail joints: ta-tak, ta-tak.
   if(v>4){const ms=v/3.6;travelled+=ms*dt;if(travelled>JOINT){travelled%=JOINT;const level=(inside?1.7:cab?1.1:.8)*(.45+.55*Math.min(1,k));for(const d of WHEELS){const at=now+.03+d/ms,clacks=tapes.joints;if(clacks){const c=ctx.createBufferSource(),g=ctx.createGain();c.buffer=clacks;c.playbackRate.value=.92+Math.random()*.16;g.gain.value=level*.34;c.connect(g);g.connect(wall);c.start(at,Math.floor(Math.random()*CLACKS)*CLACK+.02,CLACK-.03);continue;}note(at,175,level*.17,.12,'sine',wall,70);burst(at,420,1,level*.75,.07);burst(at,1150,1.2,level*.6,.04);}}}
   if(now>nextCall){nextCall=now+.6+Math.random()*2.6;if(!s.night&&!s.urban&&quiet>.15&&!cab){const base=2300+Math.random()*2200,n=2+Math.floor(Math.random()*4);for(let i=0;i<n;i++)note(now+.05+i*.13,base*(1+.1*Math.random()),.020*quiet*(open?1:.8),.10,'sine',wall,base*(.8+Math.random()*.5));}}
   if(s.stopped&&!chimed&&s.station>.6){chimed=true;[659.3,523.3,587.3,392].forEach((f,i)=>{note(now+.9+i*.42,f,.13,.9,'sine',wall);note(now+.9+i*.42,f*2,.018,.6,'sine',wall);});}
   if(!s.stopped&&v>1)chimed=false;if(wasStopped&&!s.stopped&&v>.5)horn();wasStopped=s.stopped||v<=.5;
  },
  dispose(){on=false;void live?.close();}};
}
export type Sound=ReturnType<typeof createSound>;
