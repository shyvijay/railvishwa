export const route = {
  number: '12124', name: 'Deccan Queen', distance: 192,
  points: [
    {name:'Pune Junction',km:0,kind:'origin'},
    {name:'Lonavala',km:64,kind:'reference'},
    {name:'Khandala',km:69,kind:'reference'},
    {name:'Karjat',km:92,kind:'reference'},
    {name:'Kalyan',km:138,kind:'reference'},
    {name:'Dadar',km:183,kind:'reference'},
    {name:'Mumbai CSMT',km:192,kind:'destination'}
  ]
} as const;
export const clampKm = (km:number) => Math.max(0,Math.min(route.distance,Number.isFinite(km)?km:0));
export function currentLeg(km:number) {
  const d=clampKm(km);
  const next=route.points.findIndex(p=>p.km>d);
  const index=next<0?route.points.length-1:Math.max(0,next-1);
  return {from:route.points[index],to:route.points[Math.min(index+1,route.points.length-1)],complete:d===route.distance};
}
export function landscape(km:number) {
  return km>=60 && km<100 ? 'Western Ghats' : km>=138 || km<8 ? 'Urban corridor' : 'Deccan countryside';
}
