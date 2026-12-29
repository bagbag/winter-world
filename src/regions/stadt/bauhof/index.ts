import type { Model, V3 } from '../../model.ts';
import { TURN, crane } from './kran.ts';
import { hall } from './halle.ts';
import { ramp } from './rampe.ts';
import { salt } from './salz.ts';
import { coneTree, usedSnow } from './schmuck.ts';
import { shed } from './schuppen.ts';

export { SEATS, SLEIGH, STOOL, breakRoom, rooms, shell, sleigh, trestles, workshop } from './halle.ts';
export { goods, store } from './schuppen.ts';
export { LIFT } from './rampe.ts';
export { DECK } from './kit.ts';

/** Bauwerke mit ihrer Lage am Tisch, Fuß am Boden. Die Rampe liegt so, dass ihre Paletten unter `hallSlot` aus `sim/parcels.ts` passen. */
type Spot<S> = { readonly model: Model<S>; readonly at: V3; readonly ry: number };
const spot = <S>(model: Model<S>, x: number, z: number, ry = 0): Spot<S> => ({ model, at: [x, 0, z], ry });
export const spots = {
  rampe: spot(ramp, -14, 55.3),
  schuppen: spot(shed, -24.5, 55.3),
  salz: spot(salt, -19.2, 55.9),
  kran: spot(crane, 2.25, 54.95, TURN),
  halle: spot(hall, 10, 56.35),
  kegel: spot(coneTree, -32.6, 56.5),
  schnee: spot(usedSnow, -37.4, 56.2),
} as const;
