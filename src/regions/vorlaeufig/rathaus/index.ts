import type { Model } from '../../model.ts';
import { faehranleger, sandhaufen } from './anleger.ts';
import { rathaus } from './fassade.ts';
import { ehrentribuene, einweihungsband, festbuehne, festplatz, wegweiser, zettel } from './fest.ts';
import { STIEFEL, leimflasche, leimsee, stiefel } from './leimsee.ts';
import { schraubzwinge } from './zwinge.ts';

/** Areal Rathaus in Vorläufig: Lagevorschlag in Tischkoordinaten. */
export type Placed<S> = {
  readonly model: Model<S>; readonly x: number; readonly z: number; readonly ry: number;
  /** Ruhezustand, mit dem das Teil ohne Simulation richtig aussieht */ readonly rest: S;
};
const put = <S>(model: Model<S>, x: number, z: number, ry: number, rest: S): Placed<S> => ({ model, x, z, ry, rest });

const HALL = { x: 270, z: 130 } as const, LAKE = { x: 290, z: 205 } as const;
export const LAGE = {
  rathaus: put(rathaus, HALL.x, HALL.z, 0, { hour: 10.2, time: 0, door: 0.8, bell: 0 }),
  festplatz: put(festplatz, HALL.x, HALL.z + 9.6, 0, undefined),
  band: put(einweihungsband, HALL.x, HALL.z + 5, 0, { cut: 0, time: 0 }),
  buehne: put(festbuehne, HALL.x - 8.6, HALL.z + 9.4, 0.75, undefined),
  tribuene: put(ehrentribuene, HALL.x + 9, HALL.z + 9.2, -0.95, undefined),
  wegweiser: put(wegweiser, HALL.x + 13.4, HALL.z + 16.6, 0, undefined),
  bauschild: put(zettel('Hier entsteht\nein Schild', 1.8, 0.66, 0.1), HALL.x - 14.6, HALL.z + 16.4, 0.3, undefined),
  parkschild: put(zettel('Vorläufig\nendgültig', 1.4, 0.62, -0.08), HALL.x + 11.6, HALL.z - 1.5, -0.35, undefined),
  schraubzwinge: put(schraubzwinge, 345, 200, 0, { time: 0, turns: 0, lift: 0, scarf: false }),
  leimsee: put(leimsee, LAKE.x, LAKE.z, 0, { time: 0 }),
  stiefel: put(stiefel, LAKE.x + STIEFEL.x, LAKE.z + STIEFEL.z, STIEFEL.ry, undefined),
  leimflasche: put(leimflasche, LAKE.x - 18.9, LAKE.z + 0.2, 0, { time: 0 }),
  faehranleger: put(faehranleger, 203, 160, 0, { time: 0, gate: 0, bell: 0 }),
  sandhaufen: put(sandhaufen, 211, 163.5, 0.2, { amount: 0.8 }),
} as const;
export const MODELLE: readonly Model<never>[] = Object.values(LAGE).map((p) => p.model);

export { anleger, LIEGEPLATZ } from './anleger.ts';
export { PORTAL } from './fassade.ts';
export { BUEHNE, PLATZ, SITZE } from './fest.ts';
export { LEIM, ufer } from './leimsee.ts';
export { AUSSICHT } from './zwinge.ts';
