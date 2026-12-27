import type { XZ } from '../../core/path.ts';
import type { Place, Sign } from '../../contract.ts';
import type { Rect } from '../../world/town.ts';
import type { Block, Deck } from '../contract.ts';

/* Rechnen mit Lagen, ohne three: Die Pläne lesen es, bevor es eine Ansicht gibt. */

/** Ebener Grund der Region: Höhe der Baufelder (`pads`) unter Mühle, Druckerei und Bibliothek */
export const BODEN = 0.4;
/** Fuß eines Bauwerks am Tisch */
export type Stand = { readonly x: number; readonly y: number; readonly z: number; readonly ry: number };
/** Ausschnitt im System eines Bauwerks */
export type Kasten = readonly [x0: number, x1: number, z0: number, z1: number];

export const punkt = (s: Stand, u: number, v: number): XZ => [s.x + u * Math.cos(s.ry) + v * Math.sin(s.ry), s.z - u * Math.sin(s.ry) + v * Math.cos(s.ry)];
const flaeche = (s: Stand, [x0, x1, z0, z1]: Kasten): Rect => {
  const [x, z] = punkt(s, (x0 + x1) / 2, (z0 + z1) / 2);
  return { x, z, ry: s.ry, w: x1 - x0, d: z1 - z0 };
};
/** `top` zählt wie im Vertrag ab dem Boden, auch wenn das Bauwerk selbst höher steht. */
export const block = (s: Stand, k: Kasten, top: number, solid = true): Block => ({ ...flaeche(s, k), top: top + s.y - BODEN, solid });
/** Begehbare Ebene, `y` über dem Fuß des Bauwerks */
export const ebene = (s: Stand, k: Kasten, y: number): Deck => ({ area: flaeche(s, k), height: () => s.y + y });
/** Treppe oder Bohle entlang einer Achse: `y0` am Anfang des Kastens, `y1` am Ende */
export function schraege(s: Stand, k: Kasten, achse: 'x' | 'z', y0: number, y1: number): Deck {
  const c = Math.cos(s.ry), n = Math.sin(s.ry), [a, b] = achse === 'x' ? [k[0], k[1]] : [k[2], k[3]];
  return {
    area: flaeche(s, k),
    height: (x, z) => {
      const dx = x - s.x, dz = z - s.z, q = achse === 'x' ? dx * c - dz * n : dx * n + dz * c;
      return s.y + y0 + (y1 - y0) * Math.min(1, Math.max(0, (q - a) / (b - a)));
    },
  };
}
/** Ort der Region mit üblichem Blick darauf; `y` ist der Blickpunkt über dem Fuß des Bauwerks. */
export const place = (id: string, name: string, text: string, sign: Sign, s: Stand, y: number, rank: 1 | 2 | 3, height = 24): Place =>
  ({ id: `ort:${id}`, region: 'region:buecherkuppen', name, text, sign, at: { x: s.x, y: s.y + y, z: s.z }, framing: { yaw: 0, pitch: 0.42, height }, rank });
