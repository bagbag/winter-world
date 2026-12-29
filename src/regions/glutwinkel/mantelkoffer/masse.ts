import type { XZ } from '../../../core/path.ts';
import { toTable, type Lage } from '../lage.ts';

/** Aufgeklappter Schrankkoffer an der Straße „nord“. Seine beiden Hälften hängen vorn in der Mitte zusammen und schauen leicht zueinander. */
export const LAGE: Lage = { x: 219.5, y: 0.7, z: -119.3, ry: 0.087 };
export const P = (u: number, v: number): XZ => toTable(LAGE, u, v);
/** Hälfte: Breite, Tiefe, Höhe, Wandstärke, Boden */
export const W = 4.2, D = 2.4, H = 6.6, DICK = 0.16, BODEN = 0.18;
export const HAELFTE = { links: { u: -2.3, v: -0.2, ry: 0.3 }, rechts: { u: 2.3, v: -0.2, ry: -0.3 } } as const;
export type Seite = keyof typeof HAELFTE;
/** Punkt in einer Hälfte → Bauwerk */
export const inH = (s: Seite, x: number, z: number): XZ => { const h = HAELFTE[s], c = Math.cos(h.ry), n = Math.sin(h.ry); return [h.u + x * c + z * n, h.v - x * n + z * c]; };
export const inT = (s: Seite, x: number, z: number): XZ => P(...inH(s, x, z));
export const THEKE: XZ = [0, 1.95], NAEHKISTE: XZ = [4.75, 1.9], NAEH_H = 0.4, KOFFER: XZ = [-5.15, 1.15], TAFEL: XZ = [-2.85, 2.75], LEINE: XZ = [6.3, 1.5];
/** Tritt hinter der Theke: So hoch steht die Garderobiere, sonst sähe man nur ihren Hut. */
export const TRITT = 0.28;
/** Umlaufende Stange, an der die Mäntel hängen: Mitte in der linken Hälfte, halbe Länge und Breite, Höhe */
export const STANGE = { x: 0, z: -0.12, a: 1.45, b: 0.46, y: 5.55 } as const;
