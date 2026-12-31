export type Lighting='day'|'sunset'|'blue'|'night';
/** Degrees. Azimuth is clockwise from north. */
export type Sun={elevation:number;azimuth:number};
const rad=Math.PI/180;
/** Approximate position of the sun (good to about half a degree). */
export function sunPosition(epochMs:number,lat:number,lon:number):Sun{
  const d=epochMs/86400000-10957.5,g=(357.529+.98560028*d)*rad,q=280.459+.98564736*d;
  const L=(q+1.915*Math.sin(g)+.02*Math.sin(2*g))*rad,e=23.439*rad;
  const ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),dec=Math.asin(Math.sin(e)*Math.sin(L));
  const hour=((18.697374558+24.06570982441908*d)*15+lon)*rad-ra;
  const elevation=Math.asin(Math.sin(lat*rad)*Math.sin(dec)+Math.cos(lat*rad)*Math.cos(dec)*Math.cos(hour))/rad;
  const azimuth=Math.atan2(-Math.cos(dec)*Math.sin(hour),Math.sin(dec)*Math.cos(lat*rad)-Math.cos(dec)*Math.sin(lat*rad)*Math.cos(hour))/rad;
  return {elevation,azimuth:(azimuth+360)%360};
}
/** Fixed suns for the Light menu. */
export const PRESET:Record<Lighting,Sun>={day:{elevation:42,azimuth:205},sunset:{elevation:4,azimuth:256},blue:{elevation:-4.2,azimuth:262},night:{elevation:-22,azimuth:270}};
