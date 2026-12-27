import type { Model, V3 } from '../../model.ts';
import { oben } from '../buecher.ts';
import { fall, fallBuecher } from './fall.ts';
import { hochstapel, hochstapelBuecher } from './hochstapel.ts';
import { FALL_AT } from './kit.ts';
import { lagerBuecher, papierlager } from './lager.ts';
import { muehleBuecher, papiermuehle } from './muehle.ts';
import { buchtunnel } from './tunnel.ts';

export { bandMaterial } from './band.ts';
export { ANLEITUNG } from './fall.ts';
export { AUFSTIEG, HOCHSTAPEL_HOEHE } from './hochstapel.ts';
export { buchtunnel, fall, hochstapel, papierlager, papiermuehle };
export type { LagerState } from './lager.ts';
export type { MuehleState } from './muehle.ts';
export type { TunnelState } from './tunnel.ts';

/** Teile, die `bandMaterial()` statt `matMoving` tragen */
export const BANDTEILE: ReadonlySet<string> = new Set(['band', 'zulauf']);

/** Lagevorschlag in Tischkoordinaten; y zählt ab dem Boden des Areals. Fall und Mühle gehören fest zusammen. */
const M: V3 = [-261.5, 0, -157.5];
export const lage = {
  papiermuehle: { model: papiermuehle, at: M, ry: 0 },
  fall: { model: fall, at: [M[0] + FALL_AT[0], 0, M[2] + FALL_AT[2]] as V3, ry: 0 },
  papierlager: { model: papierlager, at: [M[0] + 15.2, 0, M[2] - 0.6] as V3, ry: 0 },
  /** Lage und Drehung der Fliegerrampe, siehe bibliothek/index.ts */
  hochstapel: { model: hochstapel, at: [-245, 0, -185] as V3, ry: -0.62 },
  buchtunnel: { model: buchtunnel, at: [-165, 0, -155] as V3, ry: 0 },
} as const satisfies Record<string, { model: Model<never>; at: V3; ry: number }>;

/** Begehbare Höhe über dem Boden des Areals, in Tischkoordinaten: Buchterrassen, Fundament, Treppen, Rampe. `rand` wie bei `oben`. */
export const buchHoehe = (x: number, z: number, rand = 0): number =>
  Math.max(...([[fallBuecher, lage.fall], [muehleBuecher, lage.papiermuehle], [lagerBuecher, lage.papierlager], [hochstapelBuecher, lage.hochstapel]] as const).map(([b, l]) => {
    const dx = x - l.at[0], dz = z - l.at[2], c = Math.cos(l.ry), s = Math.sin(l.ry);
    return oben(b, dx * c - dz * s, dx * s + dz * c, 0, rand);
  }));
