import { makeRng } from '../../../core/math.ts';
import type { XZ } from '../../../core/path.ts';

/** Klassenzimmer unter freiem Himmel nördlich der Waldstraße. Die Tafel steht hinten, die Klasse sitzt mit dem Rücken zur Straße. */
export const LAGE = { x: -155.2, y: 3.2, z: -12, ry: 0 } as const;
export const P = (u: number, v: number): XZ => [LAGE.x + u, LAGE.z + v];
/** Schiefertafel: Breite, Unterkante, Höhe der Fläche, Lage in v */
export const TAFEL = { w: 5, y: 0.85, h: 2.5, v: -4.3 } as const;
/** Dach aus einem aufgeschlagenen Heft: First über der Tafel, Traufe vorn auf zwei Bleistiften */
export const DACH = { w: 6.8, v0: -5, y0: 4.55, v1: -1.7, y1: 3.75 } as const;
export const PULT: XZ = [1.5, -2.7], BANK: XZ = [-2.7, -2.5], BANK_H = 0.34, GLOCKE: XZ = [3.55, 0.6], GLOCKE_H = 2.45;
export type Schueler = { readonly u: number; readonly v: number; readonly s: number; readonly farbe: number; readonly schief: readonly [number, number]; readonly verkehrt?: true };
const FARBEN = [0xc8352b, 0x3f79a8, 0xe0a22e, 0x8a4a78, 0x4f8f5a, 0xd66f8a] as const, rng = makeRng(4711);
/** Drei Reihen zu vieren. Einer schaut immer in die falsche Richtung. In der letzten Reihe fehlt der Platz des Gastschülers. */
export const KLASSE: readonly Schueler[] = [0, 1, 2].flatMap((r) => [0, 1, 2, 3].flatMap((k): Schueler[] => {
  const s = 0.33 + rng() * 0.09, schief = [(rng() - 0.5) * 0.3, (rng() - 0.5) * 0.36] as const, farbe = FARBEN[(r * 3 + k) % 6]!;
  if (r === 2 && k === 0) return [];
  return [{ u: -2.6 + k * 1.42, v: -0.7 + r * 1.55, s, farbe, schief, ...(r === 1 && k === 2 ? { verkehrt: true as const } : {}) }];
}));
/** Viel zu groß, passt kaum in den Topf und sitzt am Rand, damit die anderen etwas sehen */
export const RIESE: Schueler = { u: -3.35, v: 2.35, s: 1.25, farbe: 0x3f79a8, schief: [0.02, 0.05] };
/** Platz von Finn zwischen den Bäumen: Er übt mit. */
export const MITTENDRIN: XZ = [-2.1, 2.45];
