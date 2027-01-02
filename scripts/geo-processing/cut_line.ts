// Cuts the first part of a built line into a line of its own, for a train that runs only that far:
//   npx tsx scripts/geo-processing/cut_line.ts 22225 "Pune Junction" 12123
// Track, heights and relief are copied unchanged, so the source and licence stay those of the longer line.
import fs from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import type {LineFile} from '../../src/engine/railway/choice';
const [from,station,to]=process.argv.slice(2),at=(name:string)=>new URL('../../public/routes/'+name,import.meta.url);
const file=JSON.parse(fs.readFileSync(at(from+'.json'),'utf8')) as LineFile,end=file.stations.find(s=>s[1]===station)![0];
const points:number[]=[],path:[number,number][]=[];let x=0,z=0,run=0;
for(let i=0;i<file.points.length;i+=2){
 let dx=file.points[i],dz=file.points[i+1];const step=i?Math.hypot(dx,dz)/10:0;
 if(run+step>=end){const part=(end-run)/step;dx=Math.round(dx*part);dz=Math.round(dz*part);}
 points.push(dx,dz);x+=dx/10;z+=dz/10;path.push([x,z]);run+=step;if(run>=end)break;
}
// Keep the relief tiles within reach of the shorter line: the same reaches as build_lines.py.
const raw=gunzipSync(fs.readFileSync(at(from+'.bin'))),n=raw.length/2,T=32*32,low:Buffer[]=[],high:Buffer[]=[];let tile=0;
const grids=file.grids.map(({step,tiles},g)=>{
 const size=step*32,reach=g?16500:2400,kept:number[]=[];
 for(let k=0;k<tiles.length;k+=2,tile++){
  const cx=(tiles[k]+.5)*size,cz=(tiles[k+1]+.5)*size;
  if(!path.some(([px,pz])=>Math.hypot(Math.max(0,Math.abs(cx-px)-size/2),Math.max(0,Math.abs(cz-pz)-size/2))<reach))continue;
  kept.push(tiles[k],tiles[k+1]);low.push(raw.subarray(tile*T,tile*T+T));high.push(raw.subarray(n+tile*T,n+tile*T+T));
 }
 return {step,tiles:kept};
});
const out={...file,length:end,points,stations:file.stations.filter(s=>s[0]<=end),tunnels:file.tunnels.filter(t=>t[1]<=end),bridges:file.bridges.filter(b=>b[1]<=end),profile:file.profile.slice(0,Math.floor(end/100)+1),grids};
fs.writeFileSync(at(to+'.json'),JSON.stringify(out));fs.writeFileSync(at(to+'.bin'),gzipSync(Buffer.concat([...low,...high]),{level:9}));
console.log(to,`${end/1000} km`,path.length,'points',out.stations.length,'stations',grids.map(g=>g.tiles.length/2).join(' + '),'relief tiles');
