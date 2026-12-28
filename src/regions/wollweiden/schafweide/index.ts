import type { Model } from '../../model.ts';
import { MITTE, TOR, TÜRCHEN } from './masse.ts';
import { mützenständer } from './muetzen.ts';
import { hundehütte, knopfschaf, kämmplatz, tränke, zählrahmen } from './platz.ts';
import { unterstand } from './unterstand.ts';
import { wagen } from './wagen.ts';
import { flickzeug, nadelgatter, stieltor } from './zaun.ts';

export { boden } from './boden.ts';
export { MITTE, TAGSÜBER, nachts, type Platz } from './masse.ts';
export { DECKE, KNIT_GLSL, KNIT_NORMAL_GLSL, knitGround, relief, seamLine } from './decke.ts';
export { Herde } from './herde.ts';
export { HERDE, HÜPFER, SCHRITT, schaf, schafPose, type Haltung, type SchafState } from './schaf.ts';
export { careLabel, fringe, hem, ladder, patch, seam, stitches } from './strick.ts';
export { fence } from './zaun.ts';

/** Ein Bauwerk an seinem Platz am Tisch. y ist die Geländehöhe dort; `state` die Stellung, mit der man es zeigen kann. */
export type Placed<S = never> = { readonly model: Model<S>; readonly x: number; readonly z: number; readonly ry: number; readonly state: S };
const put = <S>(model: Model<S>, x: number, z: number, ry: number, state: S): Placed<S> => ({ model, x: x + MITTE[0], z: z + MITTE[1], ry, state });
/** Dazu gehört `boden(höhe)` auf MITTE: Zaun, Nähte und Flicken folgen dem Gelände. */
export const LAGE = {
  unterstand: put(unterstand, -7, -5.2, 0.25, undefined),
  tränke: put(tränke, 8.5, -5.5, -0.2, { t: 0 }),
  nadelgatter: put(nadelgatter, TOR.x, TOR.z, 0, { offen: 0 }),
  stieltor: put(stieltor, TÜRCHEN.x, TÜRCHEN.z, -Math.PI / 2, { offen: 0 }),
  wagen: put(wagen, 23.5, 2.5, -0.3, { klappe: 1, tür: 0 }),
  mützenständer: put(mützenständer, 14.8, 15.4, -0.12, { haken: [] }),
  zählrahmen: put(zählrahmen, 8.9, 16.6, 0.1, { gezählt: 0 }),
  hundehütte: put(hundehütte, -2.6, 15.8, 1.0, { t: 0, wackelt: 0 }),
  kämmplatz: put(kämmplatz, -23, 1.6, Math.PI / 2 - 0.25, { kamm: 0, t: 0 }),
  flickzeug: put(flickzeug, -9.5, 13.6, 0.4, undefined),
  knopf: put(knopfschaf, 13.6, -8.2, 2.3, { t: 0 }),
} as const;

