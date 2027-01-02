import {DECCAN} from './trains';
import {store} from './choice';
// The train this page shows, and what the world needs to know about its line. See choice.ts.
export type {LineFile} from './choice';
/** Undefined for the Deccan Queen, whose line is part of the program. */
export const chosen=store.railvishwaTrain;
export const train=chosen?.info??DECCAN;
/** The line's own number: a train and its return partner share one. */
export const lineId=chosen?.info.line??train.id;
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
 // Worked out from the end the map file starts at, then turned round for a train that runs the other way.
 const {file,info}=chosen,end=file.length/1000,first=info.halts.at(info.back?-1:0)!.map,at=(name:string)=>{const s=file.stations.find(s=>s[1]===name);return s?info.back?end-s[0]/1000:s[0]/1000:undefined;},between=(a:string,b:string,x=0,y=0):Span[]=>{const p=at(a),q=at(b);return p===undefined||q===undefined?[]:[[p+x,q+y]];};
 const mumbai=first==='Mumbai CSMT',dadar=first==='Dadar'?0:at('Dadar'),kalyan=at('Kalyan Junction')??(lineId==='11003'?at('Diva Junction'):undefined),thane=at('Thane'),suburban=dadar!==undefined&&kalyan!==undefined&&thane!==undefined;
 const ghats=[...between('Karjat','Khandala',0,3),...between('Kasara','Igatpuri',-3,0),...(lineId==='11003'?[...between('Mangaon','Sawantwadi Road',0,-12)]:[]),...between('Valha','Wathar',2,-2)];
 const city:Span[]=[...(suburban?[[-1e4,kalyan!+4] as Span]:[]),...between('Talegaon','Hadapsar',0,3),...(at('Hadapsar')===undefined?between('Talegaon','Pune Junction',0,7):[]),...(first==='Pune Junction'?[[-1e4,7] as Span]:[]),...(lineId==='11003'?[]:[[end-5,1e4] as Span])]; // Sawantwadi Road is a country station
 // Arriving at the terminus, the train stops at the middle of the platforms.
 const stand=info.back?0:TERMINUS_AT,shape:LineShape={pairs:suburban?[[[-1e4,kalyan!+2.5]],[[dadar!-4.6,dadar!+4.4],[dadar!+6.5,kalyan!+2.5]],[[dadar!-4.6,dadar!+4.4]]]:[],wide:suburban?[mumbai?stand:0,...(mumbai?[dadar!]:[]),thane!,...(at('Kalyan Junction')!==undefined?[kalyan!]:[])]:[],
  locals:suburban?mumbai?[stand,dadar!,kalyan!]:[0,thane!,kalyan!]:[],shared:between('Kalyan Junction','Karjat')[0]??null,ghats,city,terminus:mumbai?info.back?'end':'start':null,far:end-3};
 if(!info.back)return shape;
 const turn=(list:Span[])=>list.map(([a,b]):Span=>[end-b,end-a]).sort((a,b)=>a[0]-b[0]),points=(list:number[])=>list.map(km=>end-km).sort((a,b)=>a-b);
 return {...shape,pairs:shape.pairs.map(turn),wide:points(shape.wide),locals:points(shape.locals),shared:shape.shared&&turn([shape.shared])[0],ghats:turn(shape.ghats),city:turn(shape.city)};
}
export const line=shape();
const within=(list:Span[],km:number,before:number,after:number)=>list.some(([a,b])=>km>=a+before&&km<b+after);
/** Whether a kilometre lies in the hills or the city; the margins move the two ends of each stretch. */
export const inGhats=(km:number,before=0,after=0)=>within(line.ghats,km,before,after);
export const inCity=(km:number,before=0,after=0)=>within(line.city,km,before,after);
