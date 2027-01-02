import {stationMeters} from './stations';
import {tunnelAt,bridgeAt} from '../railway/structures';
import {lastTrack} from './corridor';
import {random} from './noise';
// The yards on both sides of a major station, where the town meets the railway: taxi and auto ranks, buses, scooters,
// stalls and people. Generated, not surveyed. Distances run outwards from the outermost track.
const MAJOR=/^(Madurai Junction|Jammu Tawi|Dadar|Thane|Kalyan|Pune|Shivajinagar|Chinchwad|Nagpur|Srinagar|Panvel|Nashik|Solapur|Belagavi|Hubballi|Dharwad|Chhatrapati Sambhajinagar|Sambhajinagar|Nanded|Hazur Sahib|Kolhapur|Shri Chatrapati|Sangli|Miraj|Ahmadnagar|Akola|Jalgaon|Bhusaval|Dhule|Latur|Bidar|Badnera|Wardha|Satara|Karad|Jalna|Parbhani|Chandrapur|Ballarshah|Balharshah|Adilabad|Manmad|Daund|Lonavala|Igatpuri|Karjat|Kurduvadi|Ratnagiri|Chiplun|Khed|Kudal|Sawantwadi|Roha|Kankavali|Shegaon|Ramanathapuram|Rameswaram|Katra|Shri Mata|Banihal|Anantnag|Chalisgaon|Purna)/;
/** The yard lies between these two distances; the road beside the line runs through it. */
export const YARD:[number,number]=[17.6,49];
/** Half its length along the line. */
export const YARD_HALF=76;
export type Yard={name:string;m:number;/** 1 for the largest towns. */size:number};
const LARGE=/Dadar|Thane|Kalyan|^Pune|Nagpur|Nashik|Solapur|Sambhajinagar|Kolhapur|Belagavi|Hubballi|Madurai|Jammu|Panvel|Nanded|Akola|Jalgaon|Shivajinagar|Chinchwad/;
export const yards:Yard[]=stationMeters.filter(s=>MAJOR.test(s.name)&&!/CSMT|Chord/.test(s.name)&&[-150,-75,0,75,150].every(d=>!tunnelAt(s.m+d,10)&&!bridgeAt(s.m+d,10))).map(s=>({name:s.name,m:s.m,size:LARGE.test(s.name)?1:.6}));
const nearest=(m:number)=>{let best:Yard|undefined,least=900;for(const y of yards){const d=Math.abs(y.m-m);if(d<least){least=d;best=y;}}return best;};
/** How much wider than usual the level ground beside the line is, for a yard. */
export function yardAt(m:number){const y=nearest(m);if(!y)return 0;const d=Math.abs(y.m-m);return d<YARD_HALF+8?44:d<YARD_HALF+48?44*(1-(d-YARD_HALF-8)/40):0;}
export const inYard=(m:number,out:number,by=0)=>{const y=nearest(m);return !!y&&Math.abs(y.m-m)<YARD_HALF+by&&out<YARD[1]+by;};
/** 0 to 1: how close a place on the line is to the middle of a busy town. */
export const core=(m:number)=>{const y=nearest(m);return y?y.size*Math.max(0,1-Math.abs(y.m-m)/900):0;};
/** The yard floor above the track datum. */
export const YARD_FLOOR=-.43;
export type Parked={kind:'auto'|'taxi'|'car'|'bus'|'bike'|'stall'|'lamp'|'tree';m:number;side:number;/** Turn from the direction of the line; fronts are at local -z. */turn:number;seed:number};
/** Everything that stands in one yard. Pure, so tests can check that nothing overlaps. */
export function parkedAt(y:Yard):Parked[]{
 const out:Parked[]=[],r=random(Math.round(y.m),7,1501),R=lastTrack(y.m);
 for(const e of [-1,1]){const put=(kind:Parked['kind'],along:number,d:number,turn:number)=>out.push({kind,m:y.m+along,side:e>0?R+d:-d,turn:e>0?turn:-turn,seed:Math.floor(r()*1e6)}),full=(k:number)=>r()<k*(.6+.4*y.size);
  // Along the footpath: stalls. Beyond the road: autos nose to tail, taxis, cars and scooters in bays, and buses at the far side.
  for(let a=-66;a<=66;a+=16.5)if(Math.abs(a)>10&&full(.7))put('stall',a,20.4,Math.PI/2);
  for(let a=-71;a<-14;a+=3.3)if(full(.94))put('auto',a,33.2,0);for(let a=-71;a<-14;a+=3.3)if(full(.8))put('auto',a,35.4,0);
  for(let a=-9;a<30;a+=2.5)if(full(.86))put(r()<.55?'taxi':'car',a,34.8,Math.PI/2);
  for(let a=36;a<73;a+=.95)if(full(.84))put('bike',a,33.0,Math.PI/2);for(let a=36;a<73;a+=.95)if(full(.7))put('bike',a,36.0,-Math.PI/2);
  for(let a=-62;a<66;a+=13)if(full(.66))put('bus',a,45.2,0);
  for(const a of [-74,-44,-12,33,74])put('lamp',a,32.2,Math.PI/2);for(const a of [-74,-52,-30,-8,14,36,58,74])put('tree',a,48,0);}
 return out;
}
/** Where people walk up and down a yard, measured outwards. */
export const PATHS=[19.2,22.6,31.2,38.6];
/** Where people wait, buy and talk in a yard: [along the line, outwards, turn, seed]. */
export function waitingAt(y:Yard,low:boolean){
 const r=random(Math.round(y.m),11,1503),out:{m:number;side:number;turn:number;seed:number;figure:number}[]=[],R=lastTrack(y.m),many=Math.round((low?50:130)*y.size),busy=parkedAt(y);
 for(const e of [-1,1])for(let n=0,tries=0;n<many&&tries<many*6;tries++){const q=r(),a=(r()*2-1)*70,d=q<.55?19.9+r()*2:39.3+r()*3.4,group=1+Math.floor(r()*3);
  for(let g=0;g<group&&n<many;g++){const m=y.m+a+(r()-.5)*2.2,o=d+(r()-.5)*1.1,side=e>0?R+o:-o;if(PATHS.some(w=>Math.abs(o-w)<.75)||busy.some(b=>Math.abs(b.side-side)<(b.kind==='bus'?1.8:b.kind==='stall'?1.35:b.kind==='auto'?1.1:b.kind==='bike'?.9:1.9)&&Math.abs(b.m-m)<(b.kind==='bus'?5.6:b.kind==='stall'?1.9:b.kind==='auto'?1.7:b.kind==='bike'?.45:1.1))||out.some(p=>Math.hypot(p.m-m,p.side-side)<.6))continue;n++;out.push({m,side,turn:r()*6.283,seed:Math.floor(r()*1e6),figure:Math.floor(r()*4)});}}
 return out;
}
