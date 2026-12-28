import type { Model } from '../../model.ts';
import { drahtfenster } from './drahtfenster.ts';
import { hof } from './hof.ts';
import { kaue } from './kaue.ts';
import { LAGE } from './masse.ts';
import { siebhaus } from './siebhaus.ts';
import { stollen } from './stollen.ts';
import { foerderturm } from './turm.ts';
import { salzhaufen, verladung } from './verladung.ts';
import type { Lage } from '../ort.ts';

export { KIPPE, LADEN, gleis, lore, lorenweg, schwellen } from './hof.ts';

type Spot<S> = { readonly model: Model<S>; readonly lage: Lage };
const spot = <S>(model: Model<S>, lage: Lage): Spot<S> => ({ model, lage });
/** Bauwerke mit ihrer Lage am Tisch */
export const spots = {
  stollen: spot(stollen, LAGE.stollen),
  hof: spot(hof, LAGE.hof),
  turm: spot(foerderturm, LAGE.turm),
  siebhaus: spot(siebhaus, LAGE.siebhaus),
  haufen: spot(salzhaufen, LAGE.haufen),
  verladung: spot(verladung, LAGE.verladung),
  kaue: spot(kaue, LAGE.kaue),
  drahtfenster: spot(drahtfenster, LAGE.drahtfenster),
} as const;
