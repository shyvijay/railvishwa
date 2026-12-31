export const clamp=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export const smooth=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export function hash(x:number,y:number,seed=0){let n=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(seed,1274126177);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;}
/** Gradient noise, about -0.7 to 0.7. `period` makes it tile. */
export function noise(x:number,y:number,seed=0,period=0){
 const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,wrap=(n:number)=>period?((n%period)+period)%period:n;
 const g=(a:number,b:number)=>{const t=hash(wrap(i+a),wrap(j+b),seed)*Math.PI*2;return Math.cos(t)*(u-a)+Math.sin(t)*(v-b);};
 const s=u*u*u*(u*(u*6-15)+10),t=v*v*v*(v*(v*6-15)+10);
 return mix(mix(g(0,0),g(1,0),s),mix(g(0,1),g(1,1),s),t);
}
export function fbm(x:number,y:number,octaves:number,seed=0){let sum=0,a=1;for(let o=0;o<octaves;o++){sum+=noise(x,y,seed+o)*a;x*=2.03;y*=2.03;a*=.5;}return sum;}
/** Repeatable stream of random numbers for one map cell. */
export function random(x:number,y:number,seed:number){let s=(hash(x,y,seed)*4294967296)>>>0;return ()=>{s=(s+0x6d2b79f5)>>>0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};}
