import type { Model } from './kit.ts';
import { huette } from './huette.ts';
import { klecks, quirlbrunnen, sackladen, spachtelturm, stuckbogen } from './oberputz.ts';
import { bergstation, talstation, werkstatt } from './stationen.ts';
import { PUNKTE, strecke } from './strecke.ts';
import { wagen } from './wagen.ts';

export { BETTEN, LIEGEN, TERRASSENTISCHE, WIRTSTISCHE, huette } from './huette.ts';
export { RUTSCHE, klecks, quirlbrunnen, sackladen, spachtelturm, stuckbogen, stuckleuchte } from './oberputz.ts';
export { bergstation, reibebank, sack, talstation, werkstatt } from './stationen.ts';
export { AMTSWEG, AUSWEICHE, HALT, PUNKTE, strecke } from './strecke.ts';
export { reissverschluss, zahnreihe, type Fahrt, type Ort, type Seite, type Trasse } from './trasse.ts';
export { BODEN, FAHRERSTAND, SITZE, ZUGLAENGE, fahrt, wagen, type WagenState } from './wagen.ts';

/** Alle Modelle mit festem Platz. Der Ortskern liegt westlich des Halts, östlich von x = 51 verlädt der Salzstollen. `strecke()` und `wagen` stehen in Tischkoordinaten und brauchen keinen. */
export type Lage = { readonly model: Model<never>; readonly x: number; readonly y: number; readonly z: number; readonly ry: number };
const [tx, ty, tz] = PUNKTE[0]!, [bx, by, bz] = PUNKTE[PUNKTE.length - 1]!;
export const LAGEN: readonly Lage[] = [
  { model: talstation, x: tx, y: ty, z: tz, ry: 0 },
  { model: bergstation, x: bx, y: by, z: bz, ry: -Math.PI / 2 },
  { model: werkstatt, x: tx - 11, y: ty, z: tz - 2, ry: 0.35 },
  { model: huette, x: -40, y: 26, z: -180, ry: 0.3 },
  { model: stuckbogen, x: 36, y: ty, z: -142, ry: 0 },
  { model: quirlbrunnen, x: 30, y: ty, z: -130, ry: 0 },
  { model: spachtelturm, x: 20.5, y: ty, z: -134, ry: 0.35 },
  { model: sackladen, x: 40, y: ty, z: -132, ry: -0.5 },
  { model: klecks, x: 20, y: ty, z: -121, ry: 0.5 },
];
/** Laternen am Platz */
export const LEUCHTEN: readonly (readonly [x: number, z: number])[] = [[24.5, -126], [35.5, -126], [32, -138], [25.5, -139]];
export const MODELLE = [strecke().model, wagen, ...LAGEN.map((l) => l.model)] as const;
