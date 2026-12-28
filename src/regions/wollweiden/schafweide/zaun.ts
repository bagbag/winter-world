import type { XZ } from '../../../core/path.ts';
import { makeRng } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import type { Model, V3 } from '../../model.ts';
import { C, DRY, TAU, cast, crook, model, pin, sag, skein, stick, turn, ring, yarn } from './kit.ts';
import { FLAT, along, type Height } from './strick.ts';

/*
 * Zaun aus Stecknadeln und drei Garnreihen, zwei Gatter: eine Sicherheitsnadel als Schranke und ein Türchen aus Eisstielen.
 */
const PEARL = [C.creme, C.senf, C.petrol, C.flieder, C.beere, C.himmel];
export const PFOSTEN = 2.5;
/** Folgt einer Linie im Gelände. Jede fünfte Perle glimmt nachts, so bleibt die Weide als Kette sichtbar. */
export function fence(line: readonly XZ[], h: Height = FLAT, o: { seed?: number; gap?: number } = {}): { readonly base: (g: Geo) => void; readonly detail: (g: Geo) => void } {
  const posts = along(line, o.gap ?? PFOSTEN, h), seed = o.seed ?? 3;
  const lean = (() => { const r = makeRng(seed); return posts.map(() => [r.range(-0.07, 0.07), r.range(-0.07, 0.07), r.range(1.02, 1.16)] as const); })();
  const at = (i: number, y: number): V3 => { const { p } = posts[i]!, [rx, rz] = lean[i]!; return [p[0] - Math.sin(rz) * y, p[1] + y, p[2] + Math.sin(rx) * y]; };
  const rail = (g: Geo, y: number, c: number, r: number, n: number) => { for (let i = 1; i < posts.length; i++) yarn(g, sag(at(i - 1, y), at(i, y), 0.05 + ((i * 7) % 5) * 0.012), r, c, { n, sides: 3, snow: 0.15 }); };
  return {
    base: (g) => {
      posts.forEach(({ p }, i) => { const glow = i % 5 === 2; pin(g, p[0], p[1], p[2], lean[i]![2], glow ? 0xffd48a : PEARL[(i * 5 + seed) % 6]!, { rx: lean[i]![0], rz: lean[i]![1], glow: glow ? 1.6 : 0, r: 0.04 }); });
      rail(g, 0.82, C.wolle, 0.03, 2);
      rail(g, 0.32, C.wolle, 0.03, 2);
    },
    detail: (g) => {
      rail(g, 0.57, C.beere, 0.024, 4);
      posts.forEach((_, i) => { for (const [y, c] of [[0.82, C.wolle], [0.57, C.beere], [0.32, C.wolle]] as const) g.cyl(0.062, 0.062, 0.085, at(i, y)[0], at(i, y)[1] - 0.042, at(i, y)[2], c, DRY, 5); });
      // Lose Enden, hier und da eine Schleife
      for (let i = 1; i < posts.length; i += 4) { const a = at(i, 0.82); yarn(g, [a, [a[0] + 0.1, a[1] - 0.12, a[2] + 0.08], [a[0] + 0.05, a[1] - 0.34, a[2] + 0.12]], 0.02, C.wolle, { n: 4, sides: 3 }); }
    },
  };
}
/** Fundhandschuh für einen Zaunpfahl, Finger nach oben */
export function mitten(g: Geo, x: number, y: number, z: number, color: number = C.petrol): void {
  g.cyl(0.095, 0.085, 0.13, x, y - 0.18, z, C.creme, { snow: 0.1 }, 8);
  g.ball(0.13, x, y + 0.06, z, color, { snow: 0.25, sy: 1.35, sz: 0.65 }, 9);
  g.ball(0.055, x + 0.13, y + 0.02, z, color, { snow: 0.2, sy: 1.6, sz: 0.8, rz: -0.6 }, 6);
}

export type Offen = { /** 0 zu, 1 offen */ readonly offen: number };
/** Sicherheitsnadel, lichte Weite 3,4. Der feste Draht liegt als Schwelle am Boden, der bewegliche hebt sich wie eine Schranke. */
const HX = -1.95, CX = 1.95, HY = 0.36;
export const nadelgatter: Model<Offen> = model<Offen>({
  name: 'nadelgatter', area: { x0: -3.5, x1: 2.6, z0: -0.5, z1: 0.6, top: 4.3 },
  base: (g) => {
    const W = C.messing;
    yarn(g, [[HX, 0.05, 0], [HX + 0.4, 0.04, 0], [0, 0.03, 0], [CX - 0.2, 0.05, 0], [CX, 0.1, 0]], 0.075, W, { n: 14, sides: 6 });
    // Federwindung
    yarn(g, Array.from({ length: 17 }, (_, i) => { const a = -Math.PI / 2 - (i / 16) * TAU * 1.75; return [HX + Math.cos(a) * 0.3, HY + Math.sin(a) * 0.3, -0.02 - i * 0.011] as const; }), 0.075, W, { n: 34, sides: 6 });
    // Kappe, vorn offen: Rücken, Dach und zwei Wangen
    g.box(0.12, 1.02, 0.4, CX + 0.2, 0, 0, W, { snow: 0.2 });
    g.cyl(0.2, 0.2, 0.44, CX + 0.06, 0.8, 0, W, { rx: Math.PI / 2, snow: 0.3 }, 14);
    for (const z of [-0.19, 0.19]) g.box(0.3, 0.86, 0.04, CX + 0.06, 0.02, z, 0xbd8f34, DRY);
    for (const x of [HX - 0.42, CX + 0.5]) pin(g, x, 0, 0, 1.35, C.senf, { r: 0.05 });
    // Hirtenstab mit Laterne, damit abends jeder heimfindet
    g.at(HX - 1.2, 0, 0.3, Math.PI, () => crook(g, 2.7, C.messing));
    turn(g, [[0.16, 0], [0.19, 0.05], [0.05, 0.38], [0, 0.4]], HX - 1.42, 1.92, 0.3, C.petrol, { seg: 10, snow: 0.3 });
    g.ball(0.15, HX - 1.42, 1.88, 0.3, C.warm, { snow: 0, glow: 3 }, 9);
  },
  detail: (g) => {
    yarn(g, [[CX + 0.5, 0.82, 0], [CX + 0.42, 0.6, 0.05], [CX + 0.26, 0.55, 0.05]], 0.03, C.wolle, { n: 6 });
    yarn(g, [[HX - 0.42, 0.82, 0], [HX - 0.38, 0.6, 0.05], [HX - 0.28, 0.5, 0.02]], 0.03, C.wolle, { n: 6 });
    for (let i = 0; i < 5; i++) ring(g, 0.085, 0.022, HX + 0.9 + i * 0.05, 0.05, 0, C.petrol, { ry: Math.PI / 2, snow: 0 });
    g.box(0.34, 0.44, 0.02, CX + 0.5, 0.5, 0.09, C.papier, { snow: 0, rz: -0.06 });
    // Pfeilbild: unten durch gilt nicht
    g.beam([CX + 0.41, 0.72, 0.105], [CX + 0.59, 0.72, 0.105], 0.014, C.tinte, DRY);
    g.ball(0.05, CX + 0.5, 0.62, 0.105, C.gold, { sz: 0.2, snow: 0 }, 7);
  },
  lamps: [{ x: HX - 1.42, y: 1.4, z: 0.7, r: 7, color: C.warm, power: 0.75 }],
  parts: [{ name: 'arm', at: [HX, HY, 0.06], draw: (g) => {
    const l = CX - HX, up = 0.52;
    yarn(g, [[0, 0.3, 0], [0.5, 0.33, 0], [l * 0.55, 0.45, 0], [l - 0.12, up, 0]], 0.07, C.messing, { n: 12, sides: 6 });
    g.cone(0.07, 0.3, l - 0.02, up - 0.13, 0, C.messing, { rz: -Math.PI / 2 + 0.05, snow: 0 }, 7);
    // Umwickelt wie eine Schranke
    for (let i = 0; i < 7; i++) { const x = 0.62 + i * 0.4; g.cyl(0.115, 0.115, 0.3, x, 0.2 + x * 0.052 + 0.01, 0, i % 2 ? C.creme : C.beere, { rz: -Math.PI / 2 + 0.055, snow: 0 }, 9); }
  } }],
  pose: ({ offen }) => ({ arm: { rz: 1.22 * offen, z: 0.03 * Math.sin(Math.PI * Math.min(1, offen * 4)) } }),
});
/** Türchen aus Eisstielen zwischen zwei Wäscheklammern, lichte Weite 1,5. Schwingt nach +z auf. */
export const peg = (g: Geo, x: number, y: number, z: number, h: number, ry = 0): void => cast(g, `klammer${h}`, (q) => {
  for (const s of [-1, 1]) q.box(0.132, h, 0.2, 0, 0, 0.09 * s, C.holzHell, { rx: s * 0.02, snow: 0.3 });
  ring(q, 0.1, 0.028, 0, h * 0.62, 0, C.stahl, { ry: Math.PI / 2, snow: 0 });
  q.beam([-0.09, h * 0.62, 0], [0.09, h * 0.62, 0], 0.05, C.stahl, DRY);
}, x, y, z, { ry, snow: 0.3 });
export const stieltor: Model<Offen> = model<Offen>({
  name: 'stieltor', area: { x0: -1.1, x1: 1.1, z0: -0.2, z1: 1.7, top: 1.75 },
  base: (g) => { for (const s of [-1, 1]) peg(g, s * 0.86, 0, 0, 1.35); },
  detail: (g) => { for (const s of [-1, 1]) for (const y of [0.32, 0.57, 0.82]) ring(g, 0.15, 0.03, s * 0.86, y, 0, y === 0.57 ? C.beere : C.wolle, { rx: Math.PI / 2, snow: 0 }); },
  parts: [{ name: 'flügel', at: [-0.76, 0.1, 0], draw: (g) => {
    for (let i = 0; i < 5; i++) stick(g, 0.24, 0.94 + (i % 2) * 0.06, 0.05, 0.16 + i * 0.29, 0, 0, i % 2 ? C.holzHell : 0xd6a868, DRY);
    for (const y of [0.24, 0.68]) g.box(1.46, 0.09, 0.04, 0.74, y, 0.045, C.holz, DRY);
    g.beam([0.08, 0.26, 0.085], [1.4, 0.72, 0.085], 0.035, C.holz, DRY);
    for (const y of [0.28, 0.72]) ring(g, 0.07, 0.025, 0, y, 0, C.stahl, { rx: Math.PI / 2, snow: 0 });
    turn(g, [[0.08, 0.5], [0.05, 0.58], [0.02, 0.62], [0, 0.62]], 1.34, 0, 0.12, C.gold, { seg: 10, snow: 0 });
  } }],
  pose: ({ offen }) => ({ flügel: { ry: -1.75 * offen } }),
});
/** Nadelkissen und ein Rest Zaungarn, wo jemand den Zaun flickt */
export const flickzeug: Model = model({
  name: 'flickzeug', area: { x0: -0.9, x1: 0.9, z0: -0.7, z1: 0.8, top: 1 },
  base: (g) => { turn(g, [[0, 0], [0.36, 0], [0.5, 0.18], [0.36, 0.4], [0, 0.44]], -0.3, 0, 0, C.beere, { seg: 12, soft: true, snow: 0.3 }); skein(g, 0.27, 0.5, 0.25, 0.2, C.wolle, 4); },
  detail: (g) => {
    for (let i = 0; i < 6; i++) yarn(g, Array.from({ length: 5 }, (_, k) => { const a = (i / 6) * TAU, r = [0.05, 0.3, 0.505, 0.36, 0.1][k]!, y = [0.46, 0.43, 0.2, 0.01, 0][k]!; return [-0.3 + Math.sin(a) * r, y, Math.cos(a) * r] as const; }), 0.018, C.creme, { n: 6, sides: 3 });
    for (let i = 0; i < 7; i++) { const a = i * 2.4, r = 0.07 + 0.03 * i; pin(g, -0.3 + Math.sin(a) * r, 0.4, Math.cos(a) * r, 0.3, PEARL[i % 6]!, { r: 0.012, rx: Math.cos(a) * 0.5, rz: -Math.sin(a) * 0.5, fine: 6 }); }
    yarn(g, [[0.6, 0.05, 0.4], [0.3, 0.03, 0.65], [-0.2, 0.03, 0.6], [-0.6, 0.03, 0.7]], 0.025, C.wolle, { n: 10 });
  },
});
