import assert from 'node:assert/strict';
import {fly,narrowAt,below,createPilot,LAP,SLOT} from '../src/engine/world/drone';
import {lastTrack} from '../src/engine/world/corridor';
import {stationGap} from '../src/engine/world/stations';
import {poseAtMeters} from '../src/engine/railway/geography';
import {tunnelAt,focusOf} from '../src/engine/railway/structures';
/** Flies the FPV drone along a stretch of line at every moment of its lap, and checks that it touches nothing. Returns how many spots were in a tunnel or under a bridge. */
export function checkFlight(from:number,to:number,height:(x:number,z:number)=>number,step=61):number{
 let tight=0,t=0;assert.ok(below.length);
 for(let nose=from;nose<to;nose+=step){t+=LAP/17.3;check(fly(t,nose),nose);}
 // The same with the pilot choosing, at the speed of a fast replay, in steps of a slow device.
 const pilot=createPilot();let rides=0;for(let nose=from;nose<to;nose+=12){const f=pilot.step(.1,nose,true);if(f.ride===1)rides++;check(f,nose);}
 assert.ok(rides>20,'it never rode through the coach');return tight;
 function check(f:ReturnType<typeof fly>,nose:number){const m=nose+f.along,at=`${JSON.stringify(f)} with the nose at ${nose.toFixed(0)}`;
  assert.ok(Object.values(f).every(Number.isFinite),at);
  if(f.ride>0){ // between the tracks, or inside the coach, whose doors are 9.72 or 9.9 m from its middle
   const z=f.along+32.2,x=f.side;if(f.ride<1){assert.ok(f.y>9.2||x<-4.4||x>lastTrack(m)+4.4||Math.abs(x-SLOT)<.3&&f.y>2.3,at);return;}assert.ok(f.y>1.7&&f.y<3.6,at);assert.ok(x>-.3&&x<2.6,at);if(x>1.72)return;
   if(x>1.38)assert.ok(Math.min(Math.abs(Math.abs(z)-9.72),Math.abs(Math.abs(z)-9.9))<.36,`through the wall: ${at}`);else if(Math.abs(z)<9.25)assert.ok(Math.abs(x)<.36,`into the seats: ${at}`);else assert.ok(Math.abs(z)<11.2,at);return;}
  if(f.under>.6){const b=below.find(b=>nose>b.from-260&&nose<b.to+260)!;assert.ok(f.y<17,at);
   // Crossing below the Chenab: under the crown of the arch only.
   if(f.side>-5.5&&f.side<lastTrack(m)+5.5&&f.y<9.2)assert.ok(b.known==='chenab'&&f.y<-24&&Math.abs(nose+20-focusOf(b))<60,`under the deck: ${at}`);return;}
  if(narrowAt(m)){tight++;assert.ok(Math.abs(f.side-SLOT)<.02&&Math.abs(f.y-3.25)<.15,`not between the tracks: ${at}`);}
  // Trains, masts and wires on any track, from the left row of masts to the right one.
  else if(f.side>-4.4&&f.side<lastTrack(m)+4.4&&f.y<9.2)assert.ok(Math.abs(f.side-SLOT)<.35,`among the trains: ${at}`);
  if(stationGap(m)<150&&!f.slot)assert.ok(f.y>15,`too low over a station: ${at}`);
  if(f.slot>0&&f.slot<.6||tunnelAt(m))return;
  const p=poseAtMeters(m),g=height(p.x+Math.cos(p.heading)*f.side,p.z-Math.sin(p.heading)*f.side)-p.y;if(f.slot>=.6)assert.ok(f.y>g+1.5,`in the ground (${g.toFixed(1)}): ${at}`); // elsewhere the scene lifts it over the land
 }
}
