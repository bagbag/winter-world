import type { Content, RegionPlan } from '../contract.ts';
import { plan as bahnhof } from './bahnhof/plan.ts';
import { plan as bergdorf } from './bergdorf/plan.ts';
import { plan as modellbauklub } from './modellbauklub/plan.ts';
import { plan as postSchule } from './post-schule/plan.ts';
import { plan as schrebergaerten } from './schrebergaerten/plan.ts';
import { plan as see } from './see/plan.ts';
import { plan as sternwarte } from './sternwarte/plan.ts';
import { plan as tischrand } from './tischrand/plan.ts';
import { plan as weihnachtsmarkt } from './weihnachtsmarkt/plan.ts';
import { plan as werkstatt } from './werkstatt/plan.ts';
import { plan as westwald } from './westwald/plan.ts';
import { place } from './ort.ts';
import { plots } from './plots.ts';

// Diese vier ziehen in ihren Ordner um, sobald ihr Areal fertig ist.
const altstadt: Content = {
  blocks: [{ x: -22, z: -23.2, ry: 0, w: 7, d: 11, top: 9, solid: true }, { x: -22, z: -15.8, ry: 0, w: 4, d: 4, top: 16, solid: true }],
  places: [place('kirche', 'Kirche', 'Um sechs wird geläutet. Meistens pünktlich.', 'kirche', [-22, 8, -20], 1)],
};
const bauhof: Content = {
  blocks: [{ x: 8.5, z: 56.4, ry: 0, w: 9, d: 4.2, top: 3.4, solid: true }],
  places: [place('bauhof', 'Bauhof', 'Hier steht alles, was gestern noch fehlte.', 'auto', [8.5, 2, 57], 2)],
};
const burgruine: Content = {
  places: [place('burgruine', 'Burgruine', 'Das Feuer brennt immer. Wer es schürt, ist ungeklärt.', 'flamme', [-80, 10, -33], 1)],
};
const seilbahnPiste: Content = {
  blocks: [{ x: 58, z: 1.6, ry: 0, w: 6, d: 2.6, top: 3.6, solid: true }],
  places: [place('seilbahn', 'Seilbahn', 'Hält an jeder Station, außer beim ersten Versuch.', 'gondel', [58, 3, 0.4], 1)],
};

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
