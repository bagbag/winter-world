import type { Model } from '../../model.ts';
import { oben } from '../buecher.ts';
import type { Stand } from '../ort.ts';
import { fall, fallBuecher } from './fall.ts';
import { hochstapel, hochstapelBuecher } from './hochstapel.ts';
import { raumplan, werk, werkNah } from './innen.ts';
import { lagerBuecher, papierlager } from './lager.ts';
import { STAND } from './masse.ts';
import { muehleBuecher, papiermuehle } from './muehle.ts';
import { buchtunnel } from './tunnel.ts';

export { bandMaterial } from './band.ts';
export { ANLEITUNG } from './fall.ts';
export { buchtunnel, fall, hochstapel, papierlager, papiermuehle, raumplan, werk, werkNah };
export type { WerkState } from './innen.ts';
export type { LagerState } from './lager.ts';
export type { MuehleState } from './muehle.ts';
export type { TunnelState } from './tunnel.ts';

/** Bauwerke mit ihrem Platz am Tisch */
export const lage = {
  papiermuehle: { model: papiermuehle, at: STAND.papiermuehle },
  /** Innenräume der Mühle */
  werk: { model: werk, at: STAND.papiermuehle },
  fall: { model: fall, at: STAND.fall },
  papierlager: { model: papierlager, at: STAND.papierlager },
  /** Unter der Fliegerrampe, siehe bibliothek/index.ts */
  hochstapel: { model: hochstapel, at: STAND.hochstapel },
  buchtunnel: { model: buchtunnel, at: STAND.buchtunnel },
} as const satisfies Record<string, { model: Model<never>; at: Stand }>;

/** Begehbare Höhe über dem Boden des Areals, in Tischkoordinaten: Buchterrassen, Fundament, Treppen, Rampe. `rand` wie bei `oben`. */
export const buchHoehe = (x: number, z: number, rand = 0): number =>
  Math.max(...([[fallBuecher, lage.fall], [muehleBuecher, lage.papiermuehle], [lagerBuecher, lage.papierlager], [hochstapelBuecher, lage.hochstapel]] as const).map(([b, { at: l }]) => {
    const dx = x - l.x, dz = z - l.z, c = Math.cos(l.ry), s = Math.sin(l.ry);
    return oben(b, dx * c - dz * s, dx * s + dz * c, 0, rand);
  }));
