import type { Model } from '../../model.ts';
import type { Masche } from './kit.ts';
import { eineFallen, knopfbrunnen, wegweiser, zweiLinks, zweiRechts } from './dorfkern.ts';
import { LAP, bank, garnleine, schal, schalstapel, waescheleine } from './deich.ts';
import { spinnerei } from './spinnerei.ts';

export type { Masche } from './kit.ts';
export { hatRoof, hatTip, wegweiser, type HatKind } from './dorfkern.ts';
export { schal } from './deich.ts';

/** Tischkoordinaten; y kommt vom Gelände. */
export type Site = { readonly model: Model<Masche>; readonly x: number; readonly z: number; readonly ry: number };

const toward = (x: number, z: number, tx: number, tz: number): number => Math.atan2(z - tz, tx - x);
const POST = [-223, 134] as const, BENCH = { x: -205, z: 130, ry: 0.25 } as const;
/** Punkt des Bankmodells auf dem Tisch */
const fromBench = (x: number, z: number): readonly [number, number] => [BENCH.x + x * Math.cos(BENCH.ry) + z * Math.sin(BENCH.ry), BENCH.z - x * Math.sin(BENCH.ry) + z * Math.cos(BENCH.ry)];
/** Weg des Schals in Tischkoordinaten: vom Schoß den Deich entlang, dann hinauf zum Gleis bei z ≈ 115, westlich an der Mühle Ritsch vorbei. */
export const SCARF_PATH: readonly (readonly [x: number, z: number])[] = [fromBench(LAP[0], LAP[2]), fromBench(LAP[0], 1.15), [-203.6, 132.8], [-201.0, 133.2], [-198.4, 131.9], [-197.1, 128.6], [-197.0, 124.4], [-197.7, 120.2], [-197.1, 116.2]];
/** Schal für ein Gelände. Ursprung ist die Bank, y = 0 ihr Fuß. */
export const scarfOn = (height: (x: number, z: number) => number): Model<Masche> => {
  const y0 = height(BENCH.x, BENCH.z);
  return schal(SCARF_PATH.map(([x, z]) => [x - BENCH.x, z - BENCH.z] as const), (x, z) => height(x + BENCH.x, z + BENCH.z) - y0);
};

/** Alles Feste des Areals mit Lagevorschlag. Der Schal braucht das Gelände: `scarfOn(heightAt)` bei der Bank, ry = 0. */
export const sites: readonly Site[] = [
  { model: spinnerei, x: -235, z: 125, ry: 0 },
  { model: garnleine, x: -251.5, z: 128, ry: 0.35 },
  { model: waescheleine, x: -250, z: 132.5, ry: 0.35 },
  { model: knopfbrunnen, x: -230, z: 138.5, ry: 0 },
  { model: zweiRechts, x: -241, z: 140, ry: 1.1 },
  { model: eineFallen, x: -245, z: 149.5, ry: 0.9 },
  { model: zweiLinks, x: -220, z: 141.5, ry: -0.95 },
  { model: wegweiser([{ text: 'Mühlen', ry: toward(...POST, -175, 128) }, { text: 'Bahn', ry: toward(...POST, -215, 115) }, { text: 'Knäuelberge', ry: toward(...POST, -320, 190) }]), x: POST[0], z: POST[1], ry: 0 },
  { model: bank, ...BENCH },
];
/** Ladung für den Langen Samstag, Zustand 3 von G2; steht nicht im Dorf */
export { schalstapel };
