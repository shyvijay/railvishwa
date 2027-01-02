import {DECCAN,TRAINS} from './trains';
// The list of trains to choose from, and how typing narrows it.
export type Entry={id:string;name:string;from:string;to:string;/** Everything a search may match, in lower case. */text:string};
const plain=(s:string)=>s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
/** Other names people type for the same places. */
const ALSO:[RegExp,string][]=[[/Mumbai CSMT/,'bombay cst vt'],[/Hubballi/,'hubli'],[/Belagavi/,'belgaum'],[/Ahilyanagar/,'ahmednagar ahmadnagar'],[/Dharashiv/,'osmanabad'],[/Nashik/,'nasik'],[/Pune/,'poona'],[/Solapur/,'sholapur']];
const entry=(t:{id:string;name:string;mr:string;from:string;to:string},places:string[]):Entry=>{const all=[t.id,t.name,t.mr,t.from,t.to,...places].join(' ');return {id:t.id,name:t.name,from:t.from,to:t.to,text:plain([all,...ALSO.filter(([r])=>r.test(all)).map(a=>a[1])].join(' '))};};
export const ENTRIES:Entry[]=[entry(DECCAN,['Lonavala','Dadar','पुणे','मुंबई','लोणावळा','दादर']),...TRAINS.map(t=>entry(t,t.halts.flatMap(h=>[h.name,h.mr,h.hi])))];
/** Trains that match every word typed, by number, name, Marathi name or any station where they stop.
 * A train whose own number, name or ends match comes before one that only stops at the place. */
export function search(query:string):Entry[]{
 const words=plain(query).split(' ').filter(Boolean);if(!words.length)return ENTRIES;
 const own=(e:Entry)=>{const s=plain([e.id,e.name,e.from,e.to].join(' '));return words.every(w=>s.includes(w));};
 const found=ENTRIES.filter(e=>words.every(w=>e.text.includes(w)));return [...found.filter(own),...found.filter(e=>!own(e))];
}
