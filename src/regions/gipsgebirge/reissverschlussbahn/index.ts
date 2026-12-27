import type { Model } from '../../model.ts';
import type { Lage } from '../ort.ts';
import { huette } from './huette.ts';
import { LAGE } from './masse.ts';
import { klecks, quirlbrunnen, sackladen, spachtelturm, stuckbogen } from './oberputz.ts';
import { bergstation, talstation, werkstatt } from './stationen.ts';

export { stuckleuchte } from './oberputz.ts';
export { HALT, strecke } from './strecke.ts';
export { zahnreihe, type Fahrt } from './trasse.ts';
export { BODEN, FAHRERSTAND, fahrt, wagen } from './wagen.ts';

type Spot<S> = { readonly model: Model<S>; readonly lage: Lage };
const spot = <S>(model: Model<S>, lage: Lage): Spot<S> => ({ model, lage });
/** Bauwerke mit festem Platz. `strecke()` und `wagen` stehen schon in Tischkoordinaten. */
export const spots = {
  talstation: spot(talstation, LAGE.talstation), bergstation: spot(bergstation, LAGE.bergstation), werkstatt: spot(werkstatt, LAGE.werkstatt), huette: spot(huette, LAGE.huette),
  stuckbogen: spot(stuckbogen, LAGE.stuckbogen), quirlbrunnen: spot(quirlbrunnen, LAGE.quirlbrunnen), spachtelturm: spot(spachtelturm, LAGE.spachtelturm), sackladen: spot(sackladen, LAGE.sackladen), klecks: spot(klecks, LAGE.klecks),
} as const;
