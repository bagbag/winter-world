import { aushang, reisender } from './aushang.ts';
import type { Bühne } from '../auftritte.ts';
import { bahngarten, stellwerk } from './bahn.ts';
import { eisgarten, eislaube } from './eis.ts';
import { ELEFANT } from './eisspiel.ts';
import { grillgarten, grilllaube } from './grill.ts';
import type { Model, Raum, V3, Zeit } from './kit.ts';
import { hedwigsLaube, kohlgarten } from './kohl.ts';
import { GARTENBAHN } from './meisenzug.ts';
import { trudesLaube, vogelgarten } from './vogel.ts';
import { wildgarten, wildlaube } from './wild.ts';
import { LEER, zwergengarten, zwergenlaube } from './zwerge.ts';
import { ZWERGE } from './zwergenspiel.ts';

/*
 * Schrebergärten, Areal der Region Stadt. Die sieben Grundflächen (6 × 7) liegen, wo sie immer lagen.
 * Schauseite nach +z zum Betrachter, Pforten nach −z zum Gehweg. Stromviertel 2.
 */
export type { Zeit } from './kit.ts';
export type Platz = { readonly model: Model<Zeit>; readonly at: V3; readonly ry: number; readonly raum?: Raum; /** Was ein Tipp hier auslöst */ readonly spiel?: Bühne };

const Z = 70.6;
const X = { kohl: -23.5, bahn: -16.5, vogel: -9, eis: 19, zwerge: 26, grill: 33, wild: 40 } as const;
/** Standorte des reisenden Zwergs in Tischkoordinaten, einer je Tag. */
export const standorte: readonly { readonly name: string; readonly at: V3; readonly ry: number }[] = [
  { name: 'liest die Gartenordnung', at: [-4.95, 0, 70.25], ry: 2.85 },
  { name: 'steht als Riese in der Modellstadt', at: [X.bahn + 0.52, 0.51, Z + 1.5], ry: -0.4 },
  { name: 'vergleicht sich mit dem Kohl', at: [X.kohl - 1.05, 0, Z + 1.5], ry: 1.5 },
  { name: 'wartet am Futtertisch', at: [X.vogel - 0.95, 0, Z + 1.95], ry: 1.35 },
  { name: 'schaut aufs Meer', at: [-28, 0, 73.9], ry: 0.15 },
  { name: 'berät den Elefanten', at: [X.eis + 0.35, 0, Z + 2.1], ry: 2.0 },
  { name: 'sitzt ausnahmsweise auf seinem Platz', at: [X.zwerge + LEER[0], 0.13, Z + LEER[1]], ry: LEER[2] },
  { name: 'hat Hunger', at: [X.grill - 0.75, 0, Z + 2.2], ry: -2.7 },
  { name: 'flüstert mit den Igeln', at: [X.wild + 0.3, 0, Z + 2.65], ry: 2.2 },
];
/** Wo er heute steht. Er wechselt nachts um vier, gehen gesehen hat ihn niemand. */
export function zwergPlatz(t: Zeit): (typeof standorte)[number] {
  const n = standorte.length, d = t.day - 1 - (t.hour < 4 ? 1 : 0);
  return standorte[((d % n) + n) % n]!;
}
/** Einziges Modell in Tischkoordinaten: Sein Ursprung ist die Tischmitte, der Ort steckt in der Stellung. */
export const reisezwerg: Model<Zeit> = {
  name: 'reisezwerg',
  area: { x0: -28.4, x1: 40.8, z0: 69.8, z1: 74.3, top: 1.3 },
  base: () => {}, detail: () => {},
  parts: [{ name: 'zwerg', at: [0, 0, 0], draw: reisender }],
  pose: (t) => { const { at: [x, y, z], ry } = zwergPlatz(t); return { zwerg: { x, y, z, ry } }; },
  lamps: [], windows: [], signs: [], smokes: [],
};

export const lage: readonly Platz[] = [
  { model: kohlgarten, at: [X.kohl, 0, Z], ry: 0, raum: hedwigsLaube },
  { model: bahngarten, at: [X.bahn, 0, Z], ry: 0, raum: stellwerk, spiel: GARTENBAHN },
  { model: vogelgarten, at: [X.vogel, 0, Z], ry: 0, raum: trudesLaube },
  { model: aushang, at: [-4.25, 0, 69.4], ry: 0 },
  { model: eisgarten, at: [X.eis, 0, Z], ry: 0, raum: eislaube, spiel: ELEFANT },
  { model: zwergengarten, at: [X.zwerge, 0, Z], ry: 0, raum: zwergenlaube, spiel: ZWERGE },
  { model: grillgarten, at: [X.grill, 0, Z], ry: 0, raum: grilllaube },
  { model: wildgarten, at: [X.wild, 0, Z], ry: 0, raum: wildlaube },
  { model: reisezwerg, at: [0, 0, 0], ry: 0 },
];
