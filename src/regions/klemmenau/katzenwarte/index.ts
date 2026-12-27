import type { Model, V3 } from '../../model.ts';
import { ausguck, type AusguckState } from './ausguck.ts';
import { dorfplatz } from './dorfplatz.ts';
import { fischkran, type KranState } from './fischkran.ts';
import { gabentisch, type GabenState } from './gaben.ts';
import { ABDRUCK, NAPF } from './haltungen.ts';
import { schutzraum, type SchutzraumState } from './schutzraum.ts';
import { warntafel, type TafelState } from './tafel.ts';

export { Katze } from './katze.ts';
export { bank, BANKMASS } from './bank.ts';
export { besuch, halten, BESUCH, type Besuchsart, type Katzenstand, type Ziel } from './haltungen.ts';
export { ausguck, dorfplatz, fischkran, gabentisch, schutzraum, warntafel };
export type { AusguckState, GabenState, KranState, SchutzraumState, TafelState };

/** Außenkante des Tischrahmens rechts (HALF_X 380 + Rahmen 8), Oberkante wie in view/room.ts */
export const KATZENPLATZ = { at: [388, -5.6, 19] as V3, ry: -Math.PI / 2 } as const;
/** Punkt aus der Sicht der Katze in Tischkoordinaten */
const vonIhr = (x: number, z: number): readonly [number, number] => [KATZENPLATZ.at[0] - z, KATZENPLATZ.at[2] + x];
const [px, pz] = vonIhr(ABDRUCK[0], ABDRUCK[2]), [fx, fz] = vonIhr(NAPF[0], NAPF[2]);

/** Lagevorschlag in Tischkoordinaten. Dorfplatz und Kran hängen an der Katze, alles andere ist verschiebbar. */
export const lage = [
  { model: ausguck as Model<never>, at: [355, 0, 15], ry: Math.PI / 2 },
  { model: dorfplatz as unknown as Model<never>, at: [px, 0, pz], ry: -Math.PI / 2 },
  { model: warntafel as Model<never>, at: [362.5, 0, 8.5], ry: -Math.PI / 2 + 0.25 },
  { model: fischkran as Model<never>, at: [fx - 7.6, 0, fz], ry: Math.PI / 2 },
  { model: schutzraum as Model<never>, at: [352, 0, 32], ry: 1.95 },
  { model: gabentisch as Model<never>, at: [373.6, 0, 33.4], ry: Math.PI / 2 },
] as const satisfies readonly { model: Model<never>; at: V3; ry: number }[];

/** Ruhestellung je Modell, gleiche Reihenfolge */
export const ruhe: readonly unknown[] = [
  { blick: [0.25, -0.05], läuten: 0, fahne: 1, winken: 0 } satisfies AusguckState,
  undefined,
  { stufe: 1, blinkt: false } satisfies TafelState,
  { fahrt: 0, los: 0, fische: 3 } satisfies KranState,
  { tür: 1, ausguck: 0.6 } satisfies SchutzraumState,
  { maus: 0.2 } satisfies GabenState,
];
