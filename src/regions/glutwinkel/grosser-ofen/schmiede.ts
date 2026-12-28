import type * as THREE from 'three';
import { TAU, clamp, lerp, makeRng, noise2, smooth } from '../../../core/math.ts';
import type { Geo } from '../../../view/geo.ts';
import { polster } from '../../einrichtung.ts';
import type { V3 } from '../../model.ts';
import { grid, mix, steps } from '../../flaechen.ts';
import { C, DRY, FIRE, bar, circle, flat, icicle, loop, mug, pipe, plate, polar, print, put, rounded, route, spin, type Fired, type P2, type Raum } from './kit.ts';

/**
 * Schmiede in der Sardinenbüchse. Der Deckel ist aufgerollt, der Schlüssel steckt noch.
 * Amboss: ein Nagelkopf in einem Korken. Hier entstehen die Aufhänger für Perles Kugeln.
 */
export type SchmiedeState = { /** Glut der Esse */ readonly esse: number; /** Hammer: 0 liegt auf, 1 gehoben */ readonly hammer: number };

const W = 9.6, H = 5, D = 5.4, R = 1.15, BACK = -2.7, T = 0.09, SILL = 0.32;
const FIREPLACE: V3 = [-2.9, SILL, -1.3], ANVIL: V3 = [0.35, SILL, 0.5];
const LEVER: V3 = [3.3, 2.05, 0.5];
/** Büroklammer als Linienzug */
const CLIP: readonly P2[] = [[-0.09, 0.22], [-0.09, -0.2], [0.09, -0.2], [0.09, 0.3], [-0.15, 0.3], [-0.15, -0.3], [0.15, -0.3], [0.15, 0.2]];

/** Glut der Esse, nie ganz aus */
const glimmen = (esse: number): number => lerp(0.12, 1, clamp(esse));

/* ---------------------------------------------------------------- Innen */
const BLECH = 0x5e5650, IW = W / 2 - T, IH = H / 2 - T, IR = R - T;
/** Ruß zieht von der Esse zur Decke, unten nagt Rost. */
const blech = (x: number, y: number, z: number): THREE.Color => {
  const n = noise2(x * 1.7 + 30, y * 1.7 + z * 1.3 + 30), d = Math.hypot((x - FIREPLACE[0]) * 0.75, z - FIREPLACE[2]);
  const c = mix(0x8c857c, 0x6b635b, n);
  c.lerp(mix(0x7a4a2c, 0x7a4a2c, 0), smooth(0.62, 0.85, n) * smooth(2.2, 0.3, y) * 0.8);
  return c.lerp(mix(C.russ, C.russ, 0), clamp(smooth(3.6, 0.6, d) * smooth(1, 3.6, y + n) * 0.85 + smooth(3.4, 5.2, y + n * 0.8) * 0.6));
};
/** Blechhaut, Dielen, Esse mit Haube, Amboss und Werkbank */
function fest(g: Geo): void {
  const r = makeRng(1717), p = rounded(IW * 2, IH * 2, IR), y0 = H / 2, metall = { stuff: 'metall' } as const;
  grid(g, steps(p.length), steps(5, BACK + 0.12, BACK + D), (k, z) => { const [a, b] = p[k % p.length]!; return [a, y0 + b, z]; }, BLECH, { ...metall, flip: true, shade: (k, z) => { const [a, b] = p[k % p.length]!; return blech(a, y0 + b, z); } });
  const breit = (y: number) => { const over = Math.max(0, Math.abs(y - y0) - (IH - IR)); return IW - IR + Math.sqrt(Math.max(0, IR * IR - over * over)); };
  grid(g, steps(14, -1, 1), [0, 0.12, 0.35, 0.7, 1.05, 1.7, 2.4, 3.1, 3.7, 4.1, 4.45, 4.7, 4.82].map((y) => y + T), (u, y) => [u * breit(y), y, BACK + 0.13], BLECH, { ...metall, shade: (u, y) => blech(u * breit(y), y, BACK) });
  // Sicken im Boden der Büchse
  for (const k of [0.5, 0.85]) { const q = rounded((IW - k) * 2, (IH - k) * 2, IR - k * 0.5, 3); pipe(g, [...q, q[0]!].map(([a, b]): V3 => [a, y0 + b, BACK + 0.13]), 0.06, 0x77787a, { ...metall, seg: 4 }); }
  // Blindboden: Durch die Fugen fiele sonst der Blick auf die Glut der Straße
  g.box(8.3, 0.012, 4.98, 0, SILL - 0.032, BACK + 2.71, 0x2a1d15, { stuff: 'holz' });
  // Dielen: vor Amboss und Esse hell gelaufen, vom Funkenflug gesprenkelt
  for (let i = 0; i < 11; i++) for (let x = -4.15, k = 0; x < 4.1; k++) {
    const l = Math.min(4.15 - x, k ? r.range(2, 3.6) : r.range(1, 3)), z = BACK + 0.4 + i * 0.465, worn = Math.hypot(x + l / 2, (z - 1.2) * 1.4) < 2;
    g.box(l - 0.025, 0.035, 0.445, x + l / 2, SILL - 0.031 + r() * 0.006, z, worn ? 0x94683f : r.pick([0x6f4a2c, 0x7d5433, 0x64432a]), { stuff: 'holz' });
    x += l;
  }
  for (let i = 0; i < 16; i++) { const a = r() * TAU, q = r.range(0.9, 2.3); g.cyl(0.03 + r() * 0.05, 0.05, 0.004, clamp(ANVIL[0] - 0.8 + Math.cos(a) * q, -3.8, 3.8), SILL + 0.009, clamp(ANVIL[2] + Math.sin(a) * q * 0.8, -1.5, 2.4), 0x1d1512, {}, 6); }
  // Esse aus Ziegeln, obenauf ein Kranz aus Schamotte
  const [cx, , cz] = FIREPLACE;
  g.box(2.7, 1.1, 2, cx, SILL, cz, 0x8a4c36, { stuff: 'mauer' });
  for (const s of [-1, 1]) { g.box(2.84, 0.15, 0.24, cx, SILL + 1.08, cz + s * 0.94, 0x7d6a5c, { stuff: 'stein' }); g.box(0.24, 0.15, 1.66, cx + s * 1.3, SILL + 1.08, cz, 0x7d6a5c, { stuff: 'stein' }); }
  g.box(2.36, 0.05, 1.64, cx, SILL + 1.09, cz, 0x2a2220, { stuff: 'stein' });
  // Haube: unten vom Feuer blau angelaufen, oben schwarz
  spin(g, [[1.35, 3.1], [1.05, 3.55], [0.75, 4.05], [0.55, 4.4], [0.5, H - 0.12]], 0x3c3c40, { at: [cx, 0, cz], seg: 20, soft: true, ...metall, shade: (a, y) => mix(0x5c6470, C.russ, smooth(3.2, 4.5, y + noise2(a * 3 + 9, y * 2) * 0.7)) });
  spin(g, [[0.5, 4.35], [1.3, 3.12]], C.russ, { at: [cx, 0, cz], seg: 14 });
  spin(g, [[1.33, 3.06], [1.38, 3.1], [1.38, 3.2], [1.31, 3.24]], C.messing, { at: [cx, 0, cz], seg: 20, soft: true, ...metall });
  // Korken mit Nagel: der Amboss
  spin(g, [[0.78, 0], [0.72, 0.95], [0.66, 1], [0, 1]], C.kork, { at: ANVIL, seg: 18, stuff: 'stein' });
  for (let k = 0; k < 14; k++) { const a = k * 2.4, y = 0.15 + ((k * 7) % 9) * 0.09, [x, , z] = polar(0.79 - y * 0.06, 0, a); g.ball(0.05, ANVIL[0] + x, ANVIL[1] + y, ANVIL[2] + z, 0x7a5636, { snow: 0, sz: 0.5 }, 5); }
  g.cyl(0.16, 0.16, 0.2, ANVIL[0], ANVIL[1] + 1, ANVIL[2], C.stahl, DRY, 10);
  spin(g, [[0.16, 1.14], [0.62, 1.2], [0.66, 1.28], [0.6, 1.36], [0, 1.38]], C.stahl, { at: ANVIL, seg: 18, soft: true, stuff: 'metall' });
  // Lager des Schwanzhammers
  for (const s of [-1, 1]) g.box(0.24, 1.95, 0.24, LEVER[0], SILL, LEVER[2] + s * 0.34, C.balken, { stuff: 'holz' });
  g.beam([LEVER[0], LEVER[1], LEVER[2] - 0.5], [LEVER[0], LEVER[1], LEVER[2] + 0.5], 0.09, C.messing, DRY);
  // Löschtopf: ein Fingerhut mit Wasser
  spin(g, [[0.32, 0], [0.42, 0.7], [0.47, 0.74], [0.44, 0.8], [0.38, 0.6]], 0x8b9296, { at: [-0.95, SILL, 1.4], seg: 14, stuff: 'metall' });
  g.cyl(0.39, 0.39, 0.02, -0.95, SILL + 0.62, 1.4, 0x8fb8c8, DRY, 14);
  // Werkbank
  g.box(2.6, 0.14, 1, 2.9, 1.3, BACK + 0.85, C.holz, { stuff: 'holz' });
  for (const x of [1.8, 4]) g.box(0.16, 1, 0.8, x, SILL, BACK + 0.85, C.balken, { stuff: 'holz' });
}
/** Werkzeug und Arbeit von heute */
function nah(g: Geo): void {
  // Ziegel der Esse, Kohlen kommen als eigenes Teil
  for (let j = 0; j < 4; j++) for (let k = 0; k < 5; k++) g.box(0.47, 0.22, 0.06, FIREPLACE[0] - 1.08 + k * 0.54 + (j % 2 ? -0.12 : 0.12), SILL + 0.06 + j * 0.27, FIREPLACE[2] + 1.01, (j + k) % 3 ? 0xa95a3a : 0x7e3a28, { stuff: 'stein' });
  // Goldene Kappen mit Öse für Perles Kugeln, in Reih und Glied
  for (let k = 0; k < 8; k++) {
    const x = 1.9 + (k % 4) * 0.42, z = BACK + 0.62 + (k > 3 ? 0.44 : 0);
    spin(g, [[0.15, 0], [0.14, 0.13], [0.05, 0.16]], 0xe8b84a, { at: [x, 1.44, z], seg: 10, snow: 0 });
    loop(g, 0.06, 0.015, x, 1.66, z, 0xe8b84a);
  }
  mug(g, 3.75, 1.44, BACK + 0.9, C.rot);
  // Rückwand: Büroklammern in vier Größen, sorgfältig sortiert
  g.box(5, 0.1, 0.1, 1.7, 3.95, BACK + 0.2, C.holzDunkel, DRY);
  for (let k = 0; k < 7; k++) {
    const s = 1.35 + (k % 4) * 0.28, x = -0.45 + k * 0.72, c = [C.stahl, C.rot, 0x3f78b8, C.stahl, C.messing, C.petrol, C.stahl][k]!;
    pipe(g, route(CLIP.map(([a, b]): V3 => [x + a * s, 3.9 - 0.33 * s + b * s, BACK + 0.26]), 0.07 * s, 9, 2), 0.028, c, { seg: 3, snow: 0 });
  }
  g.beam([0.4, H - 0.15, 1.9], [0.4, 3.75, 1.9], 0.025, C.eisen, DRY);
  g.cone(0.34, 0.24, 0.4, 3.62, 1.9, C.emailBlau, DRY, 12);
  g.ball(0.12, 0.4, 3.6, 1.9, C.warm, { snow: 0, glow: 1.8 }, 8);
  werkzeug(g);
}
/** Was beim Schmieden liegen bleibt */
function werkzeug(g: Geo): void {
  const r = makeRng(41), [cx, , cz] = FIREPLACE, front = cz + 1.12, eisen = { stuff: 'metall' } as const;
  // Stange an der Esse: Zange, Schürhaken, Schaufel; der vierte Haken ist leer, sein Hammer liegt vor dem Amboss
  g.beam([cx - 1.1, 1.36, front], [cx + 1.1, 1.36, front], 0.03, C.eisen, eisen);
  for (const s of [-1, -0.1]) g.beam([cx + s * 0.9 + 0.04, 1.4, front + 0.04], [cx + s * 0.9 + 0.1, 0.55, front + 0.06], 0.026, C.stahl, eisen);
  g.beam([cx - 0.76, 1.4, front + 0.05], [cx - 0.88, 0.55, front + 0.07], 0.026, C.stahl, eisen);
  g.beam([cx, 0.56, front + 0.06], [cx + 0.14, 0.62, front + 0.06], 0.026, C.stahl, eisen);
  g.beam([cx + 0.55, 1.4, front + 0.04], [cx + 0.55, 0.75, front + 0.06], 0.026, C.holz);
  g.box(0.26, 0.3, 0.03, cx + 0.55, 0.47, front + 0.06, C.eisen, eisen);
  g.beam([0.75, SILL + 0.06, 1.95], [1.4, SILL + 0.06, 2.2], 0.035, C.holz, { stuff: 'holz' });
  g.box(0.16, 0.15, 0.34, 0.72, SILL + 0.01, 1.94, 0x4c555c, { ry: -0.37, ...eisen });
  // Asche vor der Esse, darin noch ein paar Funken: Sie folgen der Glut
  g.ball(0.55, cx + 0.2, SILL, front + 0.3, 0x6d6663, { sy: 0.16, sz: 0.55, stuff: 'stein' }, 9);
  for (let i = 0; i < 7; i++) g.ball(0.028, cx + 0.2 + r.range(-0.35, 0.35), SILL + 0.07, front + 0.3 + r.range(-0.15, 0.18), 0xff6a20, { glow: 1.6 }, 4);
  // Kohleneimer, ein Brocken ist danebengefallen
  spin(g, [[0.27, 0], [0.36, 0.5], [0.33, 0.5], [0.3, 0.3]], 0x4a5258, { at: [-4.02, SILL, 0.6], seg: 10, ...eisen });
  for (let i = 0; i < 8; i++) g.ball(0.12, -4.02 + Math.cos(i * 2.4) * 0.17, SILL + 0.44 + (i % 3) * 0.05, 0.6 + Math.sin(i * 2.4) * 0.17, 0x1c1818, { ry: i, sy: 0.8 }, 5);
  g.ball(0.1, -3.55, SILL + 0.07, 1.05, 0x1c1818, { sy: 0.75 }, 5);
  // Topflappenhandschuh zum Trocknen auf dem Rand. Der linke ist verkohlt, daher gibt es keinen linken.
  polster(g, 0.26, 0.12, 0.4, cx + 1.24, SILL + 1.23, cz + 0.62, C.rot, { ry: 0.3 });
  polster(g, 0.1, 0.1, 0.2, cx + 1.06, SILL + 1.23, cz + 0.72, C.rot, { ry: -0.5 });
  polster(g, 0.27, 0.13, 0.12, cx + 1.3, SILL + 1.225, cz + 0.42, C.creme, { ry: 0.3 });
  // Lederschürze an ihrem Nagel, Bauzeichnung mit einem einzigen Haken darauf
  g.box(0.62, 0.95, 0.05, -1.22, 2.5, BACK + 0.24, C.leder, { stuff: 'stoff' });
  g.box(0.4, 0.4, 0.05, -1.22, 3.38, BACK + 0.24, C.leder, { stuff: 'stoff' });
  g.box(0.36, 0.26, 0.03, -1.22, 2.83, BACK + 0.275, 0x7a4a33, { stuff: 'stoff' });
  g.box(0.86, 0.62, 0.012, 2.2, 1.95, BACK + 0.2, C.papier, { rz: 0.04 });
  loop(g, 0.13, 0.014, 2.2, 2.3, BACK + 0.215, C.tinte);
  g.box(0.03, 0.17, 0.008, 2.33, 2.07, BACK + 0.21, C.tinte);
  // Nägel auf der Werkbank, der Größe nach. Einer ist krumm und liegt deshalb unten.
  for (let i = 0; i < 5; i++) { g.beam([3.0 + i * 0.13, 1.46, BACK + 1.2], [3.0 + i * 0.13, 1.46, BACK + 0.95 - i * 0.03], 0.016, C.stahl); g.cyl(0.035, 0.035, 0.015, 3.0 + i * 0.13, 1.45, BACK + 1.21, C.stahl, { rx: Math.PI / 2 }, 6); }
  g.beam([2.6, SILL + 0.03, BACK + 1.5], [2.78, SILL + 0.03, BACK + 1.55], 0.02, C.stahl);
  g.beam([2.78, SILL + 0.03, BACK + 1.55], [2.86, SILL + 0.03, BACK + 1.7], 0.02, C.stahl);
}
const raum: Raum<SchmiedeState> = {
  plan: (s) => ({
    box: { x0: -IW, x1: IW, y0: SILL, y1: H - T, z0: BACK + 0.13, z1: BACK + D },
    lights: [
      { kind: 'fenster', at: [0, H / 2, BACK + D - 0.02], size: [8.6, 4.2], ry: Math.PI, power: 0.8 },
      { kind: 'ofen', at: [FIREPLACE[0] + 0.1, SILL + 1.85, FIREPLACE[2] + 0.2], color: 0xffa25a, power: 8.5, on: () => glimmen(s().esse) },
      { kind: 'lampe', at: [0.4, 3.5, 1.9], power: 0.8 },
    ],
  }),
  fest, nah, bewegt: ['hammer'],
};

export const schmiede: Fired<SchmiedeState> = {
  name: 'Schmiede in der Büchse',
  area: { x0: -6.4, x1: 6.6, z0: -3, z1: 4.6, top: 9.4 },
  base: (g) => {
    const o = rounded(W, H, R), i = rounded(W - 2 * T, H - 2 * T, R - T), y = H / 2;
    // Mantel außen, Boden der Büchse als Rückwand; die Innenseiten gehören zum Raum
    grid(g, steps(o.length), [BACK + 0.12, BACK + D], (k, z) => { const [a, b] = o[k % o.length]!; return [a, y + b, z]; }, C.alu, { snow: 0.8 });
    put(g, plate(o, 0.12), 0, y, BACK, C.alu, DRY);
    put(g, plate([...o], 0.12, [i]), 0, y, BACK + D, C.stahl, { snow: 0.3 });
    // Druck auf dem Dach und an den Seiten
    grid(g, [-3.65, 3.65], [1.9, -2], (x, z) => [x, H + 0.012, z], C.emailBlau, { snow: 0.4 });
    grid(g, [-3.45, 3.45], [1.7, -1.8], (x, z) => [x, H + 0.024, z], 0xe8b84a, { snow: 0.4 });
    // Unterboden, die Dielen liegen darauf
    g.box(W - 2 * R + 1, 0.19, D - 0.3, 0, 0.1, BACK + D / 2, C.holz, DRY);
    // Aufgerollter Deckel über der Front
    const roll = steps(30).map((k): P2 => { const a = -Math.PI / 2 - (k / 30) * TAU * 1.6, r = 0.78 - k * 0.012; return [Math.cos(a) * r, Math.sin(a) * r]; }), rz = BACK + D + 0.72, ry = H + 0.62;
    grid(g, [-W / 2 + R, W / 2 - R], steps(30), (x, k) => { const [a, b] = roll[k]!; return [x, ry + b, rz + a]; }, C.alu, { snow: 0.75, both: true });
    grid(g, [-W / 2 + R, W / 2 - R], steps(4), (x, t) => [x, lerp(H - 0.02, ry - 0.78, t / 4), lerp(BACK + D, rz, t / 4)], C.alu, { snow: 0.3, both: true });
    // Schlüssel
    pipe(g, [[-W / 2 + 0.2, ry, rz], [W / 2 + 0.9, ry, rz]], 0.12, C.stahl, { seg: 7, caps: true, snow: 0.3 });
    pipe(g, steps(18).map((k): V3 => { const a = (k / 18) * TAU; return [W / 2 + 0.95, ry + 0.75 - Math.cos(a) * 0.75, rz + Math.sin(a) * 0.42]; }), 0.11, C.stahl, { seg: 6, snow: 0.3 });
    // Schornstein: Stiftkappe mit Clip
    const cx = FIREPLACE[0], cz = FIREPLACE[2];
    spin(g, [[0.62, H - 0.1], [0.56, H + 3.2], [0.5, H + 3.5], [0.3, H + 3.5], [0.3, H + 3.1]], C.tinte, { at: [cx, 0, cz], seg: 16, snow: 0.3 });
    spin(g, [[0.66, H], [0.7, H + 0.3], [0.62, H + 0.42]], C.messing, { at: [cx, 0, cz], seg: 16, snow: 0.2 });
    g.box(0.2, 2.5, 0.07, cx, H + 0.85, cz + 0.76, C.messing, DRY);
    g.box(0.2, 0.12, 0.3, cx, H + 3.23, cz + 0.63, C.messing, DRY);
    // Trittstufe
    g.box(4.4, 0.2, 1.1, 0.4, -0.02, BACK + D + 0.7, C.holz, { snow: 0.3 });
  },
  detail: (g) => {
    // Fische auf dem Dach, einer schwimmt gegen den Strom
    for (const [x, z, s, c] of [[-1.5, 0.9, 1, C.emailBlau], [1.6, 0.9, 1, C.emailBlau], [-1.6, -1.05, -1, C.rot], [1.5, -1.05, 1, C.emailBlau]] as const) {
      put(g, flat([...steps(12).map((k): P2 => { const a = (k / 12) * Math.PI; return [Math.cos(a) * 1.05, Math.sin(a) * 0.42]; }), [-1.5, 0.42], [-1.35, 0], [-1.5, -0.42], ...steps(12).map((k): P2 => { const a = Math.PI + (k / 12) * Math.PI; return [Math.cos(a) * 1.05, Math.sin(a) * 0.42]; })].map(([a, b]): P2 => [a * s, b])), x, H + 0.036, z, c, { rx: -Math.PI / 2, snow: 0.3 });
      put(g, flat(circle(0.09, 0.66 * s, 0.1, 8)), x, H + 0.046, z, C.creme, { rx: -Math.PI / 2, snow: 0.4 });
    }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) grid(g, [-1.6, 1.4], [0, 0.12], (z, v) => [s * (W / 2 + 0.012), 1.6 + k * 0.85 + v, z * s], k === 1 ? 0xe8b84a : C.emailBlau, { snow: 0, flip: s > 0 });
    // Sicherheitsnadel mit Schild: auch die Schmiede hat ein Wappen
    pipe(g, route([[5.05, 4.1, 2.1], [6.2, 4.1, 2.1], [6.2, 4.1, 2.12]], 0.01, 9).slice(0, 2), 0.06, C.eisen, { seg: 5, snow: 0.4 });
    for (const x of [5.35, 6.05]) g.beam([x, 4.08, 2.1], [x, 3.75, 2.1], 0.02, C.eisen, DRY);
    put(g, plate(bar(5.15, 2.6, 6.25, 3.75), 0.08), 0, 0, 2.06, C.creme, { snow: 0.1 });
    for (const [f, z] of [[1, 2.16], [-1, 2.04]] as const) pipe(g, route(CLIP.map(([a, b]): V3 => [5.7 + f * a * 1.4, 3.17 + b * 1.4, z]), 0.1, 9, 2), 0.04, C.rot, { seg: 4, snow: 0 });
    // Tage ohne verbogenen Nagel
    put(g, plate(bar(-0.55, -0.4, 0.55, 0.4), 0.04), -4.25, 2.6, 2.75, C.tinte, { snow: 0, ry: 0.35 });
    print(g, '0', 0.5, 0.07, (x, y) => [-4.24 + x * 0.94 + 0.03, 2.6 + y, 2.815 - x * 0.34], C.creme);
    // Hof: Kiste Nägel, Magnet, Eiszapfen auf der kalten Seite
    g.box(1.2, 0.6, 0.8, -4.6, 0, 3.9, C.holz, { snow: 0.2, ry: 0.25 });
    for (let k = 0; k < 9; k++) g.beam([-5 + k * 0.1, 0.5, 3.8 + (k % 3) * 0.12], [-5.05 + k * 0.12, 1.05 + (k % 4) * 0.08, 3.75 + (k % 3) * 0.16], 0.025, C.stahl, DRY), g.cyl(0.06, 0.06, 0.02, -5.05 + k * 0.12, 1.05 + (k % 4) * 0.08, 3.75 + (k % 3) * 0.16, C.stahl, DRY, 6);
    pipe(g, steps(12).map((k): V3 => { const a = Math.PI + (k / 12) * Math.PI; return [4.7 + Math.cos(a) * 0.5, 0.75 + Math.sin(a) * 0.5, 3.6]; }), 0.17, C.rot, { seg: 8, snow: 0.2, caps: true });
    for (const s of [-1, 1]) g.cyl(0.175, 0.175, 0.25, 4.7 + s * 0.5, 0.75, 3.6, C.stahl, DRY, 8);
    for (let k = 0; k < 9; k++) icicle(g, -3.4 + k * 0.85, H + 0.014 - 0.02 * (k % 2), BACK + D + 0.12, 0.2 + ((k * 7) % 5) * 0.08);
  },
  parts: [
    {
      name: 'kohlen', at: [FIREPLACE[0], SILL + 1.15, FIREPLACE[2]],
      draw: (g) => {
        g.snow = 0;
        for (let k = 0; k < 26; k++) { const a = k * 2.4, r = Math.sqrt(k / 26) * 0.92, h = 0.26 * (1 - r); g.ball(0.2, Math.sin(a) * r * 1.15, h, Math.cos(a) * r * 0.82, [0xff8a34, 0xe0501c, 0xffa54a][k % 3]!, { glow: -1.1 + (k % 4) * 0.12, ry: k, sy: 0.75 }, 5); }
        for (const [x, h, z] of [[0, 0.95, 0], [-0.45, 0.65, 0.12], [0.42, 0.7, -0.05]] as const) spin(g, [[0.06, 0.1], [0.24, 0.3], [0.17, h * 0.65], [0, h]], 0, { at: [x, 0.1, z], seg: 8, soft: true, glow: FIRE * 1.3, shade: (_a, y) => mix(0xffc060, 0xff6a20, y / h) });
      },
    },
    {
      name: 'hammer', at: LEVER,
      draw: (g) => {
        g.snow = 0;
        g.beam([-3.05, 0, 0], [1.2, 0, 0], 0.13, C.holz, { stuff: 'holz' });
        g.box(0.62, 1.05, 0.56, -2.95, -0.36, 0, 0x5d666d, { stuff: 'metall' });
        g.box(0.7, 0.12, 0.64, -2.95, 0.34, 0, C.messing);
        g.box(0.5, 0.34, 0.5, 1.1, -0.17, 0, C.eisen);
      },
    },
  ],
  pose: ({ esse, hammer }) => ({ kohlen: { sy: lerp(0.75, 1, clamp(esse)) }, hammer: { rz: -0.34 * clamp(hammer) } }),
  bright: ({ esse }) => ({ kohlen: glimmen(esse) }),
  lamps: [
    // Schein auf den Hof. Den Raum beleuchtet sein eigenes Licht, durch die Büchse dringt nichts.
    { x: 0.8, y: 3.6, z: 4.6, r: 5.5, color: C.warm, power: 0.55 },
    { x: -1.4, y: 1.6, z: 4.4, r: 5.5, color: 0xff9a58, power: 0.8 },
  ],
  lampLevel: ({ esse }) => [null, glimmen(esse)],
  raum,
  windows: [], signs: [{ text: 'Haken · Ösen · Bügel', w: 4.6, h: 0.62, o: { bg: '#2f5876', px: 110 }, at: [0.3, 5.62, 4.24], ry: 0 }],
  smokes: [[FIREPLACE[0], H + 3.6, FIREPLACE[2]]],
};
