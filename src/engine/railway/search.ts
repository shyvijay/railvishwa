import {DECCAN,TRAINS,type TrainInfo} from './trains';
type Listed={id:string;number:string;name:string;mr:string;from:string;to:string;up:boolean;/** Nowhere near Mumbai: neither up nor down. */away:boolean;pair:string;stops:string[][]};
const listed=(t:typeof DECCAN|TrainInfo):Listed=>({id:t.id,number:t.number,name:t.name,mr:t.mr,from:t.from,to:t.to,up:!!t.up,away:'away' in t&&!!t.away,pair:t.pair,
 stops:'halts' in t?t.halts.map(h=>[h.name,h.mr,h.hi]):[['Pune Junction','पुणे जंक्शन'],['Lonavala','लोणावळा','लोनावला'],['Dadar','दादर'],['Mumbai CSMT','मुंबई छ.शि.म.ट.']]});
/** Every train, each followed by the one that runs the other way. */
export const ALL:Listed[]=(()=>{const all=[DECCAN,...TRAINS].map(listed),out:Listed[]=[];for(const t of all)if(!out.includes(t))out.push(t,all.find(o=>o.id===t.pair)!);return out;})();
/** Older and other spellings people still type. */
const ALSO:[RegExp,string][]=[[/CSMT/,'bombay vt cst'],[/Sambhajinagar/,'aurangabad औरंगाबाद'],[/Ahilyanagar/,'ahmednagar ahmadnagar अहमदनगर'],[/Dharashiv/,'osmanabad उस्मानाबाद'],[/Ballarshah/,'balharshah balarshah ballarpur'],
 [/Belagavi/,'belgaum belgavi बेळगाव'],[/Hubballi/,'hubli'],[/Solapur/,'sholapur'],[/Pune/,'poona'],[/Nashik/,'nasik'],[/Lonavala/,'lonavla'],[/Sawantwadi/,'savantvadi'],[/Mangaluru/,'mangalore मंगलोर മംഗലാപുരം 20631 20632'],[/Thiruvananthapuram/,'trivandrum kerala തിരുവനന്തപുരം'],[/Ernakulam/,'kochi cochin'],[/Kozhikode/,'calicut'],[/Vasco/,'goa dudhsagar falls amravati howrah kolkata दूधसागर गोवा'],[/Srinagar/,'kashmir jammu chenab chinab anji bridge'],[/Rameswaram/,'rameshwaram rameshwar ramesvaram pamban bridge']];
const plain=(s:string)=>s.normalize('NFC').toLowerCase().replace(/[.,()/-]/g,' ').replace(/\s+/g,' ').trim();
const words=(...s:string[])=>{const all=s.join(' ');return plain([all,...ALSO.filter(([r])=>r.test(all)).map(a=>a[1])].join(' '));};
const index=ALL.map(t=>({t,main:words(t.number,t.name,t.mr,t.from,t.to,t.away?'':t.up?'up':'down'),stops:t.stops.map(s=>({name:s[0],text:words(...s)}))}));
const has=(text:string,w:string)=>text.split(' ').some(x=>x.startsWith(w));
/** Trains for the words typed: number, name, ends or stops, in English or Marathi. `via` names the stop that matched. */
export function findTrains(query:string):{t:Listed;via?:string}[]{
 const typed=plain(query).split(' ').filter(Boolean);if(!typed.length)return ALL.map(t=>({t}));
 const out:{t:Listed;via?:string;rank:number}[]=[];
 for(const {t,main,stops} of index){let via:string|undefined,ok=true;
  for(const w of typed){if(has(main,w))continue;const s=stops.find(s=>has(s.text,w));if(!s){ok=false;break;}via??=s.name;}
  if(ok)out.push({t,via,rank:via?1:0});}
 return out.sort((a,b)=>a.rank-b.rank).map(({t,via})=>via?{t,via}:{t});
}
export const linkTo=(id:string)=>id===DECCAN.id?'/':`/?train=${id}`;
