/** Die Zunge, an der gestrickt wird: Maschen in der Reihenfolge, in der sie entstehen. */
import type * as THREE from 'three';
import { clamp, lerp } from '../../../core/math.ts';
import { heightAt } from '../../../world/layout.ts';
import { Geo } from '../../../view/geo.ts';
import { matStatic } from '../../../view/material.ts';
import { knit } from '../../wollweiden/spinnerei/kit.ts';
import type { V3 } from '../../model.ts';
import { maschen as garnbeine } from '../maschen.ts';
import { BLEIBT, ZUNGE, ÜBER } from './lage.ts';

const { x0, x1, z, spalten: S, reihen: R, hoch: H } = ZUNGE, B = (x1 - x0) / S;
const ROT = 0xa8404b, WEIN = 0x7d2c39, CREME = 0xeed6b6;
/** Rauten wie auf der Decke, von unten nach oben */
const MUSTER = ['rrrrr', 'wwwww', 'ccwcc', 'cwwwc', 'wwcww', 'cwwwc', 'ccwcc', 'wwwww', 'rrrrr', 'rrrrr', 'wwwww'] as const;
const farbe = (i: number, r: number): number => ({ r: ROT, w: WEIN, c: CREME })[MUSTER[r]![i % 5] as 'r' | 'w' | 'c'];

/** Fertige Maschen zur Stunde: Von acht bis zwanzig Uhr wächst es, in der Nacht ribbelt jemand auf. */
export const GANZ = R * S, REST = BLEIBT * S;
export function maschen(stunde: number): number {
  const tag = clamp((stunde - 8) / 12), nacht = stunde > 12 ? clamp((stunde - 21.5) / 7.5) : clamp((stunde + 2.5) / 7.5);
  return lerp(REST, GANZ, stunde >= 8 && stunde < 21.5 ? tag : 1 - nacht);
}
export type Front = {
  /** Enden der Nadel, die die offenen Maschen trägt */
  readonly a: V3; readonly b: V3;
  /** Stelle, an der gerade gearbeitet wird, und ob es dort nach rechts geht */
  readonly x: number; readonly z: number; readonly rechts: boolean;
  /** Anteil der laufenden Reihe, 0 bis 1 */
  readonly k: number;
};
/** Gerade über dem Boden von xs[0] bis xs[1], die ihn nirgends schneidet */
function gerade(za: number, zb: number): readonly [number, number] {
  const n = 12, hs = Array.from({ length: n + 1 }, (_, i) => heightAt(lerp(x0 - ÜBER, x1 + ÜBER, i / n), lerp(za, zb, i / n)));
  const a = (hs[0]! + hs[1]!) / 2, b = (hs[n]! + hs[n - 1]!) / 2, auf = Math.max(...hs.map((h, i) => h - lerp(a, b, i / n)));
  return [a + auf, b + auf];
}
export function front(m: number): Front {
  const r = Math.min(R - 1e-6, m / S), i = Math.floor(r), k = r - i, rechts = i % 2 === 0;
  // Die fertige Seite der Reihe ist der anderen um eine Masche voraus: Die Nadel schwenkt, statt zu springen.
  const vor = i + clamp(k * 2), nach = i + clamp(k * 2 - 1), za = z - (rechts ? vor : nach) * H, zb = z - (rechts ? nach : vor) * H, [ya, yb] = gerade(za, zb);
  const t = rechts ? k : 1 - k;
  return { a: [x0 - ÜBER, ya + 0.62, za], b: [x1 + ÜBER, yb + 0.62, zb], x: lerp(x0, x1, t), z: lerp(za, zb, t), rechts, k };
}
/** Ein eigenes Netz: Jede Masche ist ein gleich großer Block, wachsen heißt mehr Blöcke zeigen. */
export function gestrick(): { readonly mesh: THREE.Mesh; readonly zeige: (m: number) => void } {
  const g = new Geo(), dick = (i: number) => (i === 0 || i === S ? -0.12 : 0.17);
  for (let r = 0; r < R; r++) for (let n = 0; n < S; n++) {
    const i = r % 2 ? S - 1 - n : n;
    const at = (u: number, v: number): V3 => { const x = x0 + (i + u) * B, w = z - (r + v) * H; return [x, heightAt(x, w) + lerp(dick(i), dick(i + 1), u), w]; };
    knit(g, 1, 1, at, () => farbe(i, r), 'grund', { snow: 0.05 });
    garnbeine(g, 1, 1, at, () => farbe(i, r), 0.2, [3, 3], { snow: 0.05 });
  }
  const mesh = g.mesh(matStatic, false), block = mesh.geometry.getAttribute('position').count / GANZ;
  let war = -1;
  return { mesh, zeige: (m) => { const n = Math.round(m); if (n !== war) mesh.geometry.setDrawRange(0, (war = n) * block); } };
}
