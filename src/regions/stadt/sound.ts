import type { DistrictId, SoundPlan } from '../contract.ts';
import { sound as altstadt } from './altstadt/sound.ts';
import { sound as bahnhof } from './bahnhof/sound.ts';
import { sound as bauhof } from './bauhof/sound.ts';
import { sound as bergdorf } from './bergdorf/sound.ts';
import { sound as burgruine } from './burgruine/sound.ts';
import { sound as modellbauklub } from './modellbauklub/sound.ts';
import { sound as postSchule } from './post-schule/sound.ts';
import { sound as schrebergaerten } from './schrebergaerten/sound.ts';
import { sound as see } from './see/sound.ts';
import { sound as seilbahnPiste } from './seilbahn-piste/sound.ts';
import { sound as sternwarte } from './sternwarte/sound.ts';
import { sound as tischrand } from './tischrand/sound.ts';
import { sound as weihnachtsmarkt } from './weihnachtsmarkt/sound.ts';
import { sound as werkstatt } from './werkstatt/sound.ts';
import { sound as westwald } from './westwald/sound.ts';

export const sounds: Readonly<Record<DistrictId, SoundPlan>> = {
  'stadt/altstadt': altstadt,
  'stadt/bahnhof': bahnhof,
  'stadt/bauhof': bauhof,
  'stadt/bergdorf': bergdorf,
  'stadt/burgruine': burgruine,
  'stadt/modellbauklub': modellbauklub,
  'stadt/post-schule': postSchule,
  'stadt/schrebergaerten': schrebergaerten,
  'stadt/see': see,
  'stadt/seilbahn-piste': seilbahnPiste,
  'stadt/sternwarte': sternwarte,
  'stadt/tischrand': tischrand,
  'stadt/weihnachtsmarkt': weihnachtsmarkt,
  'stadt/werkstatt': werkstatt,
  'stadt/westwald': westwald,
};
