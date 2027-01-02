import test from 'node:test';
import assert from 'node:assert/strict';
import {courseAt} from '../src/engine/world/world';
import {BEND_FROM,BEND_STEP} from '../src/engine/world/look';
import {poseAtMeters,relativePose,totalGeometryM} from '../src/engine/railway/geography';
// Light from the windows is drawn beside the track. It must follow the train round every curve, not run straight on.
test('the course given to the shaders follows the curves under the train',()=>{
 const x=new Float32Array(16),y=new Float32Array(16),off:number[]=[];let bent=0;
 for(let m=1500;m<totalGeometryM-1000;m+=613){courseAt(m,x,y);const o=poseAtMeters(m);
  for(let back=20;back<520;back+=23){const q=relativePose(poseAtMeters(m-back),o),s=(q.z-BEND_FROM)/BEND_STEP,i=Math.floor(s),f=s-i,cubic=(v:Float32Array)=>{const d=v[i+1]-v[i],a=(v[i+1]-v[i-1])/2,b=(v[i+2]-v[i])/2;return v[i]+f*(a+f*(3*d-2*a-b+f*(a+b-2*d)));};
   if(i<1||i>13||Math.abs(q.yaw)>1)break; // a line that doubles back cannot be described this way
   bent=Math.max(bent,Math.abs(q.x));off.push(Math.abs(cubic(x)-q.x)*Math.cos(q.yaw));}}
 off.sort((a,b)=>a-b);assert.ok(bent>40,'no curves tested');const most=off[Math.floor(off.length*.99)];assert.ok(most<.6,`off by ${most} m`);assert.ok(off.at(-1)!<2.5,`at worst off by ${off.at(-1)} m`);
});
