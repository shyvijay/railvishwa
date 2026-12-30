import {clampKm, route} from '../railway/route';
export function speedAt(km:number) {
  if(km>=route.distance)return 0;
  const base=km>=60&&km<100?48:km>=138?70:105;
  return Math.max(0,Math.min(base,20+km*10,Math.max(7,(route.distance-km)*18)));
}
export function advance(km:number,seconds:number,multiplier:number,playing:boolean){
  if(!playing)return clampKm(km);
  return clampKm(km+speedAt(km)*Math.max(0, Math.min(1,seconds))*multiplier/3600);
}
