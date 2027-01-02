import assert from 'node:assert/strict';
import {fly,narrowAt,LAP,SLOT} from '../src/engine/world/drone';
import {lastTrack} from '../src/engine/world/corridor';
import {stationGap} from '../src/engine/world/stations';
import {poseAtMeters} from '../src/engine/railway/geography';
import {tunnelAt} from '../src/engine/railway/structures';
/** Flies the FPV drone along a stretch of line at every moment of its lap, and checks that it touches nothing. Returns how many spots were in a tunnel or under a bridge. */
export function checkFlight(from:number,to:number,height:(x:number,z:number)=>number,step=61):number{
 let tight=0,t=0;
 for(let nose=from;nose<to;nose+=step){t+=LAP/17.3;const f=fly(t,nose),m=nose+f.along,at=`${JSON.stringify(f)} with the nose at ${nose.toFixed(0)}`;
  assert.ok(Object.values(f).every(Number.isFinite),at);
  if(narrowAt(m)){tight++;assert.ok(Math.abs(f.side-SLOT)<.02&&Math.abs(f.y-3.25)<.15,`not between the tracks: ${at}`);}
  // Trains, masts and wires on any track, from the left row of masts to the right one.
  else if(f.side>-4.4&&f.side<lastTrack(m)+4.4&&f.y<9.2)assert.ok(Math.abs(f.side-SLOT)<.35,`among the trains: ${at}`);
  if(stationGap(m)<150&&!f.slot)assert.ok(f.y>15,`too low over a station: ${at}`);
  if(f.slot>0&&f.slot<.6||tunnelAt(m))continue;
  const p=poseAtMeters(m),g=height(p.x+Math.cos(p.heading)*f.side,p.z-Math.sin(p.heading)*f.side)-p.y;if(f.slot>=.6)assert.ok(f.y>g+1.5,`in the ground (${g.toFixed(1)}): ${at}`); // elsewhere the scene lifts it over the land
 }
 return tight;
}
