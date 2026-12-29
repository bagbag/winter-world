import { RUIN } from '../../../world/layout.ts';
import type { Model, V3 } from '../../model.ts';
import { DREHUNG, HOEHE, boden, tisch } from './boden.ts';
import { ZISTERNE } from './brunnen.ts';
import { FEUER, hof } from './hof.ts';
import { BECHER, HERD, palas } from './palas.ts';
import { KAMMER, ROHR, TRAUFE, bergfried } from './turm.ts';
import type { Stand } from './zustand.ts';

export { RUHE, folge, schein, type Stand } from './zustand.ts';

/** Fuß des Bergfrieds. Er steht ungedreht, damit der Bruch zum Betrachter zeigt. */
const [TX, TZ] = tisch(-3.4, -1.6), MITTE: V3 = [RUIN.x, HOEHE, RUIN.z];
export const TURM: V3 = [TX, HOEHE, TZ];
const auf = (p: V3): V3 => { const [x, z] = tisch(p[0], p[2]); return [x, HOEHE + p[1], z]; };
const amTurm = (p: V3): V3 => [TX + p[0], HOEHE + p[1], TZ + p[2]];
/** Orte in Tischkoordinaten */
export const ORTE = { feuer: auf(FEUER), herd: auf([HERD.x, 0.2, HERD.z + 0.5]), becher: auf(BECHER), kammer: amTurm(KAMMER), rohr: amTurm(ROHR), traufe: TRAUFE.map(amTurm) } as const;
/** Fuß und Drehung der Zisterne */
export const BRUNNEN = { at: auf([ZISTERNE.x, boden(ZISTERNE.x, ZISTERNE.z), ZISTERNE.z]), ry: DREHUNG + ZISTERNE.ry } as const;

export { zisterne } from './brunnen.ts';
export { kammerfront, kammerhaut, kammerlicht, kammerzeug } from './turm.ts';
export const modelle: readonly { readonly model: Model<Stand>; readonly at: V3; readonly ry: number }[] = [
  { model: bergfried, at: TURM, ry: 0 },
  { model: palas, at: MITTE, ry: DREHUNG },
  { model: hof, at: MITTE, ry: DREHUNG },
];
