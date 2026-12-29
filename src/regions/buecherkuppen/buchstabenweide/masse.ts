import type { Spot } from '../../../contract.ts';
import type { Stand } from '../ort.ts';

/* Maße ohne three, gemeinsam für Plan, Tagesläufe und Modelle. System der Weide: +z zeigt nach vorn zum Gleis. */

/** Mitte der Weide. Die Höhe ist die der Baufläche in world/table/ways.ts. */
export const WEIDE: Stand = { x: -194, y: 1.5, z: -164.5, ry: 0 };
/** Seitenlänge eines Buchstabens: Größer als ein Mensch, damit man sie von weitem lesen kann. */
export const GROSS = 1.9;
/** Setzkasten als Stall: Fächer von links nach rechts, das letzte gehört dem Ausrufezeichen. */
export const STALL = { x0: -9.2, fach: 2.3, zahl: 8, z: -5.4, tief: 2.2, h: 2.7, boden: 0.16 } as const;
export const fachMitte = (i: number): number => STALL.x0 + (i + 0.5) * STALL.fach;
export const STALLENDE = STALL.x0 + STALL.zahl * STALL.fach;
export const HERDE = ['A', 'B', 'E', 'M', 'O', 'S', 'Z'] as const;
export type Tier = (typeof HERDE)[number] | 'a' | '!';
/** Mitte und Tiefe der eigenen Weide. Das A und sein Kleines grasen am weitesten draußen, nah am Gleis. */
export const REVIER: Record<(typeof HERDE)[number], readonly [z: number, tief: number]> = { A: [14, 1.4], B: [1.6, 2], E: [9.8, 2], M: [3.4, 2], O: [8, 0], S: [0.8, 1.6], Z: [6.4, 1.6] };
/** Draußen stehen sie etwas weiter auseinander als im Stall. */
export const streifen = (i: number): number => fachMitte(i) * 1.12;
/** Zaun: Vorn läuft er schräg, immer gleich weit vom Ring. */
export const ZAUN = { x0: -12, x1: 10.5, z0: -6.8 } as const;
/** Vorderer Zaun an der Stelle x */
export const vorn = (x: number): number => 18.5 - (x - ZAUN.x0) * 0.378;
export const TOR = { z0: 2.6, z1: 4.4 } as const;
/** Der Hocker des Setzers ist ein Punkt. */
export const PUNKT = { x: -10.7, z: 3.4, r: 0.5, h: 0.42 } as const;

/** So weit rollt das O zu jeder Seite. */
export const ROLLT = 1.9;
/** Gefälle der Weide, grob: Das Gelände selbst entsteht erst aus den Plänen. */
const tiefer = (x: number, z: number): number => -1.5 * Math.min(1, Math.max(0, (z + x * 0.3 - 3) / 10));
/** Wo man welchen Buchstaben antippt, in Tischkoordinaten: über sein Stück Weide verteilt, nachts vor seinem Fach */
export const ANKER: readonly { readonly tier: Tier; readonly at: Spot }[] = [
  ...HERDE.flatMap((tier, i) => {
    const [z, tief] = REVIER[tier], x = streifen(i);
    return (tier === 'O' ? [-1, -0.5, 0, 0.5, 1].map((d) => [x + d * ROLLT, z] as const) : [-tief * 0.8, 0, tief * 0.8].map((d) => [x, z + d] as const)).map(([u, v]) => ({ tier, u, v, y: tiefer(u, v) + GROSS / 2 }));
  }),
  ...[-1, 0, 1].map((d) => ({ tier: 'a' as const, u: streifen(0) + 1.55, v: 14.25 + d, y: -0.9 })),
  ...[ZAUN.x1 - 1.5, 5.6, 2.2, -1.2, -4.6].map((u) => ({ tier: '!' as const, u, v: vorn(u) - 1, y: tiefer(u, vorn(u) - 1) + 0.8 })),
  ...HERDE.map((tier, i) => ({ tier, u: fachMitte(i), v: STALL.z + STALL.tief / 2 + 0.6, y: 1.1 })),
  { tier: 'a' as const, u: fachMitte(0) + 0.5, v: STALL.z + STALL.tief / 2 + 0.9, y: 0.6 },
  { tier: '!' as const, u: fachMitte(7), v: STALL.z + STALL.tief / 2 + 0.6, y: 1.1 },
].map(({ tier, u, v, y }) => ({ tier, at: { x: WEIDE.x + u, y: WEIDE.y + y, z: WEIDE.z + v } }));
