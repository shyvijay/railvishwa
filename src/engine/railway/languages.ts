import type {Halt,TrainInfo} from './trains';
// Which languages a train is announced in, always two: those of the states at its two ends, or that of its state and English.
// Nothing here loads the line, so the script that makes the voices can use it too.
export type Language='mr'|'hi'|'kn'|'ta'|'ml'|'pa'|'en';
export const LANGUAGE:Record<Language,string>={mr:'Marathi',hi:'Hindi',kn:'Kannada',ta:'Tamil',ml:'Malayalam',pa:'Punjabi',en:'English'};
/** The language of the state a station lies in. Stations in none of these lists are in Maharashtra, or in Goa, where Marathi is used beside Konkani. */
const STATE:[RegExp,Language][]=[
 [/Madurai|Rameswaram|Chennai|Coimbatore|Tiruchchirappalli|Salem|Tirunelveli|Nagercoil|Kanniyakumari/,'ta'],
 [/Bidar|Hubballi|Dharwad|Belagavi|Bengaluru|Mangaluru|Mysuru|Kalaburagi|Vijayapura|Ballari/,'kn'],
 [/Thiruvananthapuram|Kollam|Alappuzha|Ernakulam|Thrissur|Shoranur|Kozhikode|Kannur|Kasaragod|Palakkad|Kottayam/,'ml'],
 [/Amritsar|Ludhiana|Jalandhar|Firozpur|Pathankot|Bathinda|Patiala|Chandigarh/,'pa'],
 [/Jammu|Srinagar|Katra|Delhi|Nizamuddin|Agra|Kanpur|Lucknow|Varanasi|Prayagraj|Gorakhpur|Patna|Jaipur|Jodhpur|Bhopal|Indore|Jabalpur|Gwalior|Raipur|Ranchi|Haridwar|Dehradun/,'hi'],
];
export const languageAt=(station:string):Language=>STATE.find(([s])=>s.test(station))?.[1]??'mr';
/** The two languages of a train from one station to another, its starting point first. */
export function languagesOf(from:string,to:string):[Language,Language]{const a=languageAt(from),b=languageAt(to);return [a,a===b?'en':b];}
export const spokenOn=(t:Pick<TrainInfo,'from'|'to'>)=>languagesOf(t.from,t.to);
/** Station names in Tamil, as on their boards. */
export const TAMIL:Record<string,string>={'Madurai Junction':'மதுரை சந்திப்பு','Madurai East':'மதுரை கிழக்கு',Silaiman:'சிலைமான்',Tiruppuvanam:'திருப்புவனம்',Tiruppachetti:'திருப்பாச்சேத்தி',Rajagambiram:'இராஜகம்பீரம்',Manamadurai:'மானாமதுரை',Sudiyur:'சூடியூர்',Paramakkudi:'பரமக்குடி',Sattirakkudi:'சத்திரக்குடி',Ramanathapuram:'இராமநாதபுரம்',Valantaravai:'வாலாந்தரவை',Uchippuli:'உச்சிப்புளி','Mandapam Camp':'மண்டபம் முகாம்',Mandapam:'மண்டபம்',Pamban:'பாம்பன்',Rameswaram:'இராமேசுவரம்'};
/** Station names in Malayalam, as on their boards. */
export const MALAYALAM:Record<string,string>={'Mangaluru Central':'മംഗളൂരു സെൻട്രൽ',Kasaragod:'കാസർഗോഡ്',Kannur:'കണ്ണൂർ',Kozhikode:'കോഴിക്കോട്',Tirur:'തിരൂർ',Shoranur:'ഷൊർണൂർ',Thrissur:'തൃശ്ശൂർ','Ernakulam Junction':'എറണാകുളം ജംഗ്ഷൻ',Alappuzha:'ആലപ്പുഴ',Kollam:'കൊല്ലം',Thiruvananthapuram:'തിരുവനന്തപുരം'};
const KANNADA:Record<string,string>={Dadar:'ದಾದರ್',Thane:'ಥಾಣೆ',Kalyan:'ಕಲ್ಯಾಣ್',Karjat:'ಕರ್ಜತ್','Pune Junction':'ಪುಣೆ ಜಂಕ್ಷನ್',Daund:'ದೌಂಡ್',Kurduvadi:'ಕುರ್ಡುವಾಡಿ','Barshi Town':'ಬಾರ್ಶಿ ಟೌನ್',Dharashiv:'ಧಾರಾಶಿವ್',Latur:'ಲಾತೂರ್','Latur Road':'ಲಾತೂರ್ ರೋಡ್',Udgir:'ಉದಗೀರ್',Bhalki:'ಭಾಲ್ಕಿ',Bidar:'ಬೀದರ್',Satara:'ಸಾತಾರಾ',Kirloskarvadi:'ಕಿರ್ಲೋಸ್ಕರ್ ವಾಡಿ',Sangli:'ಸಾಂಗ್ಲಿ',Miraj:'ಮಿರಜ್',Ghataprabha:'ಘಟಪ್ರಭಾ',Belagavi:'ಬೆಳಗಾವಿ',Dharwad:'ಧಾರವಾಡ','Vasco da Gama':'ವಾಸ್ಕೋ ಡ ಗಾಮಾ',Madgaon:'ಮಡಗಾಂವ್',Sanvordem:'ಸಾವರ್ಡೆ',Kulem:'ಕುಳೆ','Castle Rock':'ಕ್ಯಾಸಲ್ ರಾಕ್',Londa:'ಲೋಂಡಾ','Mangaluru Central':'ಮಂಗಳೂರು ಸೆಂಟ್ರಲ್',Kasaragod:'ಕಾಸರಗೋಡು',Kannur:'ಕಣ್ಣೂರು',Kozhikode:'ಕೋಯಿಕ್ಕೋಡ್',Tirur:'ತಿರೂರ್',Shoranur:'ಶೋರನೂರು',Thrissur:'ತ್ರಿಶೂರು','Ernakulam Junction':'ಎರ್ನಾಕುಲಂ ಜಂಕ್ಷನ್',Alappuzha:'ಆಲಪ್ಪುಳ',Kollam:'ಕೊಲ್ಲಂ',Thiruvananthapuram:'ತಿರುವನಂತಪುರಂ'};
/** Names whose boards are shortened are spoken in full. */
const FULL:Record<string,Partial<Record<Language,string>>>={
 'Mumbai CSMT':{mr:'छत्रपती शिवाजी महाराज टर्मिनस, मुंबई',hi:'छत्रपति शिवाजी महाराज टर्मिनस, मुंबई',kn:'ಛತ್ರಪತಿ ಶಿವಾಜಿ ಮಹಾರಾಜ್ ಟರ್ಮಿನಸ್, ಮುಂಬೈ',en:'Chhatrapati Shivaji Maharaj Terminus, Mumbai'},
 'SSS Hubballi':{mr:'श्री सिद्धारूढ स्वामीजी हुबळी',kn:'ಶ್ರೀ ಸಿದ್ಧಾರೂಢ ಸ್ವಾಮೀಜಿ ಹುಬ್ಬಳ್ಳಿ',en:'Shri Siddharoodha Swamiji Hubballi'},
 'SMVD Katra':{en:'Shri Mata Vaishno Devi Katra'},
};
/** Setting off for a station, having reached it, and what is added at the end of the line. */
const TEXT:Record<Language,[(name:string)=>string,(name:string)=>string,string]>={
 mr:[n=>`पुढील स्टेशन, ${n}.`,n=>`${n} स्टेशन आले आहे.`,'हे या गाडीचे शेवटचे स्टेशन आहे.'],hi:[n=>`अगला स्टेशन, ${n}.`,n=>`${n} स्टेशन आ गया है.`,'यह इस गाड़ी का अंतिम स्टेशन है.'],
 kn:[n=>`ಮುಂದಿನ ನಿಲ್ದಾಣ, ${n}.`,n=>`${n} ನಿಲ್ದಾಣ ಬಂದಿದೆ.`,'ಇದು ಈ ರೈಲಿನ ಕೊನೆಯ ನಿಲ್ದಾಣ.'],ta:[n=>`அடுத்த நிலையம், ${n}.`,n=>`${n} நிலையம் வந்துவிட்டது.`,'இது இந்த ரயிலின் கடைசி நிலையம்.'],
 ml:[n=>`അടുത്ത സ്റ്റേഷൻ, ${n}.`,n=>`${n} സ്റ്റേഷനിൽ എത്തിയിരിക്കുന്നു.`,'ഇത് ഈ ട്രെയിനിന്റെ അവസാന സ്റ്റേഷനാണ്.'],
 pa:[n=>`ਅਗਲਾ ਸਟੇਸ਼ਨ, ${n}.`,n=>`${n} ਸਟੇਸ਼ਨ ਆ ਗਿਆ ਹੈ.`,'ਇਹ ਇਸ ਗੱਡੀ ਦਾ ਆਖਰੀ ਸਟੇਸ਼ਨ ਹੈ.'],en:[n=>`The next station is ${n}.`,n=>`We have arrived at ${n}.`,'This is the last station of this train.'],
};
const slug=(name:string)=>name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export type Moment='leaving'|'reached';
/** What is said on leaving for a stop, or on reaching it, in order: the files to play, and their words. */
export function announcement(t:Pick<TrainInfo,'from'|'to'>,h:Pick<Halt,'name'|'mr'|'hi'>,moment:Moment,last=false){
 return spokenOn(t).flatMap(l=>{const name=FULL[h.name]?.[l]??(l==='en'?h.name:l==='mr'?h.mr:l==='hi'?h.hi:l==='kn'?KANNADA[h.name]:l==='ta'?TAMIL[h.name]:l==='ml'?MALAYALAM[h.name]:undefined);if(!name)throw new Error(`No ${LANGUAGE[l]} name for ${h.name}`);const at=moment==='reached';
  return [{lang:l,file:`${l}/${at?'at-':''}${slug(h.name)}.mp3`,text:TEXT[l][at?1:0](name)},...(at&&last?[{lang:l,file:`${l}/last.mp3`,text:TEXT[l][2]}]:[])];});
}
/** Everything the trains given say: one entry for each file. */
export function allAnnouncements(trains:Pick<TrainInfo,'from'|'to'|'halts'>[]){
 const out=new Map<string,ReturnType<typeof announcement>[number]>();for(const t of trains)t.halts.forEach((h,i)=>{if(i&&!h.unsure)for(const m of ['leaving','reached'] as const)for(const a of announcement(t,h,m,i===t.halts.length-1))out.set(a.file,a);});return [...out.values()];
}
