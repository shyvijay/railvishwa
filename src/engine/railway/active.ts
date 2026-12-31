import {DECCAN} from './trains';
import {store} from './choice';
// The train this page shows, and what the world needs to know about its line. See choice.ts.
export type {LineFile} from './choice';
/** Undefined for the Deccan Queen, whose line is part of the program. */
export const chosen=store.railvishwaTrain;
export const train=chosen?.info??DECCAN;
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
 const {file,info}=chosen,at=(name:string)=>{const s=file.stations.find(s=>s[1]===name);return s?s[0]/1000:undefined;},end=file.length/1000,between=(a:string,b:string,x=0,y=0):Span[]=>{const p=at(a),q=at(b);return p===undefined||q===undefined?[]:[[p+x,q+y]];};
 const mumbai=info.halts[0].map==='Mumbai CSMT',dadar=info.halts[0].map==='Dadar'?0:at('Dadar'),kalyan=at('Kalyan Junction')??(info.id==='11003'?at('Diva Junction'):undefined),thane=at('Thane'),suburban=dadar!==undefined&&kalyan!==undefined&&thane!==undefined;
 const ghats=[...between('Karjat','Khandala',0,3),...between('Kasara','Igatpuri',-3,0),...(info.id==='11003'?[...between('Mangaon','Sawantwadi Road',0,-12)]:[]),...between('Valha','Wathar',2,-2)];
 const city:Span[]=[...(suburban?[[-1e4,kalyan!+4] as Span]:[]),...between('Talegaon','Hadapsar',0,3),...(info.halts[0].map==='Pune Junction'?[[-1e4,7] as Span]:[]),...(info.id==='11003'?[]:[[end-5,1e4] as Span])]; // Sawantwadi Road is a country station
 return {pairs:suburban?[[[-1e4,kalyan!+2.5]],[[dadar!-4.6,dadar!+4.4],[dadar!+6.5,kalyan!+2.5]],[[dadar!-4.6,dadar!+4.4]]]:[],wide:suburban?[mumbai?TERMINUS_AT:0,...(mumbai?[dadar!]:[]),thane!,...(at('Kalyan Junction')!==undefined?[kalyan!]:[])]:[],
  locals:suburban?mumbai?[TERMINUS_AT,dadar!,kalyan!]:[0,thane!,kalyan!]:[],shared:between('Kalyan Junction','Karjat')[0]??null,ghats,city,terminus:mumbai?'start':null,far:end-3};
}
export const line=shape();
const within=(list:Span[],km:number,before:number,after:number)=>list.some(([a,b])=>km>=a+before&&km<b+after);
/** Whether a kilometre lies in the hills or the city; the margins move the two ends of each stretch. */
export const inGhats=(km:number,before=0,after=0)=>within(line.ghats,km,before,after);
export const inCity=(km:number,before=0,after=0)=>within(line.city,km,before,after);
