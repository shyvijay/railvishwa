import {chosen,region} from './active';
import {LANDMARKS} from './structures';
import {places} from './scenic';
/** Each station's name in Marathi, Hindi and English, as on its boards. */
export const NAMES:Record<string,[string,string,string]>={...Object.fromEntries((chosen?.info.halts??[]).map(h=>[h.name,[h.mr,h.hi,h.name.toUpperCase()]])),...Object.fromEntries((chosen?.file.stations??[]).filter(s=>s[2]||s[3]).map(s=>[s[1],[s[2]||s[3],s[3]||s[2],s[1].toUpperCase()]])),'Pune Junction':['पुणे जंक्शन','पुणे जंक्शन','PUNE JN.'],Lonavala:['लोणावळा','लोनावला','LONAVLA'],Khandala:['खंडाळा','खंडाला','KHANDALA'],Karjat:['कर्जत','कर्जत','KARJAT'],Kalyan:['कल्याण','कल्याण','KALYAN'],Dadar:['दादर','दादर','DADAR'],'Mumbai CSMT':['मुंबई छ.शि.म.ट.','मुंबई छ.शि.म.ट.','MUMBAI CSMT']};
// Far from Maharashtra the boards carry other scripts: Hindi and English in Jammu and Kashmir, Tamil, Hindi and English in Tamil Nadu.
const TAMIL:Record<string,string>={'Madurai Junction':'மதுரை சந்திப்பு','Madurai East':'மதுரை கிழக்கு',Silaiman:'சிலைமான்',Tiruppuvanam:'திருப்புவனம்',Tiruppachetti:'திருப்பாச்சேத்தி',Rajagambiram:'இராஜகம்பீரம்',Manamadurai:'மானாமதுரை',Sudiyur:'சூடியூர்',Paramakkudi:'பரமக்குடி',Sattirakkudi:'சத்திரக்குடி',Ramanathapuram:'இராமநாதபுரம்',Valantaravai:'வாலாந்தரவை',Uchippuli:'உச்சிப்புளி','Mandapam Camp':'மண்டபம் முகாம்',Mandapam:'மண்டபம்',Pamban:'பாம்பன்',Rameswaram:'இராமேசுவரம்'};
if(region)for(const [name,n] of Object.entries(NAMES)){n[0]=region==='tamil'?TAMIL[name]??n[1]:n[1];}
for(const [hi,en] of Object.values(LANDMARKS))NAMES[en]=[hi,hi,en.toUpperCase()];
for(const p of places)NAMES[p.en]??=[p.mr,p.mr,p.en];
