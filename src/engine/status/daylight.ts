import type {Lighting} from '../cinematic/atmosphere';
const rad=Math.PI/180;
/** Approximate solar elevation in degrees (good to about half a degree). */
export function sunElevation(epochMs:number,lat:number,lon:number){
  const d=epochMs/86400000-10957.5,g=(357.529+.98560028*d)*rad,q=280.459+.98564736*d;
  const L=(q+1.915*Math.sin(g)+.02*Math.sin(2*g))*rad,e=23.439*rad;
  const ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),dec=Math.asin(Math.sin(e)*Math.sin(L));
  const hour=((18.697374558+24.06570982441908*d)*15+lon)*rad-ra;
  return Math.asin(Math.sin(lat*rad)*Math.sin(dec)+Math.cos(lat*rad)*Math.cos(dec)*Math.cos(hour))/rad;
}
export function lightingFor(elevation:number):Lighting{return elevation>9?'day':elevation>-.8?'sunset':elevation>-8?'blue':'night';}
