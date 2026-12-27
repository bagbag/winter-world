import type { Model, V3 } from '../../model.ts';
import { ballon } from './ballon.ts';
import { barometer, messhuette, wetterhaus, windmesser } from './instrumente.ts';
import { DECK } from './kit.ts';
import { raeumwerk } from './raeumwerk.ts';
import { sieb } from './sieb.ts';
import { stube } from './stube.ts';
import { tafel } from './tafel.ts';
import type { WetteramtState } from './zustand.ts';

export { zeichen } from './tafel.ts';
export { KARTEN, RUHE, advance, type Karte, type WetteramtInput, type WetteramtState } from './zustand.ts';

export type Aufbau = { readonly model: Model<WetteramtState>; readonly at: V3; readonly ry: number };
/** Alle Bauten teilen einen Zustand; Orte gelten von der Mitte des Siebs, y = 0 ist der Gipfel. */
export const wetteramt: readonly Aufbau[] = [
  { model: sieb, at: [0, 0, 0], ry: 0 },
  { model: stube, at: [2.7, DECK, -2.3], ry: 0.06 },
  { model: tafel, at: [-3.75, DECK, -2.5], ry: -0.1 },
  { model: windmesser, at: [-0.4, DECK, -6.2], ry: 0 },
  { model: barometer, at: [-0.35, DECK, -0.2], ry: 0.1 },
  { model: messhuette, at: [4.9, DECK, 4], ry: 0.35 },
  { model: wetterhaus, at: [-4.9, DECK, 3.9], ry: -0.3 },
  { model: raeumwerk, at: [-1.6, DECK, 6.15], ry: -0.19 },
  { model: ballon, at: [-14.9, DECK - 0.15, 0], ry: 0 },
];

/** Tischkoordinaten. Der Drehort liegt fünf Einheiten nördlich des Kartenpunkts (20, −200), sonst stünde die Bergstation (20, −195) unter dem Sieb. */
export const LAGE = { x: 20, y: 45, z: -205, ry: 0, eben: 9.8 } as const;
