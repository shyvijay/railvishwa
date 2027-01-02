import assert from 'node:assert/strict';
import {fly,narrowAt,cablesAt,orbits,orbitPose,settle,createPilot,FIGURES,LASTS,LENGTH,SLOT,type Flight} from '../src/engine/world/drone';
import {lastTrack} from '../src/engine/world/corridor';
import {stationGap} from '../src/engine/world/stations';
import {poseAtMeters} from '../src/engine/railway/geography';
import {tunnelAt,bridgeAt} from '../src/engine/railway/structures';
/** Flies every figure of the FPV drone along a stretch of line, and the pilot's own programme, and checks that it touches nothing. Returns how many spots were in a tunnel or under a bridge. */
export function checkFlight(from:number,to:number,height:(x:number,z:number)=>number,step=61):number{
 const pilot=createPilot([from-260,to+600]);let tight=0,t=0;assert.ok(orbits.length);
 for(const f of FIGURES)if(f!=='ride'){t=0;for(let nose=from+LENGTH;nose<to;nose+=step*3){t+=LASTS[f]/17.3;const u=t%LASTS[f];check(fly(f,u,nose,t),nose,f);}}
 // The orbit over every bridge, from the engine's arrival until the last coach has left.
 for(const o of orbits)for(let nose=Math.max(from,o.b.from-100);nose<Math.min(to,o.b.to+LENGTH);nose+=step/2){t+=.43;const f=settle(orbitPose(o,t,nose),nose,t);check(f,nose,`orbit at ${o.b.from}`);assert.ok(f.slot<.35||nose>o.b.to+LENGTH-60,`orbit at ${o.b.from} gives way: ${f.slot}`);}
 // The pilot choosing, at the speed of a fast replay, in steps of a slow device.
 let rides=0,on=false;for(let nose=from;nose<to;nose+=12){const f=pilot.step(.1,nose,true);if(f.ride===1&&!on)rides++;on=f.ride===1;check(f,nose,pilot.figure());}
 const calm=createPilot();for(let nose=from;nose<to;nose+=step)check(calm.step(.1,nose,true,true),nose,'calm');
 assert.ok(rides<2,`went inside ${rides} times`);return tight;
 function check(f:Flight,nose:number,name:string){const m=nose+f.along,at=`${name} ${JSON.stringify(f)} with the nose at ${nose.toFixed(0)}`;
  assert.ok(Object.values(f).every(Number.isFinite),at);
  if(f.ride>0){ // between the tracks, or inside the coach, whose doors are 9.72 m from its middle
   const z=f.along+32.2,x=f.side;if(f.ride<1){assert.ok(f.y>9.2||x<-4.4||x>lastTrack(m)+4.4||Math.abs(x-SLOT)<.3&&f.y>2.3,at);return;}assert.ok(f.y>1.7&&f.y<3.6,at);assert.ok(x>-.3&&x<2.6,at);if(x>1.72)return;
   if(x>1.38)assert.ok(Math.abs(Math.abs(z)-9.72)<.25,`through the wall: ${at}`);else if(Math.abs(z)<9.25)assert.ok(Math.abs(x)<.36,`into the seats: ${at}`);else assert.ok(Math.abs(z)<11.2,at);return;}
  if(name!=='calm'&&bridgeAt(m)?.known==='anji'&&!tunnelAt(m)){assert.ok(Math.abs(f.side-SLOT)>15||Math.abs(f.side-SLOT)<.35&&f.y<19||f.y>cablesAt(m)*.97-1,`into the cables: ${at}`);return;}
  if(narrowAt(m)&&!narrowAt(m,true)&&f.y>5)assert.ok(f.y>17.4,`into an overpass: ${at}`);
  else if(narrowAt(m)){tight++;assert.ok(Math.abs(f.side-SLOT)<.02&&Math.abs(f.y-3.25)<.15,`not between the tracks: ${at}`);}
  // Trains, masts and wires on any track, from the left row of masts to the right one.
  else if(f.side>-4.4&&f.side<lastTrack(m)+4.4&&f.y<9.2)assert.ok(Math.abs(f.side-SLOT)<.35||behind(f),`among the trains: ${at}`);
  if(stationGap(m)<150&&!f.slot)assert.ok(f.y>15,`too low over a station: ${at}`);
  if(f.slot>0&&f.slot<.6||tunnelAt(m))return;
  const p=poseAtMeters(m),g=height(p.x+Math.cos(p.heading)*f.side,p.z-Math.sin(p.heading)*f.side)-p.y;if(f.slot>=.6)assert.ok(f.y>g+1.5,`in the ground (${g.toFixed(1)}): ${at}`); // elsewhere the scene lifts it over the land
 }
}
/** On the train's own track under the wires, behind the last coach. */
const behind=(f:Flight)=>f.along<-LENGTH-4&&f.y>1.5&&f.y<4.6&&f.side>-.7&&f.side<SLOT+.35;
