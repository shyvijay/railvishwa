import {NAMES} from '../railway/names';
import {chosen,train} from '../railway/active';
import {stationNow} from '../status/station';
import {clockText} from '../status/timetable';
import type {TrainStatus} from '../status/status';
const STATE={stopped:'Stopped here',arriving:'Arriving',leaving:'Leaving',crossing:'Crossing, no stop',bridge:'Crossing the bridge',tunnel:'In the tunnel',beside:''},FONT='Arial,Helvetica,"Noto Sans Devanagari",sans-serif';
export const CREDIT=`Simulation from the timetable, not real footage. Map data © OpenStreetMap contributors${chosen?', Overture Maps':''}`;
/** Writes the station board and the train's status onto a frame. The line at the bottom is always there: the map data asks for the credit. */
export function caption(g:CanvasRenderingContext2D,w:number,h:number,s:TrainStatus,time:number,words:boolean,fog:boolean){
 const u=Math.min(w,h)/720,text=(t:string,x:number,y:number,size:number,colour:string,align:CanvasTextAlign='left',weight=400,max?:number)=>{g.font=`${weight} ${size*u}px ${FONT}`;g.fillStyle=colour;g.textAlign=align;g.textBaseline='alphabetic';g.fillText(t,x,y,max);return Math.min(max??Infinity,g.measureText(t).width);};
 g.save();
 if(words){
  const at=stationNow(s);if(at){const [mr,,en]=NAMES[at.name]??['','',at.name.toUpperCase()],small=at.state==='stopped'?s.departs!==null?`Stopped, departs ${clockText(s.departs)}`:'Arrived':at.note??STATE[at.state];
   g.font=`700 ${26*u}px ${FONT}`;const bw=Math.min(w*.8,Math.max(g.measureText(en).width,mr?g.measureText(mr).width:0)+56*u),bh=(mr?82:50)*u,x=(w-bw)/2,y=26*u;
   g.fillStyle='#f4c91d';g.fillRect(x,y,bw,bh);g.strokeStyle='#14140f';g.lineWidth=2.5*u;g.strokeRect(x+4*u,y+4*u,bw-8*u,bh-8*u);
   if(mr)text(mr,w/2,y+35*u,25,'#14140f','center',700,bw-20*u);text(en,w/2,y+bh-16*u,26,'#14140f','center',700,bw-20*u);
   g.font=`400 ${19*u}px ${FONT}`;const sw=g.measureText(small).width+24*u;g.fillStyle='#111c18e6';g.fillRect((w-sw)/2,y+bh+8*u,sw,30*u);text(small,w/2,y+bh+30*u,19,'#fff','center');}
  const lines=[`${train.number} ${train.name}`,s.phase==='arrived'?`Arrived at ${s.at!.name}`:s.at?`At ${s.at.name}`:`Next stop ${s.next!.name}`,`${clockText(time)}   ${Math.round(s.speed)} km/h   ${s.km.toFixed(1)} km from ${train.from}`],x=24*u,top=h-150*u;
  g.font=`700 ${24*u}px ${FONT}`;let bw=g.measureText(lines[0]).width;g.font=`400 ${20*u}px ${FONT}`;bw=Math.min(w-48*u,Math.max(bw,...lines.slice(1).map(l=>g.measureText(l).width))+36*u);
  g.fillStyle='#111c18d9';g.fillRect(x,top,bw,104*u);g.fillStyle='#c8ee79';g.fillRect(x,top,4*u,104*u);
  text(lines[0],x+18*u,top+32*u,24,'#fff','left',700,bw-30*u);text(lines[1],x+18*u,top+61*u,20,'#fff','left',400,bw-30*u);text(lines[2],x+18*u,top+89*u,20,'#d5dfd5','left',400,bw-30*u);
 }
 g.shadowColor='#000';g.shadowBlur=4*u;text(CREDIT+(fog?'. Fog added for effect':''),w-16*u,h-14*u,14,'#fff','right',400,w-32*u);
 g.restore();
}
