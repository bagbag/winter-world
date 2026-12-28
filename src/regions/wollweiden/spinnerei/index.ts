import type { Model } from '../../model.ts';
import type { Masche } from './kit.ts';
import { eineFallen, knopfbrunnen, wegweiser, zweiLinks, zweiRechts } from './dorfkern.ts';
import { LAP, bank, garnleine, schalstapel, waescheleine } from './deich.ts';
import { layScarf, type Scarf } from './schal.ts';
import { spinnerei } from './spinnerei.ts';

export { portions, stube } from './spinnerei.ts';
export { spinnerei };

export type { Masche } from './kit.ts';
export { hatRoof, hatTip, wegweiser, type HatKind } from './dorfkern.ts';
export type { Scarf } from './schal.ts';

/** Tischkoordinaten; y kommt vom Gelände. */
export type Site = { readonly model: Model<Masche>; readonly x: number; readonly z: number; readonly ry: number; /** Haus, das seine Fenster schaltet */ readonly lit?: string };

const toward = (x: number, z: number, tx: number, tz: number): number => Math.atan2(z - tz, tx - x);
const POST = [-223, 134] as const, BENCH = { x: -205, z: 130, ry: 0.25 } as const;
/** Punkt des Bankmodells auf dem Tisch */
const fromBench = (x: number, z: number): readonly [number, number] => [BENCH.x + x * Math.cos(BENCH.ry) + z * Math.sin(BENCH.ry), BENCH.z - x * Math.sin(BENCH.ry) + z * Math.cos(BENCH.ry)];
/** Weg des Schals in Tischkoordinaten: vom Schoß den Deich entlang, dann hinauf zum Gleis bei z ≈ 115, westlich an der Mühle Ritsch vorbei. */
export const SCARF_PATH: readonly (readonly [x: number, z: number])[] = [fromBench(LAP[0], LAP[2]), fromBench(LAP[0], 1.15), [-203.6, 132.8], [-201.0, 133.2], [-198.4, 131.9], [-197.1, 128.6], [-197.0, 124.4], [-197.7, 120.2], [-197.1, 116.2]];
/** Der lange Schal aus G2: `mesh` in die Szene hängen, `show(laenge)` rufen, wenn sich die Länge ändert. */
export const scarf = (height: (x: number, z: number) => number): Scarf => layScarf(SCARF_PATH, LAP[1], height);

/** Alles Feste des Areals. Der Schal braucht das Gelände und kommt aus `scarf`. */
export const sites: readonly Site[] = [
  { model: spinnerei, x: -235, z: 125, ry: 0 },
  { model: garnleine, x: -251.5, z: 128, ry: 0.35 },
  { model: waescheleine, x: -250, z: 132.5, ry: 0.35 },
  { model: knopfbrunnen, x: -230, z: 138.5, ry: 0 },
  { model: zweiRechts, x: -241, z: 140, ry: 1.1, lit: 'zwei-rechts' },
  { model: eineFallen, x: -245, z: 149.5, ry: 0.9, lit: 'eine-fallen' },
  { model: zweiLinks, x: -220, z: 141.5, ry: -0.95, lit: 'zwei-links' },
  { model: wegweiser([{ text: 'Mühlen', ry: toward(...POST, -175, 128) }, { text: 'Bahn', ry: toward(...POST, -215, 115) }, { text: 'Knäuelberge', ry: toward(...POST, -320, 190) }]), x: POST[0], z: POST[1], ry: 0 },
  { model: bank, ...BENCH },
];
/** Ladung für den Langen Samstag, Zustand 3 von G2; steht nicht im Dorf */
export { schalstapel };
