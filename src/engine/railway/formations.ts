// Engine first, excluding the locomotive. Published examples checked 2027-01-03.
// Extras and coach order can vary by date. These are simulation presets.
const examples:Record<string,string>={
 // https://etrain.info/train/Deccan-Queen-12124/schedule
 '12124':'PWR D1 C1 C2 C3 C4 PC D2 D3 D4 D5 D6 D7 D8 DL1 EV1',
 // https://etrain.info/train/Deccan-Queen-12123/schedule
 '12123':'EV1 DL1 D8 D7 D6 D5 D4 D3 D2 PC C4 C3 C2 C1 D1 PWR',
 // https://etrain.info/train/Tutari-Express-11003/schedule
 '11003':'GRD GN GN SE2 SE1 S8 S7 S6 S5 S4 S3 S2 S1 BE1 B4 B3 B2 B1 A1 GN GN GRD',
 // https://etrain.info/train/Tutari-Express-11004/availability
 '11004':'GRD GN GN A1 B1 B2 B3 B4 S1 S2 S3 S4 S5 S6 S7 S8 GN GN GRD',
 // https://etrain.info/train/Csmt-Dhule-Exp-11011/schedule
 '11011':'PWR GN GN GN GN GN GN GN GN D5 D4 D3 D2 D1 C1 GRD',
 // https://etrain.info/train/Dhule-Csmt-Exp-11012/availability
 '11012':'GRD D1 D2 D3 D4 D5 GN GN GN C1 GN GN GN GN GN PWR',
 // https://etrain.info/train/Pune-Nagpur-Exp-12135/live
 '12135':'DL2 D2 S11 S10 S9 S8 S7 S6 S5 S4 S3 S2 S1 B6 B5 B4 B3 B2 B1 A1 D1 DL1',
 // https://etrain.info/train/Nagpur-Pune-Exp-12136/availability
 '12136':'DL1 D1 A1 B1 B2 B3 B4 B5 B6 S1 S2 S3 S4 S5 S6 S7 S8 S9 S10 S11 D2 DL2',
 // https://etrain.info/train/Csmt-Bidar-Exp-22143/schedule
 '22143':'GRD GN GN S8 S7 S6 S5 S4 S3 S2 S1 B4 B3 B2 B1 A2 A1 H1 GN GN GRD',
 // https://etrain.info/train/Bidr-Csmt-Exp-22144/schedule
 '22144':'GRD GN GN H1 A1 A2 B1 B2 B3 B4 S1 S2 S3 S4 S5 S6 S7 S8 GN GN GRD',
 // https://etrain.info/train/Mahalaxmi-Exp-17411/schedule
 '17411':'PWR GN GN S8 S7 S6 S5 S4 S3 S2 S1 M3 M2 M1 B1 A2 A1 H1 GN GN GRD',
 // https://etrain.info/train/Mahalaxmi-Exp-17412/schedule
 '17412':'PWR GN GN H1 A1 A2 B1 M1 M2 M3 S1 S2 S3 S4 S5 S6 S7 S8 GN GN GRD',
 // https://etrain.info/train/Koyna-Express-11029/schedule
 '11029':'GRD C2 C1 B2 B1 HA1 S4 S3 S2 S1 D1 D2 D3 D4 GN GRD',
 // https://etrain.info/train/Koyna-Express-11030/map
 '11030':'GRD GN D4 D3 D2 D1 S1 S2 S3 S4 HA1 B1 B2 C1 C2 GRD',
 // https://etrain.info/train/Nandigram-Exp-11001/schedule
 '11001':'GRD GN S8 S7 S6 S5 S4 S3 S2 S1 B2 B1 AB1 HA1 GN GN GN GRD',
 // https://etrain.info/train/Nandigram-Exp-11002/schedule
 '11002':'GRD GN GN GN HA1 AB1 B1 B2 S1 S2 S3 S4 S5 S6 S7 S8 GN GRD',
 // https://etrain.info/train/Mdu-Rmm-Passenger-56711/schedule
 '56711':'GRD GN GN GN GN GN GN GN GN GRD',
 // Inferred from 56711 (reverse working), not confirmed for 56712. https://etrain.info/train/Mdu-Rmm-Passenger-56711/schedule
 '56712':'GRD GN GN GN GN GN GN GN GN GRD',
};
export function formation(number:string):string[]{return examples[number]?.split(' ')??[];}
