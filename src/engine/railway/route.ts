import {chosen,train,lineId,region,inGhats,inCity} from './active';
export type RoutePoint={name:string;km:number;kind:'origin'|'reference'|'destination';unsure?:boolean};
const deccan:RoutePoint[]=[
    {name:'Pune Junction',km:0,kind:'origin'},
    {name:'Lonavala',km:64,kind:'reference'},
    {name:'Khandala',km:69,kind:'reference'},
    {name:'Karjat',km:92,kind:'reference'},
    {name:'Kalyan',km:138,kind:'reference'},
    {name:'Dadar',km:183,kind:'reference'},
    {name:'Mumbai CSMT',km:192,kind:'destination'}
];
const total=chosen?chosen.file.length/1000:192;
/** Distance of a mapped station from the start, along the mapped track. */
export const stationKm=(map:string)=>{const s=chosen!.file.stations.find(s=>s[1]===map);if(!s)throw new Error('No station '+map);return s[0]/1000;};
const points:RoutePoint[]=chosen?chosen.info.halts.map((h,i,all)=>({name:h.name,km:i===0?0:i===all.length-1?total:stationKm(h.map),kind:i===0?'origin':i===all.length-1?'destination':'reference',unsure:h.unsure})):deccan;
export const route={number:train.number,name:train.name,distance:total,points};
export const clampKm = (km:number) => Math.max(0,Math.min(route.distance,Number.isFinite(km)?km:0));
export function currentLeg(km:number) {
  const d=clampKm(km);
  const next=route.points.findIndex(p=>p.km>d);
  const index=next<0?route.points.length-1:Math.max(0,next-1);
  return {from:route.points[index],to:route.points[Math.min(index+1,route.points.length-1)],complete:d===route.distance};
}
export function landscape(km:number) {
  if(!chosen)return km>=60 && km<100 ? 'Western Ghats' : km>=138 || km<8 ? 'Urban corridor' : 'Deccan countryside';
  if(inCity(km))return 'Urban corridor';
  if(region){const start=chosen.info.back?total-km:km,from=(map:string)=>{const s=stationKm(map);return start>=(chosen!.info.back?total-s:s);};
    if(region==='kerala')return from('Thiruvananthapuram North')?'Kerala coast':from('Kollam Junction')?'Kollam coast':from('Karunagapalli railway station')?'Ashtamudi backwaters':from('Kumbalam')?'Alappuzha backwaters':from('Shoranur Junction')?'Kerala midlands':from('Tirunnavaya')?'Bharathapuzha valley':'Malabar coast';
    return region==='kashmir'?from('Qazigund')?'Kashmir valley':from('Sangaldan')?'Pir Panjal range':from('Udhampur')?'Chenab hills':'Jammu hills':from('Pamban')?'Rameswaram island':from('Uchippuli')?'Palk Strait coast':'Tamil plains';}
  if(lineId==='11003')return inGhats(km)?'Konkan hills':'Konkan coast';
  if(inGhats(km))return lineId==='18048'?'Braganza Ghat':'Western Ghats';
  if(lineId==='18048'){const m=chosen.info.back?total-km:km;return m<46?'Goa plain':m<62?'Goa foothills':m<150?'Western Ghats':'Dharwad plateau';}
  const past=(map:string)=>chosen!.file.stations.some(s=>s[1]===map&&(chosen!.info.back?km<=s[0]/1000:km>=s[0]/1000)),has=(map:string)=>chosen!.file.stations.some(s=>s[1]===map);
  if(has('Karjat')&&!past('Karjat')||has('Kasara')&&!past('Kasara'))return 'Konkan plain';
  if(lineId==='12135'&&past('Badnera Junction'))return 'Vidarbha';
  if(past('Nandgaon'))return 'Tapi valley';
  if(lineId==='20670'&&past('Belagavi'))return 'Belagavi hills';
  if(lineId==='11001'&&past('Kinwat'))return 'Vidarbha';
  if(past('Chhatrapati Sambhajinagar'))return 'Marathwada';
  return 'Deccan plateau';
}
