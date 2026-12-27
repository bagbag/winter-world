import type { RegionPlan } from '../contract.ts';
import { plan as altstadt } from './altstadt/plan.ts';
import { plan as bahnhof } from './bahnhof/plan.ts';
import { plan as bauhof } from './bauhof/plan.ts';
import { plan as bergdorf } from './bergdorf/plan.ts';
import { plan as burgruine } from './burgruine/plan.ts';
import { plan as modellbauklub } from './modellbauklub/plan.ts';
import { plan as postSchule } from './post-schule/plan.ts';
import { plan as schrebergaerten } from './schrebergaerten/plan.ts';
import { plan as see } from './see/plan.ts';
import { plan as seilbahnPiste } from './seilbahn-piste/plan.ts';
import { plan as sternwarte } from './sternwarte/plan.ts';
import { plan as tischrand } from './tischrand/plan.ts';
import { plan as weihnachtsmarkt } from './weihnachtsmarkt/plan.ts';
import { plan as werkstatt } from './werkstatt/plan.ts';
import { plan as westwald } from './westwald/plan.ts';
import { plots } from './plots.ts';

/** Häuser, Straßen und Wege der Stadt stehen in world/town.ts, hier nur, was dazukommt. */
export const plan: RegionPlan = {
  key: 'stadt', plots, places: [],
  districts: {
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
  },
};
