// Writes what the announcements say, one entry for each sound file, for make_voices.py:
//   npx tsx scripts/voices/lines.ts > lines.json
import {DECCAN_MAPPED,TRAINS} from '../../src/engine/railway/trains';
import {allAnnouncements} from '../../src/engine/railway/languages';
console.log(JSON.stringify(allAnnouncements([DECCAN_MAPPED,...TRAINS]),null,1));
