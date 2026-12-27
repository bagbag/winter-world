import type { XZ } from '../../../core/path.ts';
import type { Model } from '../../model.ts';
import { MITTE, TOR, TÜRCHEN } from './boden.ts';
import { mützenständer } from './muetzen.ts';
import { hundehütte, knopfschaf, kämmplatz, tränke, zählrahmen } from './platz.ts';
import type { Haltung } from './schaf.ts';
import { unterstand } from './unterstand.ts';
import { wagen } from './wagen.ts';
import { flickzeug, nadelgatter, stieltor } from './zaun.ts';

export { MITTE, boden } from './boden.ts';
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
  hundehütte: put(hundehütte, -2.6, 15.8, 1.0, undefined),
  kämmplatz: put(kämmplatz, -23, 1.6, Math.PI / 2 - 0.25, { kamm: 0, t: 0 }),
  flickzeug: put(flickzeug, -9.5, 13.6, 0.4, undefined),
  knopf: put(knopfschaf, 13.6, -8.2, 2.3, { t: 0 }),
} as const;

/** Wo die Schafe stehen, lokal zu MITTE, in der Reihenfolge von HERDE. Paare beim Kuscheln berühren sich. */
export type Platz = { readonly at: XZ; readonly ry: number; readonly haltung: Haltung; readonly seite?: 1 | -1 };
export const TAGSÜBER: readonly Platz[] = [
  { at: [4.6, 8.4], ry: 0.2, haltung: 'schauen' }, { at: [-2.4, 2.9], ry: 2.2, haltung: 'grasen' }, { at: [0.4, -3.2], ry: -0.6, haltung: 'schauen' }, { at: [-8.0, 2.0], ry: 2.9, haltung: 'grasen' },
  { at: [1.6, 3.4], ry: 0.9, haltung: 'hüpfen' }, { at: [5.6, -2.3], ry: 0.1, haltung: 'grasen' }, { at: [-11.6, -1], ry: 0.8, haltung: 'gehen' }, { at: [11.5, 6.6], ry: -0.4, haltung: 'schlafen', seite: 1 },
  { at: [-5.2, 7.6], ry: 0.5, haltung: 'schlafen', seite: 1 }, { at: [7.4, -3.75], ry: Math.PI, haltung: 'grasen' }, { at: [-13.4, 4.4], ry: 0.4, haltung: 'kuscheln', seite: 1 }, { at: [-12.45, 4.5], ry: 0.15, haltung: 'kuscheln', seite: -1 },
  { at: [-0.8, 6.8], ry: -0.5, haltung: 'schauen' }, { at: [6.9, 10.2], ry: 0.6, haltung: 'schauen' },
];
