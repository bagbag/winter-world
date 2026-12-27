import { clamp, lerp } from '../../../core/math.ts';
import type { Pose, V3 } from '../../model.ts';

/** Reihenfolge am Bau. Die Zahl ist das Gewicht des Schritts, `bau` läuft von 0 (leere Platte) bis 1 (bewohnt). */
const STEPS = [
  ['zeichnung', 3], ['platte', 1], ['holz', 1], ['rahmen-r', 0.8], ['rahmen-l', 0.8], ['pfetten', 1],
  ['bausatz', 1.2], ['wand-links', 1], ['wand-rechts', 1], ['wand-fest', 1], ['dach-h', 1], ['dach-v', 1], ['kamin', 0.8], ['moebel', 1],
  ['wand-offen', 1], ['geruest', 0.9], ['abkleben', 0.6], ['farbe-0', 1], ['farbe-1', 1], ['farbe-2', 1], ['farbe-3', 1], ['dachfarbe', 1.4], ['geruest-ab', 0.9], ['schnee', 1.2], ['licht', 0.7], ['garten', 1], ['einzug', 1],
] as const;
export type Step = (typeof STEPS)[number][0];
const total = STEPS.reduce((s, [, w]) => s + w, 0);
const span = new Map<Step, readonly [number, number]>();
let sum = 0;
for (const [name, w] of STEPS) span.set(name, [sum / total, (sum += w) / total]);

export const begins = (s: Step): number => span.get(s)![0];
export const ends = (s: Step): number => span.get(s)![1];
/** Fortschritt innerhalb eines Schritts, 0…1 */
export const within = (bau: number, s: Step): number => clamp((bau - begins(s)) / (ends(s) - begins(s)));
export const stepAt = (bau: number): Step => STEPS.find(([n]) => bau < ends(n))?.[0] ?? 'einzug';

/** Haltepunkte für G6: Bis hier darf ohne die nächste Lieferung gebaut werden. */
export const HALT = { strich: ends('zeichnung'), gerippe: ends('pfetten'), pappe: ends('moebel'), fertig: 1 } as const;

export const ease = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export type Place = { readonly p: V3; readonly rx?: number; readonly ry?: number; readonly rz?: number };
/** Ruhe am Anfang jedes Hubs: So lange holt der Kran den Haken heran. */
const PICK = 0.25, DROP = 0.8;
/** Anteil des Hubs, ab dem das Teil steht und von Hand gerückt wird */
export const lift = (t: number): number => clamp((t - PICK) / (DROP - PICK));
export const LOOSE = 0.88;
/** Heben, schwenken, absetzen, das letzte Stück von Hand anschieben (`aus`: Abstand vor dem Anschieben). */
export function carry(t: number, a: Place, b: Place, top: number, aus: readonly [number, number] = [0, 0]): Pose {
  const k = lift(t), up = ease(0, 0.24, k), over = ease(0.22, 0.66, k), down = ease(0.64, LOOSE, k), push = ease(LOOSE, 1, k);
  return {
    x: lerp(lerp(a.p[0], b.p[0] + aus[0], over), b.p[0], push), y: lerp(lerp(a.p[1], top, up), b.p[1], down), z: lerp(lerp(a.p[2], b.p[2] + aus[1], over), b.p[2], push),
    rx: lerp(a.rx ?? 0, b.rx ?? 0, over), ry: lerp(a.ry ?? 0, b.ry ?? 0, over), rz: lerp(a.rz ?? 0, b.rz ?? 0, over),
  };
}
/** Vom Ruheplatz zum Teil und zurück: 0 am Ruheplatz, 1 am Teil */
export const grip = (t: number): number => ease(0.02, PICK, t) * (1 - ease(PICK + LOOSE * (DROP - PICK), 0.98, t));
