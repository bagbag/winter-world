import type { Model } from '../../model.ts';
import { faehranleger, sandhaufen } from './anleger.ts';
import { rathaus, type RathausState } from './fassade.ts';
import { ehrentribuene, einweihungsband, festbuehne, festplatz, wegweiser, zettel } from './fest.ts';
import { HALL, LAKE, PIER, SAND, STAGE, STAND, VISE } from './lage.ts';
import { leimflasche, leimsee, stiefel } from './leimsee.ts';
import { STIEFEL } from './zug.ts';
import { schraubzwinge } from './zwinge.ts';

/** Areal Rathaus in Vorläufig: Lagevorschlag in Tischkoordinaten. */
export type Placed<S> = {
  readonly model: Model<S>; readonly x: number; readonly z: number; readonly ry: number;
  /** Ruhezustand, mit dem das Teil ohne Simulation richtig aussieht */ readonly rest: S;
};
const put = <S>(model: Model<S>, x: number, z: number, ry: number, rest: S): Placed<S> => ({ model, x, z, ry, rest });

export const LAGE = {
  rathaus: put<RathausState>(rathaus, HALL.x, HALL.z, 0, { hour: 10.2, time: 0, door: 0.8 }),
  festplatz: put(festplatz, HALL.x, HALL.z + 9.6, 0, undefined),
  band: put(einweihungsband, HALL.x, HALL.z + 5, 0, { cut: 0, time: 0 }),
  buehne: put(festbuehne, STAGE.x, STAGE.z, STAGE.ry, undefined),
  tribuene: put(ehrentribuene, STAND.x, STAND.z, STAND.ry, undefined),
  wegweiser: put(wegweiser, HALL.x + 13.4, HALL.z + 16.6, 0, undefined),
  bauschild: put(zettel('Hier entsteht\nein Schild', 1.8, 0.66, 0.1), HALL.x - 14.6, HALL.z + 16.4, 0.3, undefined),
  parkschild: put(zettel('Vorläufig\nendgültig', 1.4, 0.62, -0.08), HALL.x + 11.6, HALL.z - 1.5, -0.35, undefined),
  schraubzwinge: put(schraubzwinge, VISE.x, VISE.z, 0, { time: 0, turns: 0, lift: 0, scarf: false }),
  leimsee: put(leimsee, LAKE.x, LAKE.z, 0, { time: 0 }),
  stiefel: put(stiefel, LAKE.x + STIEFEL.x, LAKE.z + STIEFEL.z, STIEFEL.ry, { kipp: 0 }),
  leimflasche: put(leimflasche, LAKE.x - 18.9, LAKE.z + 0.2, 0, { time: 0 }),
  faehranleger: put(faehranleger, PIER.x, PIER.z, 0, { time: 0, gate: 0, bell: 0 }),
  sandhaufen: put(sandhaufen, SAND.x, SAND.z, SAND.ry, { amount: 0.8 }),
} as const;
export const MODELLE: readonly Model<never>[] = Object.values(LAGE).map((p) => p.model);

export { anleger, LIEGEPLATZ } from './anleger.ts';
export { PORTAL, SITZE } from './lage.ts';
export { amtsstube, hinten, stubeFest, stubeLicht } from './fassade.ts';
export { BUEHNE, PLATZ } from './fest.ts';
export { LEIM, ufer } from './leimsee.ts';
export { AUSSICHT } from './zwinge.ts';
