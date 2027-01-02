import {DECCAN} from './trains';
import {store} from './choice';
// The train this page shows, and what the world needs to know about its line. See choice.ts.
export type {LineFile} from './choice';
/** Undefined for the Deccan Queen, whose line is part of the program. */
export const chosen=store.railvishwaTrain;
export const train=chosen?.info??DECCAN;
/** How far the train reaches behind the middle of its first coach, in metres. Coaches stand 23.6 m apart; a Vande Bharat
 * has its own driving cars at both ends, the first of them ahead of that coach. */
export const TAIL=(train.coaches-(train.rake==='vande'?2:1))*23.6+12;
/** Which mapped line it runs on. */
export const lineId=chosen&&(chosen.info.line??chosen.info.id);
/** The lines far from Maharashtra: Jammu to Srinagar, Madurai to Rameswaram, and the Kerala coast. */
export const region=lineId==='26401'?'kashmir':lineId==='56711'?'tamil':lineId==='26659'?'kerala':null;
type Span=[number,number];
/** What the world needs to know about the line, in kilometres from the train's first station. */
export type LineShape={
 /** Stretches of each extra pair of tracks. */pairs:Span[][];/** Stations with island platforms. */wide:number[];
 /** The three ends and middle of the suburban service, or none. */locals:number[];/** Where suburban trains share the main line. */shared:Span|null;
 ghats:Span[];city:Span[];/** Which end of the line is Mumbai CSMT. */terminus:'start'|'end'|null;/** Oncoming trains set out from here. */far:number;
};
/** Where a train that starts at the terminus stands: its platform lies mostly behind the first coach. */
export const TERMINUS_AT=-.075;
function shape():LineShape{
 if(!chosen)return {pairs:[[[135.5,1e4]],[[135.5,176.5],[178.6,187.6]],[[178.6,187.6]]],wide:[138,183,192],locals:[138,183,192],shared:[94,137],ghats:[[60,94]],city:[[134,1e4]],terminus:'end',far:189};
 // The map does not name the two ends, so they come from the timetable.
 // Worked out from the line's own start, then turned round for a train that runs it the other way.
 const {file,info}=chosen,end=file.length/1000,first=info.halts[info.back?info.halts.length-1:0].map,last=info.halts[info.back?0:info.halts.length-1].map,at=(name:string)=>{if(name===first)return 0;if(name===last)return end;const s=file.stations.find(s=>s[1]===name);return s?info.back?end-s[0]/1000:s[0]/1000:undefined;},between=(a:string,b:string,x=0,y=0):Span[]=>{const p=at(a),q=at(b);return p===undefined||q===undefined?[]:[[p+x,q+y]];};
 const mumbai=at('Mumbai CSMT')!==undefined,konkan=lineId==='11003',dadar=konkan?0:mumbai?at('Dadar'):undefined,kalyan=at('Kalyan Junction')??(konkan?at('Diva Junction'):undefined),thane=at('Thane'),suburban=dadar!==undefined&&kalyan!==undefined&&thane!==undefined;
 const ghats:Span[]=region==='kashmir'?[[6,at('Qazigund')!-4]]:region?[]:[...between('Karjat','Khandala',0,3),...between('Kasara','Igatpuri',-3,0),...(konkan?[...between('Kolad','Sawantwadi Road',0,-6)]:[]),...between('Valha','Wathar',2,-2),...between('Kulem','Castle Rock',1,4)];
 const city:Span[]=region==='kerala'?[[-1e4,4],...between('West Hill','Kallayi'),...between('Idappalli','Ernakulam Junction',0,2),[end-8,1e4]]:region?[[-1e4,region==='kashmir'?1.6:7],[end-(region==='kashmir'?4:2),1e4]]:[...(suburban?[[-1e4,kalyan!+4] as Span]:[]),...between('Talegaon','Hadapsar',0,3),...(mumbai||konkan?[]:[[-1e4,7] as Span]),...(lineId==='12123'?between('Talegaon','Pune Junction'):[]),...(konkan?[]:[[end-5,1e4] as Span])]; // Sawantwadi Road is a country station
 const there:LineShape={pairs:suburban?[[[-1e4,kalyan!+2.5]],[[dadar!-4.6,dadar!+4.4],[dadar!+6.5,kalyan!+2.5]],[[dadar!-4.6,dadar!+4.4]]]:[],wide:suburban?[mumbai?TERMINUS_AT:0,...(mumbai?[dadar!]:[]),thane!,...(at('Kalyan Junction')!==undefined?[kalyan!]:[])]:[],
  locals:suburban?mumbai?[TERMINUS_AT,dadar!,kalyan!]:[0,thane!,kalyan!]:[],shared:between('Kalyan Junction','Karjat')[0]??null,ghats,city,terminus:mumbai?'start':null,far:end-3};
 if(!info.back)return there;
 const spans=(list:Span[])=>list.map(([a,b]):Span=>[end-b,end-a]).reverse(),places=(list:number[])=>list.map(k=>end-Math.max(0,k)).reverse();
 return {pairs:there.pairs.map(spans),wide:places(there.wide),locals:places(there.locals),shared:there.shared&&spans([there.shared])[0],ghats:spans(ghats),city:spans(city),terminus:mumbai?'end':null,far:end-3};
}
export const line=shape();
const within=(list:Span[],km:number,before:number,after:number)=>list.some(([a,b])=>km>=a+before&&km<b+after);
/** Whether a kilometre lies in the hills or the city; the margins move the two ends of each stretch. */
export const inGhats=(km:number,before=0,after=0)=>within(line.ghats,km,before,after);
export const inCity=(km:number,before=0,after=0)=>within(line.city,km,before,after);
