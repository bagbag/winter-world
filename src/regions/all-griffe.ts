import type { ThingId } from '../contract.ts';
import type { Griff, Griffe } from './contract.ts';
import { griffe as stempelstelle } from './buecherkuppen/stempelstelle/griffe.ts';
import { griffe as aufklappbuch } from './buecherkuppen/aufklappbuch/griffe.ts';
import { griffe as papiermuehle } from './buecherkuppen/papiermuehle/griffe.ts';
import { griffe as baumschule } from './streichholzwald/baumschule/griffe.ts';
import { griffe as ladestation } from './klemmenau/ladestation/griffe.ts';
import { griffe as mantelkoffer } from './glutwinkel/mantelkoffer/griffe.ts';
import { griffe as bibliothek } from './buecherkuppen/bibliothek/griffe.ts';
import { griffe as reissverschlussbahn } from './gipsgebirge/reissverschlussbahn/griffe.ts';
import { griffe as raeumhof } from './gipsgebirge/raeumhof/griffe.ts';
import { griffe as kante } from './harzmeer/kante/griffe.ts';
import { griffe as klemmenau } from './klemmenau/griffe.ts';
import { griffe as altstadt } from './stadt/altstadt/griffe.ts';
import { griffe as schafweide } from './wollweiden/schafweide/griffe.ts';
import { griffe as rathaus } from './vorlaeufig/rathaus/griffe.ts';
import { griffe as sternwarte } from './stadt/sternwarte/griffe.ts';
import { griffe as bergland } from './gipsgebirge/land/griffe.ts';
import { griffe as feuerwache } from './streichholzwald/feuerwache/griffe.ts';
import { griffe as ofen } from './glutwinkel/grosser-ofen/griffe.ts';
import { griffe as leuchtturm } from './harzmeer/leuchtturm/griffe.ts';
import { griffe as tischrand } from './stadt/tischrand/griffe.ts';
import { griffe as bergdorf } from './stadt/bergdorf/griffe.ts';
import { griffe as fruehling } from './glutwinkel/land/griffe.ts';
import { griffe as werkstatt } from './stadt/werkstatt/griffe.ts';

/** Was die Griffe der Areale bewirken. Wo sie sitzen, steht als `things` in deren `plan.ts`. */
const alle: readonly Griffe[] = [aufklappbuch, papiermuehle, stempelstelle, baumschule, ladestation, mantelkoffer, werkstatt, reissverschlussbahn, fruehling, bergdorf, tischrand, leuchtturm, raeumhof, ofen, feuerwache, bergland, sternwarte, rathaus, schafweide, kante, bibliothek, altstadt, klemmenau];
export const griffe: ReadonlyMap<ThingId, Griff> = new Map(alle.flatMap((g) => Object.entries(g) as [ThingId, Griff][]));
