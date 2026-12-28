import type { Model, V3 } from '../../model.ts';
import { terrasse, vorplatz } from './gelaende.ts';
import { sternwarte } from './turm.ts';
import type { Stand } from './zustand.ts';

export { amOkular } from './kuppel.ts';
export { KUPPEL, RUHE, blick, dreimal, fassungAmTag, folge, geweckt, lider, schlaeft, zaehne, type Stand } from './zustand.ts';

/** Mitte der Kuppel auf dem Gipfel; alle drei Modelle teilen diesen Ursprung. */
export const ORT: V3 = [86.4, 36, -45.4];
/** Lagevorschlag in Tischkoordinaten. */
export const modelle: readonly { readonly model: Model<Stand>; readonly at: V3; readonly ry: number }[] = [
  { model: sternwarte, at: ORT, ry: 0 },
  { model: terrasse, at: ORT, ry: 0 },
  { model: vorplatz, at: ORT, ry: 0 },
];
